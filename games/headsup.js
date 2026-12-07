// Heads Up and Taboo: timed turns of describing words, everyone gets one turn.
//   headsup  The player whose turn it is guesses; everyone else sees the word and describes it.
//            Any describer taps Got it or Pass. The guesser scores a point for each word.
//   taboo    The player whose turn it is describes a word without saying its banned words;
//            the others guess out loud. The describer taps who got it: both score a point.
//            Anyone watching can tap "Taboo!" if a banned word is said: the describer loses a point.
const { deck, top, num } = require('./lib');

module.exports = mode => ({
  name: mode === 'taboo' ? 'Taboo' : 'Heads Up',
  min: 3,
  counts: true,
  packs: [mode === 'taboo' ? 'taboo' : 'words'],

  options: packs => [
    { id: 'cats', label: 'Categories', type: 'multi', choices: Object.keys(packs.get(mode === 'taboo' ? 'taboo' : 'words')),
      hint: 'Nothing picked means words from all of them.' },
    { id: 'time', label: 'Time per turn', type: 'one', choices: ['45 seconds', '60 seconds', '90 seconds'] },
  ],

  async start(ids, settings, packs) {
    const data = await packs.load(mode === 'taboo' ? 'taboo' : 'words');
    // words.json is { category: { word: hint } }, taboo.json is { category: { word: [banned words] } }
    const words = deck(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Object.entries(v)])), settings.cats);
    return {
      players: ids, mode, order: ids, turn: 0, phase: 'ready', secs: num(settings.time, 60),
      words, card: null, deadline: null, scores: {}, log: [], done: null,
    };
  },

  on(g, id, m, c) {
    const who = g.order[g.turn];
    const isHost = c.host === id;
    if (m.a === 'go' && g.phase === 'ready' && (id === who || isHost)) {
      g.phase = 'turn';
      g.deadline = Date.now() + g.secs * 1000;
      g.log = [];
      next(g);
    } else if (g.phase === 'turn' && g.card) {
      const word = g.card[0];
      if (mode === 'headsup' && id !== who && g.players.includes(id) && (m.a === 'got' || m.a === 'pass')) {
        if (m.a === 'got') g.scores[who] = (g.scores[who] || 0) + 1;
        g.log.push({ word, ok: m.a === 'got' });
        next(g);
      } else if (mode === 'taboo' && id === who && m.a === 'got' && g.players.includes(m.by) && m.by !== who) {
        g.scores[who] = (g.scores[who] || 0) + 1;
        g.scores[m.by] = (g.scores[m.by] || 0) + 1;
        g.log.push({ word, ok: true, by: m.by });
        next(g);
      } else if (mode === 'taboo' && id === who && m.a === 'pass') {
        g.log.push({ word, ok: false });
        next(g);
      } else if (mode === 'taboo' && id !== who && g.players.includes(id) && m.a === 'buzz') {
        g.scores[who] = (g.scores[who] || 0) - 1;
        g.log.push({ word, ok: false, buzz: id });
        next(g);
      }
    } else if (m.a === 'skip' && isHost && g.phase === 'ready') {
      endTurn(g);
    }
  },

  check(g, c) {
    if (g.done) return;
    if (g.phase === 'turn' && Date.now() >= g.deadline) endTurn(g);
    // skip the turn of someone who left
    while (g.phase === 'ready' && !c.online.includes(g.order[g.turn])) endTurn(g);
  },

  view(g, id) {
    const who = g.order[g.turn];
    const seesCard = g.phase === 'turn' && g.card && (mode === 'taboo' || id !== who);
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), who, mode,
      left: g.deadline ? g.deadline - Date.now() : 0,
      card: seesCard ? { word: g.card[0], banned: mode === 'taboo' ? g.card[1] : null } : null,
      scores: g.scores, log: g.log, turnNo: g.turn + 1,
      winners: g.done ? g.done.winners : null,
    };
  },
});

function next(g) {
  if (!g.words.length) return endTurn(g);
  g.card = g.words.pop();
}

function endTurn(g) {
  g.card = null;
  g.deadline = null;
  if (++g.turn >= g.order.length) {
    g.phase = 'result';
    g.done = { winners: top(g.scores, g.players) };
  } else g.phase = 'ready';
}
