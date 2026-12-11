const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const packs = require('./packs');

// Every game lives in its own file in games/. To add a game, add a line here.
const imposter = require('./games/imposter');
const headsup = require('./games/headsup');
const GAMES = {
  imposter: imposter('word'),
  oddquestion: imposter('question'),
  chameleon: imposter('chameleon'),
  fakeartist: imposter('artist'),
  headsup: headsup('headsup'),
  taboo: headsup('taboo'),
  herd: require('./games/herd'),
  fibbage: require('./games/fibbage'),
  topten: require('./games/topten'),
  wavelength: require('./games/wavelength'),
  reflex: require('./games/reflex')('reaction'),
  blindclock: require('./games/reflex')('stop'),
  doodle: require('./games/doodle'),
  reverse: require('./games/reverse'),
  sounds: require('./games/sounds'),
};
const MAX_QUEUE = 9;
// a dropped connection (phone screen locking, bad network) only counts as leaving after this long
const GRACE = 30 * 1000;

const clean = (s, n) => String(s || '').trim().slice(0, n);
const loadAllPacks = () => Promise.all([...new Set(Object.values(GAMES).flatMap(g => g.packs))].map(packs.load));
loadAllPacks();

// the page is index.html plus one script per game in client/
const server = http.createServer((req, res) => {
  const js = /^\/client\/[a-z0-9-]+\.js$/.exec(req.url.split('?')[0]);
  const file = js ? js[0].slice(1) : 'index.html';
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': js ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8' });
    res.end(data);
  });
});
const wss = new WebSocketServer({ server });

// room.phase: 'lobby' (building the queue) -> 'setup' (host picks settings) -> 'game' -> 'between' -> 'setup' -> ... -> 'final'
const rooms = {};
const online = r => r.players.filter(p => p.ws);
const hostOf = r => online(r)[0];
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
// players the games treat as still here: connected, or dropped less than GRACE ago
const present = r => r.players.filter(p => p.ws || Date.now() - p.leftAt < GRACE);
// what a game gets to know about the room
const ctx = r => ({
  online: present(r).map(p => p.id),
  host: hostOf(r) && hostOf(r).id,
  // questions, words and prompts this room has already had, so they don't come back too soon
  seen: r.seen || (r.seen = new Set()),
  // audio clips are stored once here and fetched by id, so they aren't resent with every update
  putClip: data => { const id = Math.random().toString(36).slice(2, 10); r.clips[id] = data; return id; },
});

const gameList = () => Object.entries(GAMES).map(([id, g]) => ({ id, name: g.name, min: g.min, options: g.options(packs) }));

// Party standings. Only games with winners and losers count ("counted").
// A player played a game if they were in it when it started and still in the room when it ended.
function standings(r) {
  const counted = r.history.filter(h => h.counted);
  const last = r.history[r.history.length - 1];
  return r.players
    .filter(p => p.ws || r.history.some(h => h.starters.includes(p.id)))
    .map(p => ({
      id: p.id,
      wins: counted.filter(h => h.finishers.includes(p.id) && h.winners.includes(p.id)).length,
      played: counted.filter(h => h.finishers.includes(p.id)).length,
      // left before the last game ended
      ghost: !p.ws && !(last && last.finishers.includes(p.id)),
    }))
    .sort((a, b) => b.wins - a.wins);
}

function broadcast(r) {
  const c = ctx(r);
  const party = r.phase !== 'lobby';
  for (const p of online(r)) {
    const g = r.game && GAMES[r.game.id];
    send(p.ws, {
      code: r.code,
      me: p.id,
      host: c.host,
      phase: r.phase,
      players: r.players.map(q => ({ id: q.id, name: q.name, online: !!q.ws })),
      games: ['lobby', 'setup'].includes(r.phase) ? gameList() : null,
      queue: r.queue.map(s => ({ ...s, name: GAMES[s.game].name })),
      index: r.index,
      last: r.last, // each game's settings from the last time it was played, to prefill the pop-up
      game: g && ['game', 'between'].includes(r.phase) ? { id: r.game.id, name: g.name, ...g.view(r.game.state, p.id, c) } : null,
      standings: party ? standings(r) : null,
      counted: party ? r.history.filter(h => h.counted).length : 0,
    });
  }
}

// After anything happens: let the game move on, and record it when it ends.
function settle(r) {
  if (r.phase !== 'game') return;
  const g = GAMES[r.game.id], s = r.game.state, c = ctx(r);
  g.check(s, c);
  if (s.done) {
    r.history.push({
      game: r.game.id,
      counted: g.counts,
      starters: s.players,
      finishers: s.players.filter(id => c.online.includes(id)),
      winners: s.done.winners,
    });
    r.phase = 'between';
  }
  schedule(r);
}

// games with a countdown set state.deadline; the room wakes up when it passes
function schedule(r) {
  clearTimeout(r.timer);
  const d = r.phase === 'game' && r.game.state.deadline;
  if (d) r.timer = setTimeout(() => { settle(r); broadcast(r); }, Math.max(0, d - Date.now()) + 30);
}

async function startGame(r, settings, ws) {
  const id = r.queue[r.index].game, g = GAMES[id], ids = ctx(r).online;
  if (ids.length < g.min) return send(ws, { error: `${g.name} needs at least ${g.min} players` });
  r.last[id] = settings;
  r.game = { id, state: await g.start(ids, settings, packs, ctx(r)) };
  r.phase = 'game';
}

// ignore other host clicks while a game is being set up
async function busy(r, fn) {
  r.busy = true;
  try { await fn(); } finally { r.busy = false; }
}

async function handle(ws, m) {
  if (m.type === 'join') return join(ws, m);
  const r = rooms[ws.room];
  const p = r && r.players.find(q => q.id === ws.pid);
  if (!p) return;
  if (m.type === 'leave') return leave(r, p, 0); // tapped "Leave room": gone straight away
  if (m.type === 'clip') return send(ws, { clip: { id: m.id, data: r.clips[m.id] || null } });
  if (r.busy) return;
  const isHost = hostOf(r) === p;

  if (r.phase === 'game' && m.type === 'act') {
    // a game can answer with a message for this player only (like "that's the real answer!")
    const note = GAMES[r.game.id].on(r.game.state, p.id, m, ctx(r));
    if (typeof note === 'string') send(ws, { error: note });
  } else if (!isHost) {
    return;
  } else if (r.phase === 'lobby') {
    if (m.type === 'add' && GAMES[m.game] && r.queue.length < MAX_QUEUE) r.queue.push({ game: m.game });
    else if (m.type === 'remove' && r.queue[m.i]) r.queue.splice(m.i, 1);
    else if (m.type === 'move' && r.queue[m.i] && r.queue[m.i + (m.dir === 'up' ? -1 : 1)]) {
      const j = m.i + (m.dir === 'up' ? -1 : 1);
      [r.queue[m.i], r.queue[j]] = [r.queue[j], r.queue[m.i]];
    }
    else if (m.type === 'start' && r.queue.length) {
      Object.assign(r, { history: [], index: 0, phase: 'setup' });
      await busy(r, loadAllPacks);
    }
  } else if (r.phase === 'setup') {
    const settings = m.settings && typeof m.settings === 'object' && JSON.stringify(m.settings).length < 2000 ? m.settings : {};
    if (m.type === 'go') await busy(r, async () => { await loadAllPacks(); await startGame(r, settings, ws); });
    else if (m.type === 'end') r.phase = 'final';
    // skip this game: on to the next one in the queue, or the results if it was the last
    else if (m.type === 'skipgame' && r.index + 1 < r.queue.length) { r.index++; await busy(r, loadAllPacks); }
    else if (m.type === 'skipgame') r.phase = 'final';
  } else if (r.phase === 'between') {
    if (m.type === 'next' && r.index + 1 < r.queue.length) { r.index++; r.phase = 'setup'; await busy(r, loadAllPacks); }
    else if (m.type === 'next' || m.type === 'end') r.phase = 'final';
  } else if (r.phase === 'final' && m.type === 'lobby') {
    Object.assign(r, { phase: 'lobby', game: null, index: -1, history: [], clips: {}, players: online(r) });
  }
  settle(r);
  broadcast(r);
}

function join(ws, m) {
  const code = clean(m.room, 8).toUpperCase(), id = clean(m.id, 40), name = clean(m.name, 16);
  if (!code || !id || !name) return send(ws, { error: 'Enter a name and a room code' });
  // only "Create a room" makes a new room, so a mistyped code doesn't drop someone in an empty one
  if (!rooms[code] && !m.create) return send(ws, { error: `There's no room ${code}. Check the code with whoever invited you.`, leave: true });
  const r = (rooms[code] ||= { code, players: [], phase: 'lobby', queue: [], index: -1, game: null, history: [], last: {}, clips: {} });
  const same = r.players.find(q => q.id !== id && q.name.toLowerCase() === name.toLowerCase() && (q.ws || r.phase !== 'lobby'));
  if (same) return send(ws, { error: `Someone in this room is already called ${name}. Pick another name.` });
  let p = r.players.find(q => q.id === id);
  if (!p) r.players.push((p = { id }));
  p.name = name;
  p.ws = ws;
  ws.room = code;
  ws.pid = id;
  settle(r);
  broadcast(r);
  // pick up pack edits for the lobby's category lists
  if (r.phase === 'lobby') loadAllPacks().then(() => broadcast(r));
}

function leave(r, p, at) {
  p.ws = null;
  p.leftAt = at;
  // in the lobby people just leave; during a party they stay listed for the results
  if (r.phase === 'lobby') r.players = r.players.filter(q => q !== p);
  settle(r);
  broadcast(r);
  // once the grace time is over, the games may need to move on without them
  if (at) setTimeout(() => { settle(r); broadcast(r); }, GRACE + 100);
  // forget empty rooms after 30 minutes
  if (!online(r).length) setTimeout(() => !online(r).length && delete rooms[r.code], 30 * 60 * 1000);
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    handle(ws, m).catch(e => console.error(e));
  });

  ws.on('close', () => {
    const r = rooms[ws.room];
    const p = r && r.players.find(q => q.id === ws.pid);
    if (p && p.ws === ws) leave(r, p, Date.now());
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Funshi running on http://localhost:${port}`));
