// Top Ten (co-op): everyone gets a secret number from 1 to 10 and answers a theme to match it
// ("1 = worst superpower, 10 = best"). A captain, who changes every round, puts the answers in order.
// The team scores a point for every answer in the right place.
const { clean, deal, shuffle, num } = require('./lib');

module.exports = {
  name: 'Top Ten',
  min: 3,
  counts: false, // everyone wins or loses together, so it doesn't count towards the party
  packs: ['topten'],

  options: packs => [
    { id: 'cats', label: 'Theme packs', type: 'multi', choices: Object.keys(packs.get('topten')), hint: 'Nothing picked means themes from all of them.' },
    { id: 'rounds', label: 'Rounds', type: 'one', choices: ['3 rounds', '5 rounds'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const themes = deal(await packs.load('topten'), settings.cats, c.seen, num(settings.rounds, 3));
    const g = { players: ids, themes, rounds: Math.min(num(settings.rounds, 3), themes.length), round: 0, team: 0, max: 0, done: null };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    const captain = g.players[(g.round - 1) % g.players.length];
    if (m.a === 'answer' && g.phase === 'answer' && g.players.includes(id) && !g.answers[id]) {
      const text = clean(m.text, 60);
      if (text) g.answers[id] = text;
    } else if (m.a === 'skip' && isHost && g.phase === 'answer') {
      toOrder(g);
    } else if (m.a === 'move' && g.phase === 'order' && (id === captain || isHost)) {
      // move one answer up or down
      const i = g.order.indexOf(m.id), j = i + (m.dir === 'up' ? -1 : 1);
      if (i >= 0 && j >= 0 && j < g.order.length) [g.order[i], g.order[j]] = [g.order[j], g.order[i]];
    } else if (m.a === 'lock' && g.phase === 'order' && (id === captain || isHost)) {
      const right = [...g.order].sort((a, b) => g.nums[a] - g.nums[b]);
      g.hits = g.order.filter((p, i) => right[i] === p);
      g.team += g.hits.length;
      g.max += g.order.length;
      g.phase = 'reveal';
    } else if (m.a === 'next' && (id === captain || isHost) && g.phase === 'reveal') {
      nextRound(g);
    }
  },

  check(g, c) {
    if (g.phase === 'answer' && g.players.filter(p => c.online.includes(p)).every(p => g.answers[p])) toOrder(g);
  },

  view(g, id) {
    const shown = g.phase === 'reveal' || g.phase === 'result';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.rounds,
      theme: g.theme, captain: g.players[(g.round - 1) % g.players.length],
      myNum: g.nums[id], answered: Object.keys(g.answers), myAnswer: g.answers[id] || null,
      order: g.phase === 'answer' ? [] : g.order.map(p => ({ id: p, text: g.answers[p] || '—', num: shown ? g.nums[p] : null })),
      hits: shown ? g.hits : [], team: g.team, max: g.max,
    };
  },
};

function nextRound(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.done = { winners: [] }; return; }
  g.theme = g.themes[g.round++];
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  Object.assign(g, { phase: 'answer', answers: {}, order: [], hits: [], nums: Object.fromEntries(g.players.map((p, i) => [p, nums[i % 10]])) });
}

function toOrder(g) {
  g.order = shuffle(g.players.filter(p => g.answers[p]));
  g.phase = 'order';
}
