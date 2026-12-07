// Screens for Fibbage.

const blank = q => esc(q).replace('___', '<span class="blank"></span>');

function fibbagePlay(G) {
  const live = G.players.filter(p => (S.players.find(x => x.id === p) || {}).online);
  const done = G.phase === 'lie' ? G.wrote : G.phase === 'pick' ? G.picked : [];
  let out = phaseHead(roundOf(G, 'Question'), G.phase !== 'reveal' ? `${done.filter(p => live.includes(p)).length}/${live.length} ready` : '')
    + strip(G.players, done) + watching(G) + `<div class="card center"><div class="big-q">${blank(G.q)}</div></div>`;
  if (G.phase === 'lie') {
    out += G.mine && !G.myLie
      ? `<p class="muted small center">Write a fake answer good enough to fool everyone.</p>${sendBox('lie', 'lie', 'Your fake answer', 40)}`
      : wait('Waiting for everyone to write a fake');
    out += hostBtn("Skip players who haven't written", 'skip');
  } else if (G.phase === 'pick') {
    out += G.mine && G.myPick === undefined
      ? `<div class="card"><h2>Which one is true?</h2><div class="opts">${G.options.map((o, i) => o.mine
          ? `<button class="opt" disabled>${esc(o.text)}<small>yours</small></button>`
          : `<button class="opt" onclick="act('pick', { i: ${i} })">${esc(o.text)}</button>`).join('')}</div></div>`
      : wait('Waiting for everyone to pick');
    out += hostBtn("Skip players who haven't picked", 'skip');
  } else if (G.phase === 'reveal') {
    out += `<div class="card"><div class="label">The answers</div><div class="opts">${G.options.map(o =>
      `<div class="opt ${o.truth ? 'truth' : ''}"><b>${esc(o.text)}</b><small>${o.truth ? 'The truth' : `Fake by ${nameOf(o.by)}`}</small>
        ${o.pickedBy.length ? `<span class="who">${o.pickedBy.map(p => av(N(p), 'sm')).join('')}</span>` : ''}</div>`).join('')}</div></div>`;
    out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next question' : 'See who won'}</button>` : waitHost();
  }
  return out + scoreList(G.scores, G.players, 'Scores', G.gained);
}

const fibbageResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Final scores');

PARTS.liar = EYES + PUPILS(46, 3) + `<path d="M52 56q2-4 6-2l40 4q4 3 0 6l-40 2q-6 0-6-4z" fill="#ffa94d" ${K}/><path d="M34 74q10 4 18-2" fill="none" ${K}/>`;
MARK.fibbage = () => face('#ff8fc8', 'liar');
GAMEVIEWS.fibbage = { play: fibbagePlay, result: fibbageResult };
