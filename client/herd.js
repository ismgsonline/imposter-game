// Screens for Herd Mentality.

let herdPicked = null; // the host's first tap when merging two groups
function herdTap(i) {
  if (herdPicked === null) herdPicked = i;
  else { if (herdPicked !== i) act('merge', { from: herdPicked, to: i }); herdPicked = null; }
  render();
}

function herdGroups(G, merging) {
  return `<div class="groups">${G.groups.map((g, i) => {
    const herd = G.phase === 'scored' && g.ids.length && g.ids.every(p => G.herd.includes(p));
    return `<${merging ? `button onclick="herdTap(${i})"` : 'div'} class="group ${herd ? 'herd' : ''} ${herdPicked === i ? 'picked' : ''}">
      <b>${esc(g.text)}</b><span class="who">${g.ids.map(p => av(N(p), 'sm')).join('')}</span><span class="n">${g.ids.length}</span></${merging ? 'button' : 'div'}>`;
  }).join('')}</div>`;
}

function herdPlay(G) {
  const live = G.players.filter(p => (S.players.find(x => x.id === p) || {}).online);
  let out = phaseHead(roundOf(G, 'Question'), G.phase === 'answer' ? `${G.answered.filter(p => live.includes(p)).length}/${live.length} ready` : '')
    + strip(G.players, G.phase === 'answer' ? G.answered : []) + watching(G)
    + `<div class="card center"><div class="big-q">${esc(G.q)}</div><div class="muted small">Match what most people say.</div></div>`;
  if (G.phase === 'answer') {
    out += G.mine && !G.myAnswer ? sendBox('herdans', 'answer', 'Your answer', 40) : wait('Waiting for everyone to answer');
    out += hostBtn("Skip players who haven't answered", 'skip');
  } else if (G.phase === 'group') {
    const host = isHost();
    out += `<div class="card"><div class="label">Answers</div>${host ? `<p class="muted small" style="margin:0 0 10px">${herdPicked === null
      ? 'Two groups mean the same thing? Tap one, then the other, to join them.' : 'Now tap the group to join it with.'}</p>` : ''}${herdGroups(G, host)}</div>`;
    out += host ? `<button class="btn" onclick="herdPicked = null; act('score')">Score it</button>` : waitHost(' to check for matching answers');
  } else if (G.phase === 'scored') {
    out += `<div class="card"><div class="label">${G.herd.length ? 'The herd' : 'No herd this time: the biggest groups tied'}</div>${herdGroups(G, false)}</div>`;
    out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next question' : 'See who won'}</button>` : waitHost();
  }
  return out + scoreList(G.scores, G.players);
}

const herdResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Final scores');

PARTS.cow = `<path d="M22 24q-10-10-6-20q8 8 14 14zM78 24q10-10 6-20q-8 8-14 14z" fill="#fff7e6" ${K}/><path d="M62 60q12-6 16 4q-6 10-16 4z" fill="#20154a"/>` +
  EYES + PUPILS(48, -2) + `<ellipse cx="44" cy="72" rx="12" ry="8" fill="#ff8fc8" ${K}/>`;
MARK.herd = () => face('#c7f26b', 'cow');
GAMEVIEWS.herd = { play: herdPlay, result: herdResult };
