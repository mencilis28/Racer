'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const MAX_PLAYERS = 8;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

// ---------- statik dosyalar ----------
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  let f = path.normalize(path.join(PUB, url === '/' ? 'index.html' : url));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Bulunamadı'); }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size,
      'Cache-Control': ext === '.glb' ? 'public, max-age=86400' : 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
});

// ---------- skorlar (dosyada saklanır) ----------
const SCORE_FILE = path.join(DATA, 'scores.json');
let scores = {};
try { scores = JSON.parse(fs.readFileSync(SCORE_FILE, 'utf8')); } catch (e) {}
let saveTimer = null, lbTimer = null;
function saveScores() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null;
    try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(SCORE_FILE, JSON.stringify(scores)); } catch (e) { console.error('skor yazılamadı', e.message); }
  }, 2000);
}
const MAPS = 2, LAPMIN = [20, 15], RACEMIN = [60, 45];
const lbRows = () => { const all = Object.values(scores).filter(s => s.lap > 0).sort((a, b) => a.lap - b.lap), out = [];
  for (let m = 0; m < MAPS; m++) out.push(...all.filter(s => (s.mp || 0) === m).slice(0, 20));
  return out.map(s => ({ nick: s.nick, lap: s.lap, race: s.race || 0, ci: s.ci || 0, mp: s.mp || 0 })); };
function pushLb() {
  if (lbTimer) return;
  lbTimer = setTimeout(() => { lbTimer = null; const m = JSON.stringify({ t: 'lb', rows: lbRows() });
    for (const c of clients.values()) raw(c, m); }, 1000);
}

// ---------- istemciler ve odalar ----------
const clients = new Map(); // id -> client
const rooms = new Map();   // kod -> oda
let nextId = 1;
const raw = (c, s) => { if (c.ws.readyState === 1) c.ws.send(s); };
const send = (c, m) => raw(c, JSON.stringify(m));
const clean = (s, n) => String(s || '').replace(/[<>&"'`\u0000-\u001f]/g, '').trim().slice(0, n);
function genCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c;
  do { c = Array.from({ length: 5 }, () => A[Math.random() * A.length | 0]).join(''); } while (rooms.has(c));
  return c;
}
const roomInfo = r => ({ code: r.code, host: r.host, state: r.state, mp: r.mp || 0,
  players: [...r.players.values()].map(p => ({ id: p.id, nick: p.nick, ci: p.ci, racing: p.racing })) });
const bcast = (r, m, except) => { const s = JSON.stringify(m); for (const p of r.players.values()) if (p !== except) raw(p, s); };
const roomList = () => [...rooms.values()].filter(r => r.state === 'lobby' && r.players.size < MAX_PLAYERS)
  .map(r => ({ code: r.code, host: r.players.get(r.host).nick, n: r.players.size }));
function pushList() { const m = JSON.stringify({ t: 'rooms', rooms: roomList() });
  for (const c of clients.values()) if (!c.room) raw(c, m); }
function resetRoom(r) { clearTimeout(r.timer); r.state = 'lobby'; for (const p of r.players.values()) p.racing = false; }
function leaveRoom(c) {
  const r = c.room; if (!r) return;
  r.players.delete(c.id); c.room = null; c.racing = false;
  send(c, { t: 'room', room: null });
  if (!r.players.size) { clearTimeout(r.timer); rooms.delete(r.code); }
  else {
    if (r.host === c.id) r.host = r.players.keys().next().value;
    if (r.state === 'racing' && ![...r.players.values()].some(p => p.racing)) resetRoom(r);
    bcast(r, { t: 'left', id: c.id }); bcast(r, { t: 'room', room: roomInfo(r) });
  }
  pushList();
}
function joinRoom(c, r) {
  leaveRoom(c); r.players.set(c.id, c); c.room = r; c.racing = false;
  bcast(r, { t: 'room', room: roomInfo(r) }); pushList();
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', ws => {
  const c = { id: 'p' + nextId++, ws, tok: '', nick: 'Pilot', ci: 0, room: null, racing: false, last: 0, alive: true };
  clients.set(c.id, c);
  ws.on('pong', () => { c.alive = true; });
  send(c, { t: 'welcome', id: c.id }); send(c, { t: 'lb', rows: lbRows() }); send(c, { t: 'rooms', rooms: roomList() });
  ws.on('message', data => {
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    const r = c.room;
    switch (m.t) {
      case 'hello': c.tok = clean(m.tok, 64); c.nick = clean(m.nick, 14) || 'Pilot'; c.ci = [0, 1, 2, 3, 4, 5].includes(m.ci) ? m.ci : 0; break;
      case 'me': c.nick = clean(m.nick, 14) || 'Pilot'; c.ci = [0, 1, 2, 3, 4, 5].includes(m.ci) ? m.ci : 0;
        if (r && !c.racing) bcast(r, { t: 'room', room: roomInfo(r) }); break;
      case 'list': send(c, { t: 'rooms', rooms: roomList() }); break;
      case 'create': { const room = { code: genCode(), host: c.id, state: 'lobby', mp: m.mp === 1 ? 1 : 0, players: new Map(), timer: null };
        rooms.set(room.code, room); joinRoom(c, room); break; }
      case 'join': { const room = rooms.get(clean(m.code, 5).toUpperCase());
        if (!room) return send(c, { t: 'err', msg: 'Böyle bir oda yok.' });
        if (room.state !== 'lobby') return send(c, { t: 'err', msg: 'Bu odada yarış sürüyor, bitince tekrar dene.' });
        if (room.players.size >= MAX_PLAYERS) return send(c, { t: 'err', msg: 'Oda dolu.' });
        joinRoom(c, room); break; }
      case 'map': if (r && r.host === c.id && r.state === 'lobby' && (m.mp === 0 || m.mp === 1)) { r.mp = m.mp; bcast(r, { t: 'room', room: roomInfo(r) }); pushList(); } break;
      case 'leave': leaveRoom(c); break;
      case 'back': if (r && c.racing) { c.racing = false;
        if (r.state === 'racing' && ![...r.players.values()].some(p => p.racing)) resetRoom(r);
        bcast(r, { t: 'room', room: roomInfo(r) }); pushList(); } break;
      case 'start': if (r && r.host === c.id && r.state === 'lobby') {
        r.state = 'racing'; let slot = 0; const players = [];
        for (const p of r.players.values()) { p.racing = true; players.push({ id: p.id, nick: p.nick, ci: p.ci, slot: slot++ }); }
        r.timer = setTimeout(() => { if (rooms.has(r.code)) { resetRoom(r); bcast(r, { t: 'room', room: roomInfo(r) }); pushList(); } }, 10 * 60 * 1000);
        bcast(r, { t: 'start', players, mp: r.mp || 0 }); bcast(r, { t: 'room', room: roomInfo(r) }); pushList(); } break;
      case 's': { if (!r || !c.racing) return; const now = Date.now(); if (now - c.last < 40) return; c.last = now;
        const n = v => (Number.isFinite(+v) ? +v : 0);
        bcast(r, { t: 's', id: c.id, x: n(m.x), z: n(m.z), yaw: n(m.yaw), spd: n(m.spd), prog: n(m.prog), lap: n(m.lap), done: !!m.done, fin: n(m.fin) }, c); break; }
      case 'score': { if (!c.tok) return; const mp = m.mp === 1 ? 1 : 0, key = mp ? c.tok + '#' + mp : c.tok, lap = +m.lap || 0, race = +m.race || 0;
        const cur = scores[key] || { nick: c.nick, lap: 0, race: 0, ci: 0, mp }; let ch = cur.nick !== c.nick;
        if (lap >= LAPMIN[mp] && lap < 900 && (!cur.lap || lap < cur.lap)) { cur.lap = lap; cur.ci = c.ci; ch = true; }
        if (race >= RACEMIN[mp] && race < 3000 && (!cur.race || race < cur.race)) { cur.race = race; ch = true; }
        cur.nick = c.nick; cur.mp = mp;
        if (ch && (Object.keys(scores).length < 5000 || scores[key])) { scores[key] = cur; saveScores(); pushLb(); } break; }
    }
  });
  ws.on('close', () => { leaveRoom(c); clients.delete(c.id); });
  ws.on('error', () => {});
});
// Render'ın proxy'si boştaki bağlantıları keser: düzenli ping at, ölüleri temizle.
setInterval(() => { for (const c of clients.values()) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; try { c.ws.ping(); } catch (e) {} } }, 25000);
server.listen(PORT, () => console.log('Dinleniyor: ' + PORT));
