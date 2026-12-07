// Screens for Reverse Audio.

const rvSend = () => { act('clip', { data: rec.data }); rec = { state: 'idle', data: null, key: null }; };
const playBtn = (id, backwards, text) => `<button class="btn ghost" onclick="playClip('${id}', ${backwards})">${ICON.play}${text}</button>`;

function reversePlay(G) {
  const sp = esc(N(G.speaker)), cp = esc(N(G.copier)), key = `rv${S.index}-${G.round}`;
  let out = phaseHead(roundOf(G), G.phase === 'guess' ? `${G.guessed.length}/${G.players.length - 1} ready` : '')
    + strip(G.players, G.phase === 'guess' ? G.guessed : [], G.phase === 'say' ? G.speaker : G.phase === 'copy' ? G.copier : null) + watching(G);
  if (G.phase === 'say') {
    out += G.speaker === S.me
      ? `<div class="card center"><div class="sub">Say this out loud</div><div class="big-q">${esc(G.phrase)}</div>
          <p class="muted small" style="margin:0">${cp} will hear it backwards and try to copy it.</p></div>${recorder(key + 'say', 'rvSend()')}`
      : wait(`<b>${sp}</b> is recording a secret phrase`);
  } else if (G.phase === 'copy') {
    out += G.copier === S.me
      ? `<div class="card center"><h2>Copy this sound</h2><p class="muted small" style="margin:0 0 10px">This is ${sp}'s phrase played backwards. Listen, then record yourself making the same sounds as closely as you can.</p>
          ${playBtn(G.original, true, 'Play it backwards')}</div>${recorder(key + 'copy', 'rvSend()')}`
      : wait(`<b>${cp}</b> is copying ${sp}'s backwards phrase`);
  } else if (G.phase === 'guess') {
    if (G.speaker === S.me) out += wait('The others are guessing your phrase');
    else if (!G.mine || G.myGuess) out += wait('Waiting for everyone to guess');
    else out += `<div class="card center"><h2>What's the phrase?</h2><p class="muted small" style="margin:0 0 10px">${cp}'s copy, flipped the right way round.</p>
        ${playBtn(G.copy, true, 'Play it')}</div>${sendBox('rvguess', 'guess', 'Your guess', 60)}`;
    out += hostBtn("Skip players who haven't guessed", 'skip');
  } else if (G.phase === 'reveal') {
    out += `<div class="card center"><div class="sub">The phrase was</div><div class="big-q">${esc(G.phrase)}</div>
        <div class="row" style="flex-wrap:wrap">${playBtn(G.original, false, `${sp}'s original`)}${playBtn(G.copy, true, `${cp}'s copy`)}</div></div>
      <div class="card"><div class="label">Guesses</div><div class="scores">${Object.entries(G.guesses).map(([p, t]) =>
        `<div class="it ${G.right.includes(p) ? 'best' : ''}">${av(N(p), 'sm')}<span>${nameOf(p)}</span><b class="txt">${esc(t)}</b></div>`).join('')}</div></div>`;
    out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See how you did'}</button>` : waitHost();
  }
  return out;
}

const reverseResult = G => teamBanner(G, G.hits, Math.max(1, G.tries));

PARTS.backwards = EYES + PUPILS(46, -3) + `<path d="M34 70q16-8 32 0" fill="none" ${K}/><path d="M84 16q10 10 0 22M90 8q16 18 0 38" fill="none" ${K} stroke-width="4"/>`;
MARK.reverse = () => face('#b9a2ff', 'backwards');
GAMEVIEWS.reverse = { play: reversePlay, result: reverseResult };
