import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Room } from './game.js';
import { AVATARS, REACTIONS } from './public/js/palette.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
};
const MAX_ROOMS = 500;
const LOBBY_GRACE_MS = 30_000;       // lobide kopan oyuncu bu sürede dönmezse çıkar
const EMPTY_ROOM_MS = 10 * 60_000;   // kimse kalmayan oda bu sürede silinir
const MAIN_ROOM = 'MASA';             // düz linkle gelen herkesin buluştuğu ortak masa
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ';

const rooms = new Map();             // kod -> { room, sockets: Map<playerId, ws>, emptySince }

const http = createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400).end(); return; }
  if (path === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
  if (!file.startsWith(PUBLIC + sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': extname(file) === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı'); }
});

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096 });
const send = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };

function createRoom(wanted) {
  if (rooms.size >= MAX_ROOMS && !wanted) return null;
  let code = wanted;
  while (!code || (!wanted && (code === MAIN_ROOM || rooms.has(code)))) {
    code = Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
  }
  const entry = { sockets: new Map(), emptySince: Date.now() };
  entry.room = new Room(code, {
    broadcast: (msg) => {
      const raw = JSON.stringify(msg);
      for (const ws of entry.sockets.values()) if (ws.readyState === 1) ws.send(raw);
    },
  });
  rooms.set(code, entry);
  return entry;
}

const cleanName = (v) => [...String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 14).join('').trim();

function joinRoom(ws, m) {
  if (ws.seat) leave(ws, true);
  const name = cleanName(m.name);
  if (!name) return send(ws, { t: 'error', code: 'bad', msg: 'Önce bir nick yazmalısın 🎅' });
  const avatar = AVATARS.includes(m.avatar) ? m.avatar : AVATARS[0];
  const code = String(m.room ?? '').toUpperCase().slice(0, 4);
  const entry = rooms.get(code) ?? (code === MAIN_ROOM ? createRoom(MAIN_ROOM) : code ? null : createRoom());
  if (!entry) {
    return send(ws, code
      ? { t: 'error', code: 'no_room', msg: `${code} odası bulunamadı. Kodu kontrol et ya da yeni oda kur.` }
      : { t: 'error', code: 'full', msg: 'Sunucuda yer kalmadı, birazdan tekrar dene.' });
  }
  const { room, sockets } = entry;
  let player = m.token && room.players.find((p) => p.token === m.token);
  if (player) {
    const old = sockets.get(player.id);
    if (old && old !== ws) { old.seat = null; old.close(4000, 'replaced'); }
    player.avatar = avatar;
  } else {
    player = room.addPlayer({ name, avatar });
    if (!player) return send(ws, { t: 'error', code: 'full', msg: 'Bu oda dolu (en fazla 12 kişi).' });
  }
  clearTimeout(graceTimers.get(player.id));
  sockets.set(player.id, ws);
  ws.seat = { entry, id: player.id };
  room.setConnected(player.id, true);
  room.fixHost();
  entry.emptySince = 0;
  send(ws, { t: 'welcome', you: player.id, token: player.token, room: room.code });
  room.sync();
}

const graceTimers = new Map();
function leave(ws, forGood) {
  const seat = ws.seat;
  if (!seat) return;
  ws.seat = null;
  const { entry, id } = seat;
  const { room, sockets } = entry;
  if (sockets.get(id) === ws) sockets.delete(id);
  if (forGood) room.removePlayer(id);
  else {
    room.setConnected(id, false);
    graceTimers.set(id, setTimeout(() => {
      graceTimers.delete(id);
      if (room.player(id)?.connected) return;
      room.fixHost();
      if (room.phase === 'lobby') room.removePlayer(id);
      room.sync();
    }, LOBBY_GRACE_MS));
  }
  if (!sockets.size) entry.emptySince = Date.now();
  room.sync();
}

const handlers = {
  ready: (r, id, m) => { r.setReady(id, m.ready); return true; },
  reroll: (r, id) => { r.reroll(id); return true; },
  color: (r, id, m) => { r.setColor(id, m.color); return true; },
  start: (r, id) => { if (id === r.hostId) r.start(); return true; },
  speed: (r, id, m) => { if (id === r.hostId) r.setSpeed(m.speed); return true; },
  pause: (r, id, m) => { if (id === r.hostId) r.setPaused(Boolean(m.paused)); return true; },
  again: (r) => { if (r.phase === 'finished') r.again(); return true; },
  react: (r, id, m) => { if (REACTIONS.includes(m.emoji)) r.broadcast({ t: 'react', from: id, emoji: m.emoji }); },
  snowball: (r, id, m) => { if (m.to !== id && r.player(m.to)) r.broadcast({ t: 'snowball', from: id, to: m.to }); },
};

wss.on('connection', (ws) => {
  ws.alive = true;
  ws.budget = 30;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => leave(ws, false));
  ws.on('message', (raw) => {
    if (ws.budget-- <= 0) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') { ws.alive = true; return send(ws, { t: 'pong' }); }
    if (m.t === 'join') return joinRoom(ws, m);
    if (!ws.seat) return;
    if (m.t === 'leave') return leave(ws, true);
    const { entry, id } = ws.seat;
    const { room, sockets } = entry;
    if (m.t === 'kick') {
      if (id !== room.hostId || m.id === id || !room.player(m.id)) return;
      const target = sockets.get(m.id);
      if (target) { target.seat = null; sockets.delete(m.id); send(target, { t: 'kicked' }); }
      room.removePlayer(m.id);
      return room.sync();
    }
    if (Object.hasOwn(handlers, m.t) && handlers[m.t](room, id, m)) room.sync();
  });
});

setInterval(() => { for (const ws of wss.clients) ws.budget = Math.min(30, ws.budget + 10); }, 1000).unref();
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
  for (const [code, { room, emptySince }] of rooms) {
    if (emptySince && Date.now() - emptySince > EMPTY_ROOM_MS) { room.stopTimer(); rooms.delete(code); }
  }
}, 25_000).unref();

http.listen(PORT, '0.0.0.0', () => console.log(`Tombala hazır: http://localhost:${PORT}`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
