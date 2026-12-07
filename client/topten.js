// Screens for Top Ten.

function toptenPlay(G) {
  const [theme, low, high] = G.theme;
  const live = G.players.filter(p => (S.players.find(x => x.id === p) || {}).online);
  const captain = G.captain === S.me, boss = captain || isHost();
  let out = phaseHead(roundOf(G), G.phase === 'answer' ? `${G.answered.filter(p => live.includes(p)).length}/${live.length} ready` : '')
    + strip(G.players, G.phase === 'answer' ? G.answered : [], G.phase === 'order' ? G.captain : null) + watching(G)
    + `<div class="card center"><div class="big-q">${esc(theme)}</div><div class="scale"><span>1 = ${esc(low)}</span><span>10 = ${esc(high)}</span></div></div>`;
  if (G.phase === 'answer') {
    if (G.mine && !G.myAnswer) {
      out += `<div class="card center"><div class="sub">Your secret number</div><div class="bignum">${G.myNum}</div>
        <p class="muted small" style="margin:0 0 10px">Say something that fits your number on this scale. Don't say the number!</p>
        ${sendBox('ttans', 'answer', 'Your answer', 60)}</div>`;
    } else out += wait('Waiting for everyone to answer');
    out += hostBtn("Skip players who haven't answered", 'skip');
  } else {
    const shown = G.phase === 'reveal';
    out += `<div class="card"><div class="label"><span>${shown ? 'How you did' : captain ? 'Put them in order, lowest first' : `${esc(N(G.captain))} is putting them in order`}</span></div>
      <div class="order">${G.order.map((o, i) => `<div class="ord ${shown ? (G.hits.includes(o.id) ? 'hit' : 'miss') : ''}">
        <span class="pos">${shown ? o.num : i + 1}</span>${av(N(o.id), 'sm')}<span class="txt">${esc(o.text)}</span>
        ${G.phase === 'order' && boss ? `<span class="arrows"><button aria-label="Move up" ${i ? '' : 'disabled'} data-p="${esc(o.id)}" onclick="act('move', { id: this.dataset.p, dir: 'up' })">${ICON.up}</button>
          <button aria-label="Move down" ${i < G.order.length - 1 ? '' : 'disabled'} data-p="${esc(o.id)}" onclick="act('move', { id: this.dataset.p, dir: 'down' })">${ICON.down}</button></span>` : ''}</div>`).join('')}</div>
      ${shown ? `<div class="center" style="margin-top:12px"><b>${G.hits.length} of ${G.order.length}</b> in the right place</div>` : ''}</div>`;
    if (G.phase === 'order') out += boss ? `<button class="btn" onclick="act('lock')">Lock it in</button>` : wait('Talk it through on your call');
    else out += boss ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See how you did'}</button>` : waitHost(` or ${esc(N(G.captain))}`);
  }
  return out + `<div class="card center"><div class="label" style="justify-content:center">Team score</div><div class="bignum">${G.team}<small> / ${G.max}</small></div></div>`;
}

const toptenResult = G => teamBanner(G, G.team, G.max);

PARTS.ten = `<rect x="28" y="0" width="44" height="28" rx="8" fill="#fff" ${K}/><path d="M38 8l4-3v18M52 6h8v16h-8z" fill="none" ${K} stroke-width="3.5"/>` +
  EYES + PUPILS(46, 0) + `<path d="M40 70q10 7 20 0" fill="none" ${K}/>`;
MARK.topten = () => face('#5ee0e0', 'ten');
GAMEVIEWS.topten = { play: toptenPlay, result: toptenResult };
