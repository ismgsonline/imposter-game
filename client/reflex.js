// Screens for Reflex. Each phone times itself from the moment the round reaches it.

let rx = { key: null, start: 0, sent: false };
function rxRound(G) {
  const key = S.index + ':' + G.round;
  if (rx.key !== key) rx = { key, start: S.at, sent: false };
  return rx;
}
function rxTap() {
  const G = S.game; if (!G || G.phase !== 'go' || rx.sent || !G.mine) return;
  const now = Date.now();
  let ms = now - rx.start;
  if (G.mode === 'reaction') ms = now < rx.start + G.delay ? -1 : now - (rx.start + G.delay); // -1: tapped too early
  rx.sent = true; rx.ms = ms;
  act('time', { ms });
  render();
}
const secs = ms => (ms / 1000).toFixed(2);
// the running clock and the reaction pad update on their own, without redrawing the page
setInterval(() => {
  const G = S && S.game;
  if (!G || G.phase !== 'go' || !G.mine) return;
  const el = document.querySelector('.rxpad'); if (!el) return;
  const t = Date.now() - rx.start;
  if (G.mode === 'stop') { const c = el.querySelector('.clock'); if (c && !rx.sent) c.textContent = t < 3000 ? secs(t) : '?.??'; }
  else if (!rx.sent) { const go = t >= G.delay; el.classList.toggle('green', go); el.querySelector('.clock').textContent = go ? 'TAP!' : 'Wait…'; }
}, 16);

function reflexPlay(G) {
  const stop = G.mode === 'stop';
  let out = phaseHead(roundOf(G), G.phase === 'go' ? `${G.done.length}/${G.players.length} done` : '') + strip(G.players, G.phase === 'go' ? G.done : []) + watching(G);
  if (G.phase === 'count') {
    out += `<div class="card center"><h2>${stop ? 'Stop the timer at exactly 10.00' : 'Tap the moment it turns green'}</h2>
      <p class="muted small">${stop ? 'The clock disappears after 3 seconds. Count in your head!' : 'Tap too early and it\'s a foul.'}</p>
      <div class="bignum">${timer(G.left)}</div></div>`;
  } else if (G.phase === 'go') {
    const r = rxRound(G);
    if (!G.mine) out += wait('Watching this round');
    else if (r.sent) out += `<div class="card center"><div class="sub">${stop ? 'You stopped at' : 'Your time'}</div>
      <div class="bignum">${r.ms < 0 ? 'Foul!' : stop ? secs(r.ms) : r.ms + ' ms'}</div></div>` + wait('Waiting for the others');
    else out += `<button class="rxpad ${stop ? 'stop' : ''}" onpointerdown="rxTap()"><span class="clock">${stop ? '0.00' : 'Wait…'}</span>
      <small>${stop ? 'Tap to stop' : 'Tap when green'}</small></button>`;
  } else if (G.phase === 'shown') {
    const t = G.times || {};
    const show = p => (t[p] === undefined ? 'no time' : t[p] < 0 ? 'foul' : stop ? secs(t[p]) : t[p] + ' ms');
    const order = [...G.players].sort((a, b) => {
      const v = p => (t[p] === undefined || t[p] < 0 ? Infinity : stop ? Math.abs(t[p] - G.target) : t[p]);
      return v(a) - v(b);
    });
    out += `<div class="card"><div class="label">Round ${G.round}</div><div class="scores">${order.map(p =>
      `<div class="it ${G.best.includes(p) ? 'best' : ''}">${av(N(p), 'sm')}<span>${nameOf(p)}</span><b>${show(p)}</b></div>`).join('')}</div></div>`;
    out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See who won'}</button>` : waitHost();
  }
  return out + scoreList(G.scores, G.players, 'Rounds won');
}

const reflexResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Rounds won');

PARTS.zap = `<path d="M54 -6 40 18h12l-8 18 22-28H54l8-14z" fill="#ffc93c" ${K} stroke-width="4"/>` + EYES + PUPILS(46, 0) + `<ellipse cx="50" cy="70" rx="7" ry="6" fill="#20154a"/>`;
MARK.reflex = () => face('#ff8a7a', 'zap');
GAMEVIEWS.reflex = { play: reflexPlay, result: reflexResult };
