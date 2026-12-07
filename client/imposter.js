// Screens for Imposter, Odd Question, Chameleon and Fake Artist (they share their rules).
// G.noun is what the odd one out is called in this game: imposter, chameleon or fake artist.

const cap = t => t[0].toUpperCase() + t.slice(1);

// Chameleon: the 4x4 grid of words, with the secret word marked for everyone who knows it
const wordGrid = (G, mark = null, pickable = false) => `<div class="grid16">${G.grid.map(w =>
  pickable ? `<button class="gw" data-w="${esc(w)}" onclick="act('guess', { text: this.dataset.w })">${esc(w)}</button>`
           : `<span class="gw ${w === mark ? 'on' : ''}">${esc(w)}</span>`).join('')}</div>`;

// Fake Artist: the shared drawing, each player's strokes in their own colour
function artBoard(G, canDraw = false) {
  DRAW.art = {
    strokes: G.strokes.map(st => ({ c: col(N(st.id)), p: st.p })),
    can: canDraw, color: col(N(S.me)),
    onEnd: st => { DRAW.art.can = false; DRAW.art.strokes.push(st); act('stroke', { p: st.p }); },
  };
  return drawBox('art', DRAW.art);
}

function secret(G) {
  if (!G.role) return '';
  const imp = G.role.imposter;
  if (!shown) {
    const what = G.mode === 'question' ? 'question' : 'role';
    return `<div class="card secret closed" onclick="reveal()"><div class="eye">${face('#b9a2ff', 'shut')}</div><b>Tap to see your ${what}</b>
      <div class="sub">Keep your screen hidden from others</div></div>`;
  }
  const hide = `<span class="hide">tap to hide</span>`;
  const disguise = face('#ff8fc8', 'disguise', 'imp-fig');
  const youAre = `${hide}${disguise}<div class="sub">You are the</div><div class="word">${G.noun.toUpperCase()}</div>`;
  if (G.mode === 'question') {
    if (G.phase === 'answer')
      return `<div class="card secret" onclick="reveal()">${hide}<div class="sub">Your question</div><div class="q">${esc(G.role.question)}</div></div>`;
    return imp
      ? `<div class="card secret imp" onclick="reveal()">${youAre}
          <div class="sub" style="margin-top:8px">You answered: <b>${esc(G.role.question)}</b></div>
          <div class="hint">Everyone else: ${esc(G.crewQ)}</div></div>`
      : `<div class="card secret" onclick="reveal()">${hide}<div class="sub">The crew's question</div><div class="q">${esc(G.crewQ)}</div>
          <div class="sub">The imposter answered a different one. Who doesn't fit?</div></div>`;
  }
  if (G.mode === 'chameleon') {
    return imp
      ? `<div class="card secret imp" onclick="reveal()">${youAre}<div class="sub">Topic: <b>${esc(G.role.category)}</b></div>${wordGrid(G)}</div>`
      : `<div class="card secret" onclick="reveal()">${hide}<div class="sub">${esc(G.role.category)}</div><div class="word">${esc(G.role.word)}</div>
          <div class="sub">One of you doesn't know which word it is.</div>${wordGrid(G, G.role.word)}</div>`;
  }
  return imp
    ? `<div class="card secret imp" onclick="reveal()">${youAre}
        <div class="sub">Category: <b>${esc(G.role.category)}</b></div>${G.role.hint && G.mode === 'word' ? `<div class="hint">Hint: ${esc(G.role.hint)}</div>` : ''}</div>`
    : `<div class="card secret" onclick="reveal()">${hide}<div class="sub">${esc(G.role.category)}</div><div class="word">${esc(G.role.word)}</div>
        <div class="sub">One of you doesn't know this word.</div></div>`;
}

const clues = G => (G.mode === 'artist' ? (G.strokes.length ? `<div class="card"><div class="label">The drawing</div>${artBoard(G)}</div>` : '') : feed('Clues', G.clues));
function answers(G) {
  const r = G.result;
  // in the results, show which answers were to a different question
  const items = G.answers.map(a => ({ ...a, aq: r && a.q !== r.crewQ ? a.q : null }));
  const top = G.crewQ && !r ? `<div class="crewq">Crew's question: <b>${esc(G.crewQ)}</b></div>` : '';
  return feed('Answers', items, top);
}
const label = t => (t === 'nobody' ? 'Nobody' : t === 'everyone' ? 'Everyone' : N(t));

function yourTurn(G) {
  const imp = G.role.imposter;
  if (G.mode === 'artist') {
    return `<div class="card"><h2>Your turn ${ICON.pencil}</h2><p class="muted small" style="margin:0 0 8px">${imp
      ? 'Fake it! Add one stroke that could fit the drawing.' : 'Add one stroke. Not so obvious that the fake artist can guess the word.'}</p>${artBoard(G, true)}</div>`;
  }
  const one = G.mode === 'chameleon';
  return `<div class="card"><h2>Your turn ${ICON.pencil}</h2><p class="muted small" style="margin:0 0 8px">${imp
      ? `Bluff! Give a ${one ? 'one-word ' : ''}clue vague enough to fit the word everyone else has.`
      : `${one ? 'One word' : 'Describe the word without saying it'}. Not so obvious that the ${G.noun} can guess it.`}</p>
    ${sendBox('clue', 'clue', one ? 'One word' : 'Your clue', one ? 30 : 80)}</div>`;
}

function imposterPlay(G) {
  const host = isHost();
  const online = id => (S.players.find(p => p.id === id) || {}).online;
  const live = G.players.filter(online);
  const done = { answer: G.answered, discuss: G.chosen, decide: G.chosen, vote: G.voted }[G.phase] || [];
  const doing = G.mode === 'artist' ? 'Drawing' : 'Clues';
  const titles = { clues: 'Round ' + G.round + ' · ' + doing, answer: 'Answer', discuss: 'Discuss', decide: 'Round ' + G.round + ' done',
                   vote: G.runoff ? 'Revote' : 'Vote', guess: 'Last chance' };
  const count = ['answer', 'discuss', 'decide', 'vote'].includes(G.phase) ? `${done.filter(id => live.includes(id)).length}/${live.length} ready` : '';
  let out = phaseHead(titles[G.phase] || '', count) + strip(G.players, done, G.phase === 'clues' ? G.turn : null) + watching(G) + secret(G);

  let body = '';
  if (G.phase === 'clues') {
    const mine = G.turn === S.me;
    body = mine ? yourTurn(G) : wait(`Waiting for <b>${esc(N(G.turn))}</b> to ${G.mode === 'artist' ? 'draw' : 'give a clue'}`);
    if (host && !mine) body += `<button class="btn ghost" onclick="act('skip')">Skip ${esc(N(G.turn))}</button>`;
    if (!mine) body += clues(G);
    else if (G.mode !== 'artist') body += clues(G);
  } else if (G.phase === 'answer') {
    body = !G.mine || G.answered.includes(S.me)
      ? wait('Waiting for everyone to answer')
      : `<div class="card"><h2>Your answer</h2><p class="muted small" style="margin:0 0 8px">Answer your question. Everyone sees the answers once all are in.</p>
         ${sendBox('ans', 'answer', 'Type your answer', 80)}</div>`;
    if (host) body += `<button class="btn ghost" onclick="act('skip')">Skip players who haven't answered</button>`;
  } else if (G.phase === 'discuss') {
    body = answers(G) + (!G.mine || G.chosen.includes(S.me)
      ? wait('Waiting for everyone to be ready')
      : `<p class="muted small center">Talk it over on your call, then vote when you're ready.</p>
         <button class="btn red" onclick="act('choose', { choice: 'vote' })">I'm ready to vote</button>`);
  } else if (G.phase === 'decide') {
    body = (!G.mine || G.chosen.includes(S.me)
      ? wait('Waiting for the others to choose')
      : `<div class="card center"><h2>Everyone has ${G.mode === 'artist' ? 'drawn' : 'given a clue'}</h2><p class="muted small" style="margin:0">Vote now, or go round again? Majority wins, a tie means another round.</p></div>
         <div class="row"><button class="btn ghost" onclick="act('choose', { choice: 'next' })">${ICON.again}Another round</button>
         <button class="btn red" onclick="act('choose', { choice: 'vote' })">${ICON.ballot}Vote now</button></div>`) + clues(G);
  } else if (G.phase === 'vote') {
    body = (!G.mine || G.voted.includes(S.me)
      ? wait('Waiting for the votes')
      : `<div class="card"><h2>${G.runoff ? 'Tie! Vote again' : `Who is the ${G.noun}?`}</h2><p class="muted small" style="margin:0 0 10px">${G.runoff
          ? 'Only the tied options are left. Another tie counts as a miss.' : "Tap a player to vote. You can't change it."}</p>
         <div class="vote">${G.targets.map(t => {
           const special = t === 'nobody' || t === 'everyone';
           return `<button class="${special ? 'special' : ''}" data-t="${esc(t)}" onclick="act('vote', { target: this.dataset.t })">${special ? ICON[t] : av(N(t), 'sm')}<span>${esc(label(t))}</span></button>`;
         }).join('')}</div></div>`);
    if (host) body += `<button class="btn ghost" onclick="act('skip')">Count the votes now</button>`;
    body += G.mode === 'question' ? answers(G) : clues(G);
  } else if (G.phase === 'guess') {
    const pickFromGrid = G.mode === 'chameleon';
    body = (G.caught === S.me
      ? `<div class="card"><h2>You were caught ${face('#ffa94d', 'grimace', 'inline')}</h2><p class="muted small" style="margin:0 0 8px">Guess the word to steal the win.</p>
         ${pickFromGrid ? wordGrid(G, null, true) : `<div class="send"><input type="text" id="guess" placeholder="The word is…" maxlength="40" autocomplete="off" onkeydown="event.key==='Enter'&&sendText('guess','guess')">
         <button class="btn" onclick="sendText('guess','guess')">Guess</button></div>`}</div>`
      : `<div class="card center"><h2>${esc(N(G.caught))} was the ${G.noun}!</h2></div>` + wait('Waiting for their last guess at the word') +
        (host ? `<button class="btn ghost" onclick="act('skip')">Skip the guess</button>` : '')) + clues(G);
  }
  return out + body;
}

function imposterResult(G) {
  const r = G.result;
  const crewWin = r.kind === 'normal' && r.correct && !r.stolen;
  const win = r.kind === 'normal' ? crewWin : r.correct;
  const h = r.kind === 'none' ? `No ${G.noun}!` : r.kind === 'all' ? `Everyone was the ${G.noun}!` : crewWin ? 'Crew wins!' : `${cap(G.noun)} wins!`;
  const art = r.kind === 'none' ? `<div class="e crowd">${G.players.map(id => face(col(N(id)), 'look')).join('')}</div>`
    : r.kind === 'all' ? `<div class="e crowd">${G.players.map(id => face(col(N(id)), 'disguise')).join('')}</div>`
    : `<div class="e">${crewWin ? face(col(N(r.imposters[0])), 'grimace') : face(col(N(r.imposters[0])), 'devil')}</div>`;
  // special rounds: everyone wins or loses together, so say what happened instead
  const missed = r.accused === 'nobody' ? 'but you voted Nobody' : r.accused === 'everyone' ? 'but you voted Everyone'
    : r.accused ? `and you accused ${esc(N(r.accused))}` : 'and the vote tied';
  const line = r.kind === 'none' ? (r.correct ? 'You all saw through it.' : `Nobody was lying, ${missed}.`)
    : r.kind === 'all' ? (r.correct ? 'You all caught it.' : `Everyone was bluffing, ${missed}.`)
    : G.mine ? (r.winners.includes(S.me) ? 'You won this one.' : 'Better luck next time.') : '';
  const you = line ? `<div class="muted">${line}</div>` : '';
  const right = r.kind === 'none' ? 'nobody' : r.kind === 'all' ? 'everyone' : r.imposters[0];
  const tally = r.tally || {};
  const rows = [...new Set([...G.players, ...Object.keys(tally)])].map(t => ({ t, v: tally[t] || 0 }))
    .filter(x => x.v || !['nobody', 'everyone'].includes(x.t)).sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...rows.map(x => x.v));
  return `<div class="banner ${win ? 'win' : 'lose'}">${win ? CONFETTI : ''}${art}<div class="h">${h}</div>${you}</div>
    <div class="card"><div class="facts">
      <div><span>${cap(G.noun)}</span><span>${r.kind === 'none' ? 'Nobody' : r.kind === 'all' ? 'Everyone' : esc(N(r.imposters[0]))}</span></div>
      ${G.mode === 'question' ? `<div><span>Crew's question</span><span>${esc(r.crewQ)}</span></div>` : `<div><span>The word</span><span>${esc(r.word)}</span></div>`}
      <div><span>Most votes</span><span>${r.fled ? `The ${G.noun} left the game` : r.accused ? esc(label(r.accused)) : 'No one (tie)'}</span></div>
      ${r.guess ? `<div><span>${cap(G.noun)}'s guess</span><span>${esc(r.guess)}</span></div>` : ''}
    </div></div>
    <div class="card"><div class="label">Votes</div>${rows.map(x =>
      `<div class="bar ${x.t === right ? 'right' : ''}"><span class="nm">${esc(label(x.t))}</span><span class="tr"><span class="fl ${x.v ? '' : 'zero'}" style="width:${x.v / max * 100}%"></span></span><b>${x.v}</b></div>`).join('')}</div>
    ${G.mode === 'question' ? answers(G) : clues(G)}`;
}

// each game's blob
PARTS.swivel = EYES + `<circle cx="31" cy="44" r="4.5" fill="#20154a"/><circle cx="69" cy="50" r="4.5" fill="#20154a"/><path d="M40 68q10 6 20 0" fill="none" ${K}/>`;
PARTS.beret = `<path d="M22 22q28-26 58-4q-6 10-58 4z" fill="#ff5146" ${K}/><path d="M50 4v-6" ${K}/>` + EYES + PUPILS(48, 2) + `<path d="M42 68q8 6 16 0" fill="none" ${K}/>`;
MARK.imposter = () => face('#ff8fc8', 'hat');
MARK.oddquestion = () => face('#8fd3ff', 'puzzled');
MARK.chameleon = () => face('#7ee0b0', 'swivel');
MARK.fakeartist = () => face('#b9a2ff', 'beret');
GAMEVIEWS.imposter = GAMEVIEWS.oddquestion = GAMEVIEWS.chameleon = GAMEVIEWS.fakeartist = { play: imposterPlay, result: imposterResult };
