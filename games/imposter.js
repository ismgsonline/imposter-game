// Imposter, Odd Question, Chameleon and Fake Artist share these rules, so all four are made here:
// everyone gets the same secret word (or question) except the imposter.
//   word      Imposter: clues in turn; the imposter gets the category and a hint
//   question  Odd Question: everyone answers; the imposter answered a different question
//   chameleon Chameleon: everyone sees a grid of 16 words; one-word clues; a caught chameleon guesses from the grid
//   artist    Fake Artist: one stroke each on a shared drawing; the fake artist only knows the category
// 3% of games have no imposter and 3% have everyone as the imposter; the vote has
// "Nobody" and "Everyone" options so those games can be won too.
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const clean = (s, n) => String(s || '').trim().slice(0, n);
const norm = t => t.toLowerCase().replace(/\s+/g, '');
const { deck, saw } = require('./lib');
const GAME = {
  word: { name: 'Imposter', pack: 'words', label: 'Categories' },
  question: { name: 'Odd Question', pack: 'questions', label: 'Question packs' },
  chameleon: { name: 'Chameleon', pack: 'chameleon', label: 'Topics' },
  artist: { name: 'Fake Artist', pack: 'words', label: 'Categories' },
};
const SPECIAL = 0.03;

module.exports = mode => ({
  name: GAME[mode].name,
  min: 3,
  counts: true, // has winners and losers, so it counts towards the party
  packs: [GAME[mode].pack],

  // settings the host sees in the pop-up before the game starts.
  // type 'multi' = pick any number (chips), type 'one' = pick exactly one (toggle row)
  options: packs => [
    { id: 'cats', label: GAME[mode].label, type: 'multi', choices: Object.keys(packs.get(GAME[mode].pack)),
      hint: 'Nothing picked means a random one from all of them.' },
  ],

  async start(ids, settings, packs, c = {}) {
    const q = mode === 'question';
    const roll = Math.random();
    const kind = roll < SPECIAL ? 'none' : roll < 2 * SPECIAL ? 'all' : 'normal';
    const data = await packs.load(GAME[mode].pack);
    // every question pair / word as [category, ...], tagged so the room can skip ones it already had
    const items = Object.fromEntries(Object.entries(data).map(([k, v]) =>
      [k, Array.isArray(v) ? v.map(x => [k, ...[].concat(x)]) : Object.entries(v).map(x => [k, ...x])]));
    const [category, ...secret] = saw(c.seen, deck(items, settings.cats, c.seen)[0]);
    const g = {
      players: ids, mode, kind, category, lap: 1, strokes: [],
      imposters: kind === 'none' ? [] : kind === 'all' ? [...ids] : [pick(ids)],
      order: shuffle(ids), turn: 0, round: 1, clues: [], answers: {}, choices: {}, votes: {},
      runoff: null, accused: null, tally: null, correct: false, guess: null, stolen: false, done: null,
    };
    if (q) {
      const pairs = data[g.category];
      const [crew, imp] = secret;
      g.crewQ = crew;
      g.q = {};
      // everyone an imposter: each player gets a different question, none of them the crew's
      const others = shuffle(pairs.flat().filter(x => x !== crew));
      ids.forEach((id, i) => (g.q[id] = kind === 'all' ? others[i % others.length] : g.imposters.includes(id) ? imp : crew));
      g.phase = 'answer';
    } else if (mode === 'chameleon') {
      g.word = secret[0];
      g.grid = shuffle([g.word, ...shuffle(data[g.category].filter(w => w !== g.word)).slice(0, 15)]);
      g.phase = 'clues';
    } else {
      [g.word, g.hint] = secret;
      g.phase = 'clues';
    }
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    const a = m.a;
    if (a === 'skip' && isHost) {
      if (g.phase === 'clues') nextTurn(g);
      else if (g.phase === 'answer') g.players.forEach(p => (g.answers[p] ||= '—'));
      else if (g.phase === 'vote') tally(g);
      else if (g.phase === 'guess') finish(g);
      else if (g.phase === 'discuss') { g.phase = 'vote'; g.votes = {}; g.choices = {}; }
      else if (g.phase === 'decide') {
        // go with the choices made so far: voting needs more votes than another round, a tie means another round
        const made = Object.values(g.choices), v = made.filter(x => x === 'vote').length;
        decide(g, v > made.length - v);
      }
      return;
    }
    if (!g.players.includes(id)) return; // joined midway: watching this one
    if (a === 'clue' && g.phase === 'clues' && g.order[g.turn] === id && g.mode !== 'artist') {
      // Chameleon clues are one word
      const text = g.mode === 'chameleon' ? clean(m.text, 30).split(/\s+/)[0] : clean(m.text, 80);
      if (!text) return;
      g.clues.push({ id, text, round: g.round });
      nextTurn(g);
    } else if (a === 'stroke' && g.phase === 'clues' && g.order[g.turn] === id && g.mode === 'artist') {
      const pts = Array.isArray(m.p) ? m.p.slice(0, 1600).map(n => Math.max(0, Math.min(1000, Math.round(+n) || 0))) : [];
      if (pts.length < 2) return;
      g.strokes.push({ id, p: pts, round: g.round });
      nextTurn(g);
    } else if (a === 'answer' && g.phase === 'answer' && !g.answers[id]) {
      const text = clean(m.text, 80);
      if (text) g.answers[id] = text;
    } else if (a === 'choose' && (g.phase === 'decide' || g.phase === 'discuss')) {
      g.choices[id] = m.choice === 'vote' ? 'vote' : 'next';
    } else if (a === 'vote' && g.phase === 'vote' && targets(g, id, c).includes(m.target)) {
      g.votes[id] = m.target;
    } else if (a === 'guess' && g.phase === 'guess' && g.imposters[0] === id) {
      g.guess = clean(m.text, 40);
      if (!g.guess || (g.mode === 'chameleon' && !g.grid.includes(g.guess))) return;
      g.stolen = norm(g.guess) === norm(g.word);
      finish(g);
    }
  },

  // moves the game on once everyone still here has done their part
  check(g, c) {
    const on = g.players.filter(id => c.online.includes(id));
    if (!on.length || g.done) return;
    // the imposter left: they can't be voted out any more, so the crew wins
    if (g.kind === 'normal' && !c.online.includes(g.imposters[0])) { g.fled = true; g.correct = true; return finish(g); }
    const all = o => on.every(id => o[id]);
    while (g.phase === 'clues' && !c.online.includes(g.order[g.turn])) nextTurn(g); // skip people who left
    if (g.phase === 'answer' && all(g.answers)) { g.phase = 'discuss'; g.choices = {}; }
    if (g.phase === 'discuss' && all(g.choices)) { g.phase = 'vote'; g.votes = {}; g.choices = {}; }
    if (g.phase === 'decide') {
      // settled as soon as the rest can't change it: voting needs a majority, and a tie means another round
      const v = on.filter(id => g.choices[id] === 'vote').length, n = on.filter(id => g.choices[id] === 'next').length;
      if (v * 2 > on.length) decide(g, true);
      else if (n * 2 >= on.length) decide(g, false);
    }
    if (g.phase === 'vote' && all(g.votes)) tally(g);
  },

  view(g, id, c) {
    const mine = g.players.includes(id);
    const imp = g.imposters.includes(id);
    const answered = g.mode === 'question' && g.phase !== 'answer';
    const end = g.phase === 'result';
    let role = null;
    if (mine) {
      role = g.mode === 'question'
        ? { question: g.q[id], imposter: answered && imp }
        : imp ? { imposter: true, category: g.category, hint: g.hint } : { word: g.word, category: g.category };
    }
    return {
      mode: g.mode, noun: { chameleon: 'chameleon', artist: 'fake artist' }[g.mode] || 'imposter',
      grid: g.grid, strokes: g.strokes,
      phase: g.phase, round: g.round, players: g.players, mine,
      turn: g.order[g.turn], clues: g.clues, role,
      crewQ: answered ? g.crewQ : null,
      answers: answered ? g.order.map(p => ({ id: p, text: g.answers[p] || '—', q: end ? g.q[p] : null })) : [],
      answered: Object.keys(g.answers), chosen: Object.keys(g.choices), voted: Object.keys(g.votes),
      targets: g.phase === 'vote' && mine ? targets(g, id, c) : [],
      runoff: !!g.runoff,
      caught: g.phase === 'guess' ? g.imposters[0] : null,
      result: end ? {
        kind: g.kind, imposters: g.imposters, word: g.word, crewQ: g.crewQ, accused: g.accused,
        correct: g.correct, guess: g.guess, stolen: g.stolen, fled: !!g.fled, tally: g.tally, winners: g.done.winners,
      } : null,
    };
  },
});

// who this player can vote for: anyone still here except themselves, or Nobody / Everyone
function targets(g, id, c) {
  const list = [...g.players.filter(p => p !== id && c.online.includes(p)), 'nobody', 'everyone'];
  return g.runoff ? list.filter(t => g.runoff.includes(t)) : list;
}

// after a round of clues: on to the vote, or round again
function decide(g, vote) {
  if (vote) { g.phase = 'vote'; g.votes = {}; }
  else { g.phase = 'clues'; g.round++; g.turn = 0; }
  g.choices = {};
}

function nextTurn(g) {
  if (++g.turn >= g.order.length) { g.phase = 'decide'; g.choices = {}; }
}

// count votes; a tie gets one revote between the tied options, a second tie counts as a miss
function tally(g) {
  const count = {};
  Object.values(g.votes).forEach(t => (count[t] = (count[t] || 0) + 1));
  const max = Math.max(0, ...Object.values(count));
  const top = Object.keys(count).filter(t => count[t] === max);
  if (top.length > 1 && !g.runoff) { g.runoff = top; g.votes = {}; return; }
  const right = g.kind === 'none' ? 'nobody' : g.kind === 'all' ? 'everyone' : g.imposters[0];
  g.accused = top.length === 1 ? top[0] : null;
  g.tally = count;
  g.correct = g.accused === right;
  if (g.kind === 'normal' && g.correct && g.mode !== 'question') g.phase = 'guess';
  else finish(g);
}

function finish(g) {
  const crew = g.players.filter(id => !g.imposters.includes(id));
  g.phase = 'result';
  g.done = {
    winners: g.kind !== 'normal' ? (g.correct ? [...g.players] : [])
      : g.correct && !g.stolen ? crew : g.imposters,
  };
}
