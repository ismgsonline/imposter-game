// Reflex and Blind Clock: quick rounds, each phone measures its own time so internet lag doesn't decide the winner.
//   reaction (Reflex)    Wait for the screen to turn green, then tap as fast as you can. Tapping early is a foul.
//   stop (Blind Clock)   A clock counts up from 0 and vanishes after a moment (3 seconds at most).
//                        Stop it as close to the target (1 to 60 seconds) as you can.
// The best player each round gets a point.
const { top, num } = require('./lib');
const TARGETS = ['1s', '3s', '5s', '10s', '15s', '30s', '60s'];

module.exports = mode => ({
  name: mode === 'stop' ? 'Blind Clock' : 'Reflex',
  min: 2,
  counts: true,
  packs: [],

  options: () => [
    ...(mode === 'stop' ? [{ id: 'target', label: 'Stop the clock at', type: 'one', choices: TARGETS, def: '10s' }] : []),
    { id: 'rounds', label: 'Rounds', type: 'one', choices: ['3 rounds', '5 rounds'] },
  ],

  async start(ids, settings) {
    const target = num(settings.target, 10) * 1000;
    // the clock is on screen for 30% of the target, 3 seconds at most
    const g = { players: ids, mode, target, show: Math.min(3000, target * 0.3), rounds: num(settings.rounds, 3), round: 0, scores: {}, done: null };
    nextRound(g);
    return g;
  },

  on(g, id, m, c) {
    if (m.a === 'time' && g.phase === 'go' && g.players.includes(id) && g.times[id] === undefined) {
      const ms = Math.round(+m.ms);
      g.times[id] = Number.isFinite(ms) && ms >= 0 && ms < 180000 ? ms : -1; // -1 = foul / no time
    } else if (m.a === 'next' && c.host === id && g.phase === 'shown') {
      nextRound(g);
    }
  },

  check(g, c) {
    const now = Date.now();
    if (g.phase === 'count' && now >= g.deadline) {
      // round starts: phones start their own clocks when this arrives
      g.phase = 'go';
      g.deadline = now + (g.mode === 'stop' ? g.target + 10000 : g.delay + 4000);
    }
    const on = g.players.filter(p => c.online.includes(p));
    if (g.phase === 'go' && (now >= g.deadline || on.every(p => g.times[p] !== undefined))) finishRound(g);
  },

  view(g, id) {
    return {
      phase: g.phase, players: g.players, mine: g.players.includes(id), mode: g.mode, round: g.round, rounds: g.rounds,
      delay: g.phase === 'go' ? g.delay : null, left: g.deadline ? g.deadline - Date.now() : 0,
      done: Object.keys(g.times), myTime: g.times[id], target: g.target, show: g.show,
      times: g.phase === 'shown' || g.phase === 'result' ? g.times : null, best: g.best, scores: g.scores,
      winners: g.done ? g.done.winners : null,
    };
  },
});

function nextRound(g) {
  if (g.round >= g.rounds) { g.phase = 'result'; g.deadline = null; g.done = { winners: top(g.scores, g.players) }; return; }
  g.round++;
  // a 3-second "get ready" countdown, then go
  Object.assign(g, { phase: 'count', deadline: Date.now() + 3000, times: {}, best: [], delay: 1500 + Math.floor(Math.random() * 3500) });
}

function finishRound(g) {
  const valid = Object.entries(g.times).filter(([, t]) => t >= 0);
  const score = t => (g.mode === 'stop' ? Math.abs(t - g.target) : t);
  const bestScore = Math.min(...valid.map(([, t]) => score(t)));
  g.best = valid.filter(([, t]) => score(t) === bestScore).map(([p]) => p);
  g.best.forEach(p => (g.scores[p] = (g.scores[p] || 0) + 1));
  g.phase = 'shown';
  g.deadline = null;
}
