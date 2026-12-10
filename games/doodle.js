// Doodle: everyone gets a different thing to draw in 25 seconds, then guesses what everyone else drew.
//   Normal    draw as you like
//   One line  one stroke only: lifting your finger ends the drawing
//   Blind     the canvas stays blank while you draw, you see it at the reveal
// +1 for each drawing you guess right, +1 for each person who guesses yours.
const { deal, shuffle, top, num } = require('./lib');
const DRAW_MS = 25000;
const GRACE = 2500; // the server waits a little past the on-screen timer, for drawings still on their way

module.exports = {
  name: 'Doodle',
  min: 3,
  counts: true,
  packs: ['doodle'],

  options: packs => [
    { id: 'mode', label: 'Mode', type: 'one', choices: ['Normal', 'One line', 'Blind'] },
    { id: 'cats', label: 'Prompt packs', type: 'multi', choices: Object.keys(packs.get('doodle')), hint: 'Nothing picked means prompts from all of them.' },
    { id: 'rounds', label: 'Rounds', type: 'one', choices: ['1 round', '2 rounds', '3 rounds'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const g = { players: ids, mode: settings.mode || 'Normal', prompts: deal(await packs.load('doodle'), settings.cats, c.seen, ids.length * (num(settings.rounds, 1) + 1)),
                rounds: num(settings.rounds, 1), round: 0, scores: {}, done: null };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    if (m.a === 'drawing' && g.phase === 'draw' && g.players.includes(id) && !g.art[id]) {
      // a drawing is a list of strokes, each a list of numbers from 0 to 1000
      const strokes = (Array.isArray(m.strokes) ? m.strokes : []).slice(0, 200)
        .map(p => (Array.isArray(p) ? p.slice(0, 1600).map(n => Math.max(0, Math.min(1000, Math.round(+n) || 0))) : []))
        .filter(p => p.length >= 2);
      g.art[id] = g.mode === 'One line' ? strokes.slice(0, 1) : strokes;
    } else if (m.a === 'guesses' && g.phase === 'guess' && g.players.includes(id) && !g.guesses[id] && m.guesses) {
      // { artist id: prompt }, for everyone else's drawing
      g.guesses[id] = Object.fromEntries(Object.entries(m.guesses).filter(([a, p]) => a !== id && g.art[a] && g.options.includes(p)));
    } else if (m.a === 'skip' && isHost && g.phase === 'guess') {
      reveal(g);
    } else if (m.a === 'next' && isHost && g.phase === 'reveal') {
      nextRound(g);
    }
  },

  check(g, c) {
    const on = g.players.filter(p => c.online.includes(p));
    if (g.phase === 'draw' && (on.every(p => g.art[p]) || Date.now() >= g.deadline)) {
      g.phase = 'guess';
      g.deadline = null;
      g.options = shuffle(g.players.filter(p => g.art[p]).map(p => g.prompt[p]));
    }
    if (g.phase === 'guess' && on.every(p => g.guesses[p])) reveal(g);
  },

  view(g, id) {
    const shown = g.phase === 'reveal';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), mode: g.mode, round: g.round, rounds: g.rounds,
      myPrompt: g.prompt[id], left: g.deadline ? g.deadline - GRACE - Date.now() : 0, drew: Object.keys(g.art), sent: !!g.art[id],
      art: g.phase === 'draw' ? {} : g.art, options: g.options, guessed: Object.keys(g.guesses), myGuesses: g.guesses[id] || null,
      prompts: shown ? g.prompt : null, guesses: shown ? g.guesses : null, gained: shown ? g.gained : null, scores: g.scores,
      winners: g.done ? g.done.winners : null,
    };
  },
};

function nextRound(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.done = { winners: top(g.scores, g.players) }; return; }
  g.round++;
  const prompt = Object.fromEntries(g.players.map((p, i) => [p, g.prompts[(g.round * g.players.length + i) % g.prompts.length]]));
  Object.assign(g, { phase: 'draw', prompt, art: {}, guesses: {}, options: [], gained: {}, deadline: Date.now() + DRAW_MS + GRACE });
}

function reveal(g) {
  const add = (p, n) => { g.scores[p] = (g.scores[p] || 0) + n; g.gained[p] = (g.gained[p] || 0) + n; };
  for (const [guesser, gs] of Object.entries(g.guesses)) {
    for (const [artist, p] of Object.entries(gs)) {
      if (p === g.prompt[artist]) { add(guesser, 1); add(artist, 1); }
    }
  }
  g.phase = 'reveal';
}
