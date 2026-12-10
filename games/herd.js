// Herd Mentality: everyone answers the same question and tries to match the most people.
// Matching answers are grouped (the host can merge near-matches); the biggest group scores a point each.
// A tie for the biggest group scores nothing.
const { clean, norm, deal, top, num } = require('./lib');

module.exports = {
  name: 'Herd Mentality',
  min: 3,
  counts: true,
  packs: ['herd'],

  options: packs => [
    { id: 'cats', label: 'Question packs', type: 'multi', choices: Object.keys(packs.get('herd')), hint: 'Nothing picked means questions from all of them.' },
    { id: 'rounds', label: 'Questions', type: 'one', choices: ['5 questions', '8 questions', '10 questions'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const qs = deal(await packs.load('herd'), settings.cats, c.seen, num(settings.rounds, 5));
    const g = { players: ids, qs, rounds: Math.min(num(settings.rounds, 5), qs.length), round: 0, scores: {}, done: null };
    nextQuestion(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    if (m.a === 'answer' && g.phase === 'answer' && g.players.includes(id) && !g.answers[id]) {
      const text = clean(m.text, 40);
      if (text) g.answers[id] = text;
    } else if (m.a === 'skip' && isHost && g.phase === 'answer') {
      toGroups(g);
    } else if (m.a === 'merge' && isHost && g.phase === 'group' && g.groups[m.from] && g.groups[m.to] && m.from !== m.to) {
      // drop one group's answers into another
      g.groups[m.to].ids.push(...g.groups[m.from].ids);
      g.groups.splice(m.from, 1);
    } else if (m.a === 'score' && isHost && g.phase === 'group') {
      const sizes = g.groups.map(x => x.ids.length), max = Math.max(...sizes);
      const winners = max > 1 && sizes.filter(n => n === max).length === 1 ? g.groups[sizes.indexOf(max)].ids : [];
      winners.forEach(p => (g.scores[p] = (g.scores[p] || 0) + 1));
      g.herd = winners;
      g.phase = 'scored';
    } else if (m.a === 'next' && isHost && g.phase === 'scored') {
      nextQuestion(g);
    }
  },

  check(g, c) {
    if (g.phase === 'answer' && g.players.filter(p => c.online.includes(p)).every(p => g.answers[p])) toGroups(g);
  },

  view(g, id) {
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.rounds, q: g.q,
      answered: Object.keys(g.answers), myAnswer: g.answers[id] || null,
      groups: g.phase === 'answer' ? [] : g.groups, herd: g.herd, scores: g.scores,
      winners: g.done ? g.done.winners : null,
    };
  },
};

function nextQuestion(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.done = { winners: top(g.scores, g.players) }; return; }
  g.q = g.qs[g.round++];
  Object.assign(g, { phase: 'answer', answers: {}, groups: [], herd: [] });
}

// group answers that match, biggest group first
function toGroups(g) {
  const groups = [];
  for (const id of g.players) {
    const text = g.answers[id];
    if (!text) continue;
    const found = groups.find(x => x.key === norm(text));
    if (found) found.ids.push(id);
    else groups.push({ key: norm(text), text, ids: [id] });
  }
  g.groups = groups.sort((a, b) => b.ids.length - a.ids.length).map(({ text, ids }) => ({ text, ids }));
  g.phase = 'group';
}
