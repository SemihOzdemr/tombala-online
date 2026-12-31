// Odalar ve mesajlar. Node (server.js) ve Cloudflare (worker.js) aynı dosyayı kullanır.
import { Room, randomInt } from './game.js';
import { AVATARS, REACTIONS } from './public/js/palette.js';

const MAX_ROOMS = 500;
const LOBBY_GRACE_MS = 30_000;       // lobide kopan oyuncu bu sürede dönmezse çıkar
const EMPTY_ROOM_MS = 10 * 60_000;   // kimse kalmayan oda bu sürede silinir
const MAIN_ROOM = 'MASA';             // düz linkle gelen herkesin buluştuğu ortak masa
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ';

const rooms = new Map();             // kod -> { room, sockets: Map<playerId, ws>, emptySince }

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
  pull: (r, id) => r.pull(id),
  place: (r, id, m) => r.place(id, m.n),
  claim: (r, id) => r.claim(id),
  again: (r) => { if (r.phase === 'finished') r.again(); return true; },
  react: (r, id, m) => { if (REACTIONS.includes(m.emoji)) r.broadcast({ t: 'react', from: id, emoji: m.emoji }); },
  snowball: (r, id, m) => { if (m.to !== id && r.player(m.to)) r.broadcast({ t: 'snowball', from: id, to: m.to }); },
};

export function connect(ws) {
  ws.budget = 30;
  ws.seenAt = Date.now();
}

export const disconnect = (ws) => leave(ws, false);

export function receive(ws, raw) {
  ws.seenAt = Date.now();
  if (ws.budget-- <= 0) return;
  let m;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ping') return send(ws, { t: 'pong' });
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
}

export function refill(clients) {
  for (const ws of clients) ws.budget = Math.min(30, ws.budget + 10);
}

export function sweepRooms() {
  for (const [code, { room, emptySince }] of rooms) {
    if (emptySince && Date.now() - emptySince > EMPTY_ROOM_MS) { room.stopTimer(); rooms.delete(code); }
  }
}
