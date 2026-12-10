// Fibbage: a strange-but-true question with a blank. Everyone writes a believable fake answer,
// then picks the real one from all the answers mixed together.
// +2 for picking the truth, +1 for each person your fake fools.
const { clean, norm, deal, shuffle, top, num } = require('./lib');

module.exports = {
  name: 'Fibbage',
  min: 3,
  counts: true,
  packs: ['fibbage'],

  options: packs => [
    { id: 'cats', label: 'Question packs', type: 'multi', choices: Object.keys(packs.get('fibbage')), hint: 'Nothing picked means questions from all of them.' },
    { id: 'rounds', label: 'Questions', type: 'one', choices: ['3 questions', '5 questions', '7 questions'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const qs = deal(await packs.load('fibbage'), settings.cats, c.seen, num(settings.rounds, 5));
    const g = { players: ids, qs, rounds: Math.min(num(settings.rounds, 3), qs.length), round: 0, scores: {}, done: null };
    nextQuestion(g);
    return g;
  },

  // returns an error message for the player when their fake can't be used
  on(g, id, m, c) {
    const isHost = c.host === id;
    if (m.a === 'lie' && g.phase === 'lie' && g.players.includes(id) && !g.lies[id]) {
      const text = clean(m.text, 40);
      if (!text) return;
      if (norm(text) === norm(g.answer)) return "That's the real answer! Write a fake one.";
      if (Object.values(g.lies).some(l => norm(l) === norm(text))) return 'Someone already wrote that. Try another fake.';
      g.lies[id] = text;
    } else if (m.a === 'skip' && isHost && g.phase === 'lie') {
      toPick(g);
    } else if (m.a === 'pick' && g.phase === 'pick' && g.players.includes(id) && g.picks[id] === undefined) {
      const opt = g.options[m.i];
      if (!opt || opt.by === id) return;
      g.picks[id] = m.i;
    } else if (m.a === 'skip' && isHost && g.phase === 'pick') {
      reveal(g);
    } else if (m.a === 'next' && isHost && g.phase === 'reveal') {
      nextQuestion(g);
    }
  },

  check(g, c) {
    const on = g.players.filter(p => c.online.includes(p));
    if (g.phase === 'lie' && on.every(p => g.lies[p])) toPick(g);
    if (g.phase === 'pick' && on.every(p => g.picks[p] !== undefined)) reveal(g);
  },

  view(g, id) {
    const shown = g.phase === 'reveal';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.rounds, q: g.q,
      wrote: Object.keys(g.lies), myLie: g.lies[id] || null, picked: Object.keys(g.picks), myPick: g.picks[id],
      // before the reveal nobody sees who wrote what (only which one is your own)
      options: g.phase === 'lie' ? [] : g.options.map(o => ({
        text: o.text, mine: o.by === id, truth: shown ? o.by === null : undefined, by: shown ? o.by : undefined,
        pickedBy: shown ? Object.keys(g.picks).filter(p => g.options[g.picks[p]] === o) : undefined,
      })),
      answer: shown ? g.answer : null, gained: shown ? g.gained : null, scores: g.scores,
      winners: g.done ? g.done.winners : null,
    };
  },
};

function nextQuestion(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.done = { winners: top(g.scores, g.players) }; return; }
  [g.q, g.answer] = g.qs[g.round++];
  Object.assign(g, { phase: 'lie', lies: {}, picks: {}, options: [], gained: {} });
}

function toPick(g) {
  g.options = shuffle([{ text: g.answer, by: null }, ...Object.entries(g.lies).map(([by, text]) => ({ text, by }))]);
  g.phase = 'pick';
}

function reveal(g) {
  const add = (p, n) => { g.scores[p] = (g.scores[p] || 0) + n; g.gained[p] = (g.gained[p] || 0) + n; };
  for (const [p, i] of Object.entries(g.picks)) {
    const o = g.options[i];
    if (o.by === null) add(p, 2);
    else add(o.by, 1);
  }
  g.phase = 'reveal';
}
