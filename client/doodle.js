// Screens for Doodle. Your drawing stays on your phone until you send it (or the timer runs out).

let dd = { key: null, strokes: [], guesses: {}, autoSend: null };
function ddRound(G) {
  const key = S.index + ':' + G.round;
  if (dd.key !== key) { clearTimeout(dd.autoSend); dd = { key, strokes: [], guesses: {}, autoSend: null }; }
  return dd;
}
const ddSend = () => { clearTimeout(dd.autoSend); act('drawing', { strokes: dd.strokes.map(s => s.p) }); };
const ddClear = () => { dd.strokes = []; render(); };
const ddPick = (artist, prompt) => { dd.guesses[artist] = prompt; render(); };
const art = strokes => strokes.map(p => ({ c: '#20154a', p }));

function doodlePlay(G) {
  const d = ddRound(G);
  const oneLine = G.mode === 'One line', blind = G.mode === 'Blind';
  let out = phaseHead(roundOf(G), G.phase === 'draw' ? timer(G.left) : '') + strip(G.players, G.phase === 'draw' ? G.drew : G.phase === 'guess' ? G.guessed : []) + watching(G);

  if (G.phase === 'draw') {
    if (!G.mine) out += wait('Everyone is drawing');
    else if (G.sent) out += `<div class="card center"><h2>Sent!</h2></div>` + wait('Waiting for the others to finish');
    else {
      // send by itself just before time runs out
      if (!d.autoSend) d.autoSend = setTimeout(ddSend, Math.max(0, S.at + G.left - Date.now() - 400));
      DRAW.mine = { strokes: d.strokes, can: !(oneLine && d.strokes.length), hidden: blind, onEnd: st => { d.strokes.push(st); render(); } };
      const note = blind ? `<div class="over">Drawing blind! ${d.strokes.length ? plural(d.strokes.length, 'stroke') + ' so far.' : 'You\'ll see it at the end.'}</div>`
        : oneLine && d.strokes.length ? '<div class="over" style="align-items:end">One line only, that\'s it!</div>' : '';
      out += `<div class="card"><div class="sub">Draw</div><div class="big-q">${esc(G.myPrompt)}</div>
        ${drawBox('mine', { ...DRAW.mine, cls: blind ? 'blind' : '', over: note })}
        <div class="row">${oneLine || blind ? '' : `<button class="btn ghost" onclick="ddClear()" ${d.strokes.length ? '' : 'disabled'}>Clear</button>`}
        <button class="btn" onclick="ddSend()" ${d.strokes.length ? '' : 'disabled'}>Send drawing</button></div></div>`;
    }
  } else if (G.phase === 'guess') {
    const others = G.players.filter(p => p !== S.me && G.art[p]);
    if (!G.mine || G.myGuesses) out += wait('Waiting for everyone to guess');
    else {
      out += `<p class="muted small center">What did everyone draw? Pick a prompt for each drawing.</p>` + others.map(p => {
        DRAW['d' + p] = { strokes: art(G.art[p]) };
        return `<div class="card"><div class="label">${esc(N(p))}'s drawing</div>${drawBox('d' + p, DRAW['d' + p])}
          <div class="chips">${G.options.filter(o => o !== G.myPrompt).map(o => `<button class="chip ${d.guesses[p] === o ? 'on' : ''}" data-p="${esc(p)}" data-o="${esc(o)}"
            onclick="ddPick(this.dataset.p, this.dataset.o)">${esc(o)}</button>`).join('')}</div></div>`;
      }).join('');
      const all = others.every(p => d.guesses[p]);
      out += `<button class="btn" onclick="act('guesses', { guesses: dd.guesses })" ${all ? '' : 'disabled'}>${all ? 'Send guesses' : 'Pick one for every drawing'}</button>`;
    }
    out += hostBtn("Skip players who haven't guessed", 'skip');
  } else if (G.phase === 'reveal') {
    out += G.players.filter(p => G.art[p]).map(p => {
      DRAW['r' + p] = { strokes: art(G.art[p]) };
      const right = Object.keys(G.guesses).filter(q => G.guesses[q][p] === G.prompts[p]);
      return `<div class="card"><div class="label"><span>${nameOf(p)}: <b>${esc(G.prompts[p])}</b></span><span>${right.length} got it</span></div>${drawBox('r' + p, DRAW['r' + p])}
        ${right.length ? `<span class="who">${right.map(q => av(N(q), 'sm')).join('')}</span>` : ''}</div>`;
    }).join('');
    out += isHost() ? `<button class="btn" onclick="act('next')">${G.round < G.rounds ? 'Next round' : 'See who won'}</button>` : waitHost();
  }
  return out + scoreList(G.scores, G.players, 'Scores', G.phase === 'reveal' ? G.gained : null);
}

const doodleResult = G => winnerBanner(G) + scoreList(G.scores, G.players, 'Final scores');

PARTS.crayon = EYES + PUPILS(46, -2) + `<path d="M40 70q10 6 20 0" fill="none" ${K}/><path d="M70 74l22-30 8 6-22 30-10 4z" fill="#ff5146" ${K} stroke-width="4"/>`;
MARK.doodle = () => face('#c7f26b', 'crayon');
GAMEVIEWS.doodle = { play: doodlePlay, result: doodleResult };
