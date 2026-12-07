// Screens for Heads Up and Taboo.

function headsupPlay(G) {
  const taboo = G.mode === 'taboo', who = G.who, mine = who === S.me, them = esc(N(who));
  let out = phaseHead(`Turn ${G.turnNo} of ${G.players.length}`, G.phase === 'turn' ? timer(G.left) : '') + strip(G.players, [], who) + watching(G);

  if (G.phase === 'ready') {
    const how = taboo
      ? (mine ? "Describe each word without saying it or any of its banned words. When someone guesses it, tap who it was."
              : `${them} describes, you guess out loud. If they say a banned word, tap Taboo!`)
      : (mine ? "Don't look at your screen! Everyone else will describe words to you. Guess them out loud."
              : `Describe each word to ${them} without saying it. Tap Got it when they guess it.`);
    out += `<div class="card center">${face(col(N(who)), 'look', 'bigface')}<h2>${mine ? "You're up!" : `${them} is up`}</h2>
      <p class="muted small" style="margin:0">${how}</p></div>`;
    out += mine || isHost() ? `<button class="btn" onclick="act('go')">Start the timer</button>`
      : wait(`Waiting for <b>${them}</b>${who === S.host ? '' : ` or <b>${esc(N(S.host))}</b>`} to start`);
    if (isHost() && !mine) out += hostBtn(`Skip ${them}'s turn`, 'skip');
  } else if (G.phase === 'turn') {
    const turnScore = G.log.filter(l => l.ok).length;
    if (!G.card) {
      // the Heads Up guesser: no word on screen
      out += `<div class="card secret center"><div class="word">?</div><div class="sub">Guess the word out loud!</div>
        <div class="hint">${plural(turnScore, 'word')} so far</div></div>`;
    } else {
      const banned = G.card.banned ? `<div class="banned">${G.card.banned.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '';
      out += `<div class="card secret center"><div class="sub">${taboo ? (mine ? "Describe, but don't say:" : 'The word') : `Describe it to ${them}`}</div>
        <div class="word">${esc(G.card.word)}</div>${banned}</div>`;
      if (!taboo && G.mine) {
        out += `<div class="row"><button class="btn ghost" onclick="act('pass')">Pass</button><button class="btn" onclick="act('got')">Got it</button></div>`;
      } else if (taboo && mine) {
        out += `<div class="card"><h2>Who guessed it?</h2><div class="vote">${G.players.filter(p => p !== who).map(p =>
          `<button data-p="${esc(p)}" onclick="act('got', { by: this.dataset.p })">${av(N(p), 'sm')}<span>${nameOf(p)}</span></button>`).join('')}</div></div>
          <button class="btn ghost" onclick="act('pass')">Pass</button>`;
      } else if (taboo && G.mine) {
        out += `<button class="btn red" onclick="act('buzz')">Taboo!</button>`;
      }
    }
    if (G.log.length) out += `<div class="card"><div class="label">This turn</div><div class="chips">${G.log.map(l =>
      `<span class="chip ${l.ok ? 'on' : 'off'}">${esc(l.word)}</span>`).join('')}</div></div>`;
  }
  return out + scoreList(G.scores, G.players);
}

const headsupResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Final scores');

PARTS.forehead = `<rect x="30" y="2" width="40" height="26" rx="5" fill="#fff" ${K}/><path d="M45 11q0-5 5-5t5 5q0 4-5 5v3" fill="none" ${K} stroke-width="3.5"/>` +
  EYES + PUPILS(41, 0) + `<path d="M40 70q10 7 20 0" fill="none" ${K}/>`;
PARTS.zip = EYES + PUPILS(48, 0) + `<path d="M30 68h40" ${K}/><path d="M36 63v10M44 63v10M52 63v10M60 63v10" ${K} stroke-width="3"/>`;
MARK.headsup = () => face('#ff8a7a', 'forehead');
MARK.taboo = () => face('#7070eb', 'zip');
GAMEVIEWS.headsup = GAMEVIEWS.taboo = { play: headsupPlay, result: headsupResult };
