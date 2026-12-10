// Wavelength (co-op): the psychic sees a hidden target on a scale between two opposites
// (like Cold to Hot) and gives a clue. Everyone else moves one shared dial to where they think it is.
// 4 points for a bullseye, 3 or 2 for close, 0 otherwise. Everyone is the psychic once.
const { clean, deal, num } = require('./lib');

module.exports = {
  name: 'Wavelength',
  min: 3,
  counts: false, // co-op
  packs: ['spectrums'],

  options: packs => [
    { id: 'cats', label: 'Scale packs', type: 'multi', choices: Object.keys(packs.get('spectrums')), hint: 'Nothing picked means scales from all of them.' },
    { id: 'laps', label: 'Rounds', type: 'one', choices: ['Everyone once', 'Everyone twice'] },
  ],

  async start(ids, settings, packs, c = {}) {
    const scales = deal(await packs.load('spectrums'), settings.cats, c.seen, ids.length * 2);
    const g = { players: ids, scales, total: ids.length * (settings.laps === 'Everyone twice' ? 2 : 1), round: 0, team: 0, done: null };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    const isHost = c.host === id;
    const psychic = g.players[(g.round - 1) % g.players.length];
    if (m.a === 'clue' && g.phase === 'clue' && id === psychic) {
      const text = clean(m.text, 60);
      if (text) { g.clue = text; g.phase = 'guess'; }
    } else if (m.a === 'dial' && g.phase === 'guess' && id !== psychic && g.players.includes(id)) {
      g.dial = Math.max(0, Math.min(100, Math.round(+m.v) || 0));
    } else if (m.a === 'lock' && g.phase === 'guess' && (id !== psychic || isHost)) {
      const off = Math.abs(g.dial - g.target);
      g.points = off <= 4 ? 4 : off <= 9 ? 3 : off <= 14 ? 2 : 0;
      g.team += g.points;
      g.phase = 'reveal';
    } else if (m.a === 'next' && g.phase === 'reveal' && (id === psychic || isHost)) {
      nextRound(g);
    } else if (m.a === 'skip' && isHost && g.phase === 'clue') {
      nextRound(g);
    }
  },

  check(g, c) {
    // the psychic left before giving a clue: move on
    if (g.phase === 'clue' && !c.online.includes(g.players[(g.round - 1) % g.players.length])) nextRound(g);
  },

  view(g, id) {
    const psychic = g.players[(g.round - 1) % g.players.length];
    const shown = g.phase === 'reveal';
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), round: g.round, rounds: g.total,
      psychic, scale: g.scale, clue: g.clue, dial: g.dial,
      // the most the team could have so far: only rounds already scored count
      target: id === psychic || shown ? g.target : null, points: shown ? g.points : null, team: g.team, max: (shown ? g.round : g.round - 1) * 4,
    };
  },
};

function nextRound(g) {
  if (g.round >= g.total) { g.phase = 'result'; g.done = { winners: [] }; return; }
  Object.assign(g, { scale: g.scales[g.round % g.scales.length], phase: 'clue', clue: null, dial: 50, target: 5 + Math.floor(Math.random() * 91), points: null });
  g.round++;
}
