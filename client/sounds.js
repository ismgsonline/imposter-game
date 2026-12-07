// Screens for Sound Effects.

const sfSend = () => { act('clip', { data: rec.data }); rec = { state: 'idle', data: null, key: null }; };

function soundsPlay(G) {
  const done = G.phase === 'record' ? G.recorded : G.phase === 'vote' ? G.voted : [];
  let out = phaseHead(roundOf(G), G.phase !== 'reveal' ? `${done.length}/${G.players.length} ready` : '') + strip(G.players, done) + watching(G)
    + `<div class="card center"><div class="sub">Make the sound of</div><div class="big-q">${esc(G.prompt)}</div></div>`;
  if (G.phase === 'record') {
    out += G.mine && !G.sent ? recorder(`sf${S.index}-${G.round}`, 'sfSend()') : wait('Waiting for everyone to record');
    out += hostBtn("Skip players who haven't recorded", 'skip');
  } else if (G.phase === 'vote' || G.phase === 'reveal') {
    const voting = G.phase === 'vote' && G.mine && G.myVote === undefined;
    out += `<div class="card"><div class="label">${G.phase === 'vote' ? 'Listen, then vote for the best one' : 'The sounds'}</div><div class="clips">${G.entries.map((e, i) =>
      `<div class="clip"><button class="btn ghost" onclick="playClip('${e.clip}')">${ICON.play}Sound ${i + 1}</button>
        ${G.phase === 'reveal' ? `<span class="by">${nameOf(e.by)}</span><b>${plural(e.votes, 'vote')}</b>`
          : e.mine ? '<span class="by">Yours</span>' : voting ? `<button class="btn" onclick="act('vote', { i: ${i} })">Vote</button>` : ''}</div>`).join('')}</div></div>`;
    if (G.phase === 'vote' && !voting) out += wait('Waiting for the votes');
    if (G.phase === 'vote') out += hostBtn("Skip players who haven't voted", 'skip');
    if (G.phase === 'reveal') out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See who won'}</button>` : waitHost();
  }
  return out + scoreList(G.scores, G.players);
}

const soundsResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Final scores');

PARTS.shout = EYES + PUPILS(44, 0) + `<ellipse cx="50" cy="70" rx="11" ry="9" fill="#20154a"/><path d="M86 40l12-6M88 52h12M86 64l12 6" ${K} stroke-width="4"/>`;
MARK.sounds = () => face('#5ee0e0', 'shout');
GAMEVIEWS.sounds = { play: soundsPlay, result: soundsResult };
