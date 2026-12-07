// Screens for Wavelength. The dial is shared: when one guesser drags it, everyone sees it move.

let wlDrag = null, wlSent = 0;
function wlDial(G, canMove, showTarget) {
  const v = wlDrag ? wlDrag.v : G.dial;
  const zone = showTarget && G.target !== null
    ? [[14, 'z2'], [9, 'z3'], [4, 'z4']].map(([w, c]) => `<span class="zone ${c}" style="left:${G.target - w - 0.5}%;width:${2 * w + 1}%"></span>`).join('') : '';
  return `<div class="dial ${canMove ? 'can' : ''}" ${canMove ? 'data-dial="1"' : ''}>
      <div class="track">${zone}<span class="needle" style="left:${v}%"></span></div>
      <div class="ends"><span>${esc(G.scale[0])}</span><span>${esc(G.scale[1])}</span></div></div>`;
}
// dragging the dial: move the needle right away, send the value a few times a second
const wlValue = (e, el) => { const r = el.querySelector('.track').getBoundingClientRect(); return Math.round(Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100))); };
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('[data-dial]'); if (!el) return;
  e.preventDefault(); el.setPointerCapture(e.pointerId);
  wlDrag = { el, v: wlValue(e, el) }; holdRender = true; wlMove();
});
document.addEventListener('pointermove', e => { if (wlDrag) { wlDrag.v = wlValue(e, wlDrag.el); wlMove(); } });
const wlEnd = () => { if (!wlDrag) return; act('dial', { v: wlDrag.v }); wlDrag = null; holdRender = false; render(); };
document.addEventListener('pointerup', wlEnd);
document.addEventListener('pointercancel', wlEnd);
function wlMove() {
  wlDrag.el.querySelector('.needle').style.left = wlDrag.v + '%';
  if (Date.now() - wlSent > 120) { wlSent = Date.now(); act('dial', { v: wlDrag.v }); }
}

function wavelengthPlay(G) {
  const psychic = G.psychic === S.me, them = esc(N(G.psychic));
  let out = phaseHead(roundOf(G), '') + strip(G.players, [], G.psychic) + watching(G);
  if (G.phase === 'clue') {
    if (psychic) {
      out += `<div class="card"><h2>You're the psychic</h2><p class="muted small" style="margin:0 0 8px">Only you can see the target. Give a clue that points to it on this scale.</p>
        ${wlDial(G, false, true)}${sendBox('wlclue', 'clue', 'Your clue', 60)}</div>`;
    } else out += `<div class="card">${wlDial(G, false, false)}</div>` + wait(`<b>${them}</b> is thinking of a clue`);
    out += isHost() && !psychic ? hostBtn(`Skip ${them}`, 'skip') : '';
  } else if (G.phase === 'guess') {
    const guesser = G.mine && !psychic;
    out += `<div class="card"><div class="sub center">${them}'s clue</div><div class="big-q center">${esc(G.clue)}</div>
      ${wlDial(G, guesser, psychic)}${guesser ? '<p class="muted small center" style="margin:10px 0 0">Drag the dial together, then lock it in.</p>' : ''}</div>`;
    out += guesser || isHost() ? `<button class="btn" onclick="act('lock')">Lock it in</button>` : wait('The others are moving the dial');
  } else if (G.phase === 'reveal') {
    const msg = { 4: 'Bullseye!', 3: 'So close!', 2: 'Not bad.', 0: 'Way off!' }[G.points];
    out += `<div class="card"><div class="sub center">${them}'s clue</div><div class="big-q center">${esc(G.clue)}</div>${wlDial(G, false, true)}
      <div class="center" style="margin-top:12px"><b>${msg}</b> +${G.points}</div></div>`;
    out += psychic || isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See how you did'}</button>` : waitHost(` or ${them}`);
  }
  return out + `<div class="card center"><div class="label" style="justify-content:center">Team score</div><div class="bignum">${G.team}<small> / ${G.max}</small></div></div>`;
}

const wavelengthResult = G => teamBanner(G, G.team, G.rounds * 4);

PARTS.headphones = `<path d="M14 50q0-44 36-44t36 44" fill="none" ${K}/><rect x="6" y="44" width="14" height="24" rx="6" fill="#ff6fae" ${K}/><rect x="80" y="44" width="14" height="24" rx="6" fill="#ff6fae" ${K}/>` +
  EYES + PUPILS(46, 0) + `<path d="M40 70q10 7 20 0" fill="none" ${K}/>`;
MARK.wavelength = () => face('#8fd3ff', 'headphones');
GAMEVIEWS.wavelength = { play: wavelengthPlay, result: wavelengthResult };
