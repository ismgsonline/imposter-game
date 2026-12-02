const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const loadWords = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'words.json'), 'utf8'));
const loadQuestions = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const clean = (s, n) => String(s || '').trim().slice(0, n);

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
});
const wss = new WebSocketServer({ server });

const rooms = {};
const online = r => r.players.filter(p => p.ws);
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));

function broadcast(r) {
  const host = online(r)[0];
  const q = r.mode === 'question';
  const reveal = !['lobby', 'answer'].includes(r.phase);
  const nameOf = id => r.players.find(x => x.id === id).name;
  for (const p of online(r)) {
    send(p.ws, {
      code: r.code,
      me: p.id,
      host: host && host.id,
      phase: r.phase,
      players: r.players.map(q => ({ id: q.id, name: q.name, online: !!q.ws })),
      categories: r.phase === 'lobby' ? Object.keys(loadWords()) : [],
      packs: r.phase === 'lobby' ? Object.keys(loadQuestions()) : [],
      mode: r.mode,
      category: r.category,
      round: r.round,
      turn: r.order[r.turn],
      clues: r.clues,
      role: r.phase === 'lobby' ? null
        : q ? { question: p.id === r.imposter ? r.q2 : r.q1, imposter: reveal && p.id === r.imposter }
        : p.id === r.imposter ? { imposter: true, hint: r.hint } : { word: r.word },
      questions: q && reveal ? { crew: r.q1, imposter: r.phase === 'result' ? r.q2 : null } : null,
      answered: Object.keys(r.answers),
      answers: q && reveal ? r.order.map(id => ({ name: nameOf(id), text: r.answers[id] || '—' })) : [],
      chosen: Object.keys(r.choices),
      voted: Object.keys(r.votes),
      result: r.phase === 'guess' ? null : r.result,
      caught: r.phase === 'guess' ? r.result.imposter : null,
    });
  }
}

// Moves the game on when everyone online has made their choice / vote.
function check(r) {
  const on = online(r);
  if (!on.length) return;
  if (r.phase === 'answer' && on.every(p => r.answers[p.id])) { r.phase = 'discuss'; r.choices = {}; }
  if (r.phase === 'discuss' && on.every(p => r.choices[p.id])) { r.phase = 'vote'; r.votes = {}; r.choices = {}; }
  if (r.phase === 'decide' && on.every(p => r.choices[p.id])) {
    const votes = on.filter(p => r.choices[p.id] === 'vote').length;
    if (votes > on.length - votes) { r.phase = 'vote'; r.votes = {}; }
    else { r.phase = 'clues'; r.round++; r.turn = 0; }
    r.choices = {};
  }
  if (r.phase === 'vote' && on.every(p => r.votes[p.id])) {
    const count = {};
    Object.values(r.votes).forEach(t => (count[t] = (count[t] || 0) + 1));
    const max = Math.max(...Object.values(count));
    const top = Object.keys(count).filter(id => count[id] === max);
    const name = id => r.players.find(p => p.id === id).name;
    const caught = top.length === 1 && top[0] === r.imposter;
    r.result = {
      imposter: name(r.imposter),
      word: r.word,
      accused: top.length === 1 ? name(top[0]) : null,
      crewWins: caught,
      guess: null,
      tally: r.players.map(p => ({ name: p.name, votes: count[p.id] || 0 })),
    };
    r.phase = caught && r.mode === 'word' ? 'guess' : 'result';
  }
}

function nextTurn(r) {
  if (++r.turn >= r.order.length) { r.phase = 'decide'; r.choices = {}; }
}

function join(ws, m) {
  const code = clean(m.room, 8).toUpperCase(), id = clean(m.id, 40), name = clean(m.name, 16);
  if (!code || !id || !name) return send(ws, { error: 'Enter a name and a room code' });
  const r = (rooms[code] ||= { code, players: [], phase: 'lobby', clues: [], choices: {}, votes: {}, answers: {}, order: [], turn: 0, round: 1 });
  let p = r.players.find(q => q.id === id);
  if (!p) {
    if (r.phase !== 'lobby') return send(ws, { error: 'That game has already started', leave: true });
    r.players.push((p = { id }));
  }
  p.name = name;
  p.ws = ws;
  ws.room = code;
  ws.pid = id;
  broadcast(r);
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'join') return join(ws, m);

    const r = rooms[ws.room];
    const p = r && r.players.find(q => q.id === ws.pid);
    if (!p) return;
    const isHost = online(r)[0] === p;

    if (m.type === 'start' && isHost && r.phase === 'lobby') {
      r.players = online(r);
      if (r.players.length < 3) return send(ws, { error: 'Need at least 3 players' });
      const isQ = m.mode === 'q';
      const data = isQ ? loadQuestions() : loadWords();
      let keys = (Array.isArray(m.categories) ? m.categories : []).filter(k => data[k]);
      if (!keys.length) keys = Object.keys(data);
      r.category = pick(keys);
      if (isQ) [r.q1, r.q2] = pick(data[r.category]);
      else [r.word, r.hint] = pick(Object.entries(data[r.category]));
      r.mode = isQ ? 'question' : 'word';
      r.phase = isQ ? 'answer' : 'clues';
      r.imposter = pick(r.players).id;
      r.order = shuffle(r.players.map(q => q.id));
      Object.assign(r, { turn: 0, round: 1, clues: [], choices: {}, votes: {}, answers: {}, result: null });
    } else if (m.type === 'clue' && r.phase === 'clues' && r.order[r.turn] === p.id) {
      const text = clean(m.text, 80);
      if (!text) return;
      r.clues.push({ name: p.name, text, round: r.round });
      nextTurn(r);
    } else if (m.type === 'skip' && r.phase === 'clues' && isHost) {
      nextTurn(r);
    } else if (m.type === 'answer' && r.phase === 'answer' && !r.answers[p.id]) {
      const text = clean(m.text, 80);
      if (!text) return;
      r.answers[p.id] = text;
    } else if (m.type === 'skip' && r.phase === 'answer' && isHost) {
      online(r).forEach(q => (r.answers[q.id] ||= '—'));
    } else if (m.type === 'choose' && (r.phase === 'decide' || r.phase === 'discuss')) {
      r.choices[p.id] = m.choice === 'vote' ? 'vote' : 'next';
    } else if (m.type === 'vote' && r.phase === 'vote' && m.target !== p.id && r.players.some(q => q.id === m.target)) {
      r.votes[p.id] = m.target;
    } else if (m.type === 'guess' && r.phase === 'guess' && p.id === r.imposter) {
      const guess = clean(m.text, 40);
      if (!guess) return;
      const norm = t => t.toLowerCase().replace(/\s+/g, '');
      Object.assign(r.result, { guess, crewWins: norm(guess) !== norm(r.word) });
      r.phase = 'result';
    } else if (m.type === 'skip' && r.phase === 'guess' && isHost) {
      r.phase = 'result';
    } else if (m.type === 'again' && r.phase === 'result' && isHost) {
      r.players = online(r);
      Object.assign(r, { phase: 'lobby', result: null });
    } else return;

    check(r);
    broadcast(r);
  });

  ws.on('close', () => {
    const r = rooms[ws.room];
    const p = r && r.players.find(q => q.id === ws.pid);
    if (!p || p.ws !== ws) return;
    p.ws = null;
    if (r.phase === 'lobby') r.players = r.players.filter(q => q !== p);
    check(r);
    broadcast(r);
    // forget empty rooms after 30 minutes
    if (!online(r).length) setTimeout(() => !online(r).length && delete rooms[r.code], 30 * 60 * 1000);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Imposter running on http://localhost:${port}`));
