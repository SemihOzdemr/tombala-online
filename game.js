// Web Crypto: aynı kod Node'da da Cloudflare Workers'ta da çalışır.
export function randomInt(max) {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % max;
}

export const COLOR_COUNT = 12;
export const MAX_PLAYERS = 12;
export const SPEEDS = {
  slow: { interval: 8000, anim: 4500 },
  normal: { interval: 5500, anim: 3300 },
  fast: { interval: 3800, anim: 2300 },
};
const POINTS = { cinko1: 1, cinko2: 2, tombala: 5 };
const COUNTDOWN_MS = 5000;

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const columnNumbers = (c) => {
  const from = c === 0 ? 1 : c * 10;
  const to = c === 8 ? 90 : c * 10 + 9;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
};

/** 3×9 kağıt: her satırda 5 sayı, hiçbir sütun boş kalmaz, sütunlar yukarıdan aşağı artar. */
export function makeCard() {
  for (;;) {
    const rows = [0, 1, 2].map(() => new Set(shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5)));
    const counts = Array.from({ length: 9 }, (_, c) => rows.filter((r) => r.has(c)).length);
    if (counts.some((n) => n === 0)) continue;
    const card = [0, 1, 2].map(() => Array(9).fill(0));
    counts.forEach((n, c) => {
      const nums = shuffle(columnNumbers(c)).slice(0, n).sort((a, b) => a - b);
      rows.forEach((r, i) => { if (r.has(c)) card[i][c] = nums.shift(); });
    });
    return card;
  }
}

export const completedRows = (card, drawn) =>
  card.filter((row) => row.every((n) => n === 0 || drawn.has(n))).length;

/** Bir tombala odası. Yayın ve zamanlayıcı dışarıdan verilir, böylece testte gerçek zaman gerekmez. */
export class Room {
  constructor(code, { broadcast, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t), now = () => Date.now() } = {}) {
    Object.assign(this, { code, broadcast, setTimer, clearTimer, now });
    this.players = [];
    this.hostId = null;
    this.speed = 'normal';
    this.round = 1;
    this.timer = null;
    this.timerAt = 0;
    this.resetRound();
  }

  resetRound() {
    this.stopTimer();
    this.phase = 'lobby';
    this.paused = false;
    this.bag = [];
    this.drawn = [];
    this.prizes = { cinko1: [], cinko2: [], tombala: [] };
  }

  stopTimer() {
    if (this.timer) this.clearTimer(this.timer);
    this.timer = null;
    this.timerAt = 0;
  }

  schedule(ms, fn) {
    this.stopTimer();
    this.timerAt = this.now() + ms;
    this.timer = this.setTimer(() => { this.timer = null; this.timerAt = 0; fn(); }, ms);
  }

  get active() { return this.players.filter((p) => !p.spectator); }
  player(id) { return this.players.find((p) => p.id === id); }

  state() {
    const left = Math.max(0, this.timerAt - this.now());
    return {
      code: this.code, phase: this.phase, hostId: this.hostId, speed: this.speed, paused: this.paused,
      round: this.round, drawn: this.drawn, prizes: this.prizes,
      countdownMs: this.phase === 'countdown' ? left : 0,
      nextInMs: this.phase === 'playing' ? left : 0,
      players: this.players.map(({ token, ...p }) => p),
    };
  }

  sync() { this.broadcast({ t: 'state', state: this.state() }); }

  addPlayer({ name, avatar }) {
    if (this.players.length >= MAX_PLAYERS) return null;
    const used = new Set(this.players.map((p) => p.color));
    const free = Array.from({ length: COLOR_COUNT }, (_, i) => i).filter((i) => !used.has(i));
    const taken = new Set(this.players.map((p) => p.name));
    let unique = name;
    for (let i = 2; taken.has(unique); i++) unique = `${name} ${i}`;
    const p = {
      id: crypto.randomUUID().slice(0, 8), token: crypto.randomUUID(), name: unique, avatar,
      color: free[0], card: makeCard(), ready: false, connected: true,
      spectator: this.phase !== 'lobby', score: 0,
    };
    this.players.push(p);
    this.hostId ??= p.id;
    return p;
  }

  removePlayer(id) {
    const i = this.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.players.splice(i, 1);
    this.fixHost();
    if (this.phase !== 'lobby' && this.active.length === 0) this.again();
    else this.maybeStart();
  }

  setConnected(id, connected) {
    const p = this.player(id);
    if (!p) return;
    p.connected = connected;
    if (!connected && this.phase === 'lobby') p.ready = false;
    this.maybeStart();
  }

  fixHost() {
    const host = this.player(this.hostId);
    if (host?.connected) return;
    const next = this.players.find((p) => p.connected) ?? host ?? this.players[0];
    this.hostId = next?.id ?? null;
  }

  setReady(id, ready) {
    const p = this.player(id);
    if (!p || this.phase !== 'lobby') return;
    p.ready = Boolean(ready);
    this.maybeStart();
  }

  reroll(id) {
    const p = this.player(id);
    if (p && this.phase === 'lobby' && !p.ready) p.card = makeCard();
  }

  setColor(id, color) {
    const p = this.player(id);
    if (!p || this.phase !== 'lobby' || !Number.isInteger(color) || color < 0 || color >= COLOR_COUNT) return;
    if (!this.players.some((o) => o.color === color)) p.color = color;
  }

  maybeStart() {
    if (this.phase !== 'lobby') return;
    const here = this.players.filter((p) => p.connected);
    if (here.length >= 2 && here.every((p) => p.ready)) this.start();
  }

  start() {
    if (this.phase !== 'lobby' || !this.players.length) return;
    for (const p of this.players) { p.spectator = !p.connected; p.ready = p.connected; }
    this.phase = 'countdown';
    this.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
    this.schedule(COUNTDOWN_MS, () => {
      this.phase = 'playing';
      this.schedule(700, () => this.draw());
      this.sync();
    });
  }

  draw() {
    if (this.phase !== 'playing' || this.paused || !this.bag.length) return;
    const n = this.bag.pop();
    const index = this.drawn.push(n) - 1;
    const drawn = new Set(this.drawn);
    const hits = [];
    const wins = [];
    for (const p of this.active) {
      p.card.forEach((r, row) => { const col = r.indexOf(n); if (col >= 0) hits.push({ id: p.id, row, col }); });
    }
    // Ödülü yalnızca bu taşla tamamlayanlar alır; aynı taşta birden çok kazanan olabilir.
    [['cinko1', 1], ['cinko2', 2], ['tombala', 3]].forEach(([kind, need]) => {
      if (this.prizes[kind].length) return;
      for (const p of this.active) {
        if (completedRows(p.card, drawn) < need) continue;
        this.prizes[kind].push({ id: p.id, at: index });
        wins.push({ id: p.id, kind });
        p.score += POINTS[kind];
      }
    });
    const { interval, anim } = SPEEDS[this.speed];
    const over = this.prizes.tombala.length > 0;
    // Çinko kutlaması görülsün diye sonraki taş biraz bekler.
    const wait = over ? anim + 1500 : interval + (wins.length ? 2500 : 0);
    this.schedule(wait, over ? () => this.finish() : () => this.draw());
    this.broadcast({ t: 'draw', n, index, hits, wins, animMs: anim, nextInMs: wait });
  }

  finish() {
    this.stopTimer();
    this.phase = 'finished';
    this.sync();
  }

  setPaused(paused) {
    if (this.phase !== 'playing' || this.prizes.tombala.length || paused === this.paused) return;
    this.paused = paused;
    if (paused) this.stopTimer();
    else this.schedule(1200, () => this.draw());
  }

  setSpeed(speed) { if (Object.hasOwn(SPEEDS, speed)) this.speed = speed; }

  again() {
    this.resetRound();
    this.round++;
    this.players = this.players.filter((p) => p.connected);
    for (const p of this.players) Object.assign(p, { card: makeCard(), ready: false, spectator: false });
    this.fixHost();
  }
}
