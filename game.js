// Web Crypto: aynı kod Node'da da Cloudflare Workers'ta da çalışır.
export function randomInt(max) {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % max;
}

export const COLOR_COUNT = 12;
export const MAX_PLAYERS = 12;
// anim: taşın torbadan çıkışı · place: yerleştirme süresi · turn: sırası gelenin çekme süresi · late: kaçan taşı geri alma süresi
export const SPEEDS = {
  slow: { anim: 2800, place: 20000, turn: 12000, late: 60000 },
  normal: { anim: 2400, place: 12000, turn: 8000, late: 40000 },
  fast: { anim: 1800, place: 7000, turn: 5000, late: 25000 },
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
    this.turn = null;
    this.lastBy = null;
    this.held = null;
    this.pausedAt = 0;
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
    this.pending = fn;
    this.timer = this.setTimer(() => { this.timer = null; this.timerAt = 0; fn(); }, ms);
  }

  get active() { return this.players.filter((p) => !p.spectator); }
  player(id) { return this.players.find((p) => p.id === id); }

  get left() { return this.held ? this.held.left : Math.max(0, this.timerAt - this.now()); }

  /** Sıradaki iş: kim çekiyor ya da hangi taş kaç kişiyi bekliyor. */
  turnView() {
    if (!this.turn) return null;
    const { step, by, n, holders, waiting, total } = this.turn;
    return { step, by, n, holders, waiting: waiting.length, total, leftMs: this.left };
  }

  state() {
    return {
      code: this.code, phase: this.phase, hostId: this.hostId, speed: this.speed, paused: this.paused,
      round: this.round, drawn: this.drawn, prizes: this.prizes,
      countdownMs: this.phase === 'countdown' ? this.left : 0,
      turn: this.phase === 'playing' ? this.turnView() : null,
      players: this.players.map(({ token, missed, ...p }) => ({
        ...p,
        missed: this.sweep(p.id).map((m) => ({ n: m.n, total: m.total, leftMs: m.until == null ? m.total : Math.max(0, m.until - this.clock) })),
        lost: this.player(p.id).lost,
      })),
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
      color: free[0], card: makeCard(), marks: [], missed: [], lost: [], ready: false, connected: true,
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
    else { this.dropFromTurn(id); this.maybeStart(); }
  }

  setConnected(id, connected) {
    const p = this.player(id);
    if (!p) return;
    if (p.connected !== connected) {
      // Kopan oyuncunun kaçan taşları bekler, dönünce süresi baştan başlar.
      for (const m of this.sweep(id)) m.until = connected ? this.clock + m.total : null;
    }
    p.connected = connected;
    if (!connected && this.phase === 'lobby') p.ready = false;
    if (!connected) this.dropFromTurn(id);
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
    for (const p of this.players) { p.spectator = !p.connected; p.ready = p.connected; Object.assign(p, { marks: [], missed: [], lost: [] }); }
    this.phase = 'countdown';
    this.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
    this.schedule(COUNTDOWN_MS, () => { this.phase = 'playing'; this.nextTurn(); });
  }

  get over() { return this.prizes.tombala.length > 0; }

  get clock() { return this.paused ? this.pausedAt : this.now(); }

  /** Süresi dolan kaçan taşları kayba yazar, kalanları döndürür. */
  sweep(id) {
    const p = this.player(id);
    const gone = p.missed.filter((m) => m.until != null && m.until <= this.clock);
    if (gone.length) {
      p.missed = p.missed.filter((m) => !gone.includes(m));
      p.lost.push(...gone.map((m) => m.n));
    }
    return p.missed;
  }

  /** Sırası geçen taşı koymayanlar onu bir süre daha geri alabilir. */
  collectMissed() {
    if (this.turn?.step !== 'place') return;
    const { n } = this.turn;
    const total = SPEEDS[this.speed].late;
    for (const p of this.active) {
      if (!p.card.some((r) => r.includes(n)) || p.marks.includes(n)) continue;
      p.missed.push({ n, total, until: p.connected ? this.now() + total : null });
    }
  }

  /** Torba sıradaki oyuncuya geçer; süresi dolarsa taş kendiliğinden çekilir. */
  nextTurn() {
    if (this.phase !== 'playing' || this.over) return;
    this.collectMissed();
    if (!this.bag.length) {
      // Torba bitti ama kimse tombala demedi: kaçan her taş için son bir şans.
      for (const p of this.active) {
        p.lost = [];
        p.missed = p.card.flat().filter((n) => n && !p.marks.includes(n)).map((n) => ({ n, total: 20000, until: this.now() + 20000 }));
      }
      this.turn = { step: 'end', by: null, n: null, holders: 0, waiting: [], total: 20000 };
      this.schedule(20000, () => this.finish());
      return this.sync();
    }
    const order = this.active.filter((p) => p.connected);
    const pool = order.length ? order : this.active;
    const i = pool.findIndex((p) => p.id === this.lastBy);
    let by = pool[(i + 1) % pool.length];
    if (i < 0 && this.lastSeat != null) by = pool.find((p) => this.players.indexOf(p) >= this.lastSeat) ?? pool[0];
    this.lastBy = by.id;
    this.lastSeat = this.players.indexOf(by);
    const { turn } = SPEEDS[this.speed];
    this.turn = { step: 'draw', by: by.id, n: null, holders: 0, waiting: [], total: turn };
    this.schedule(turn, () => this.draw());
    this.sync();
  }

  pull(id) {
    if (this.phase === 'playing' && !this.paused && this.turn?.step === 'draw' && this.turn.by === id) this.draw();
  }

  draw() {
    if (this.phase !== 'playing' || this.paused || !this.bag.length) return;
    const n = this.bag.pop();
    const index = this.drawn.push(n) - 1;
    const { anim, place } = SPEEDS[this.speed];
    const holders = this.active.filter((p) => p.card.some((r) => r.includes(n)));
    const waiting = holders.filter((p) => p.connected).map((p) => p.id);
    const total = anim + (waiting.length ? place : 1800);
    this.turn = { step: 'place', by: this.turn?.by ?? null, n, holders: holders.length, waiting, total };
    this.schedule(total, () => this.nextTurn());
    this.broadcast({ t: 'draw', n, index, animMs: anim, turn: this.turnView() });
  }

  /** Oyuncu taşı kendi kağıdına koyar. Kaçırdığı taşı da süresi dolmadan geri alabilir. */
  place(id, n) {
    const p = this.player(id);
    if (this.phase !== 'playing' || this.over || !p || p.spectator || p.marks.includes(n)) return;
    if (!this.drawn.includes(n) || !p.card.some((r) => r.includes(n))) {
      return this.broadcast({ t: 'oops', id, why: 'place' });
    }
    this.sweep(id);
    if (p.lost.includes(n)) return this.broadcast({ t: 'oops', id, why: 'late' });
    p.marks.push(n);
    p.missed = p.missed.filter((m) => m.n !== n);
    const t = this.turn;
    const live = t?.step === 'place' && t.n === n;
    const first = live && t.holders > 1 && t.waiting.length === t.holders;
    if (live) t.waiting = t.waiting.filter((x) => x !== id);
    if (live && !t.waiting.length) this.hurry(1300);
    this.broadcast({ t: 'mark', id, n, first, turn: this.turnView() });
  }

  /** Bekleyen kalmadıysa sıradaki adımı öne alır. */
  hurry(ms) {
    if (this.paused) { this.held.left = Math.min(this.held.left, ms); return; }
    this.schedule(Math.min(this.left, ms), this.pending);
  }

  dropFromTurn(id) {
    const t = this.turn;
    if (this.phase !== 'playing' || this.over || !t) return;
    if (t.step === 'draw' && t.by === id) this.hurry(800);
    if (t.step === 'place' && t.waiting.includes(id)) {
      t.waiting = t.waiting.filter((x) => x !== id);
      if (!t.waiting.length) this.hurry(1300);
    }
  }

  /** "Çinko!" / "Tombala!": ödülü ilk bağıran alır, boşa bağıran herkese görünür. */
  claim(id) {
    const p = this.player(id);
    if (this.phase !== 'playing' || this.over || !p || p.spectator) return;
    const rows = completedRows(p.card, new Set(p.marks));
    const wins = [['cinko1', 1], ['cinko2', 2], ['tombala', 3]]
      .filter(([kind, need]) => !this.prizes[kind].length && rows >= need).map(([kind]) => ({ id, kind }));
    if (!wins.length) return this.broadcast({ t: 'oops', id, why: 'claim' });
    for (const { kind } of wins) {
      this.prizes[kind].push({ id, at: this.drawn.length - 1 });
      p.score += POINTS[kind];
    }
    if (this.over) {
      this.setPaused(false);
      this.turn = null;
      this.schedule(3800, () => this.finish());
    } else if (this.paused) this.held.left = Math.max(this.held.left, 3500);
    else this.schedule(Math.max(this.left, 3500), this.pending);
    this.broadcast({ t: 'win', wins, prizes: this.prizes, score: p.score, turn: this.turnView() });
  }

  finish() {
    this.stopTimer();
    this.turn = null;
    this.phase = 'finished';
    this.sync();
  }

  setPaused(paused) {
    if (this.phase !== 'playing' || paused === this.paused) return;
    if (paused) this.pausedAt = this.now();
    else for (const p of this.players) for (const m of p.missed) if (m.until != null) m.until += this.now() - this.pausedAt;
    this.paused = paused;
    if (paused) { const held = { left: this.left, fn: this.pending }; this.stopTimer(); this.held = held; }
    else { const { left, fn } = this.held; this.held = null; this.schedule(Math.max(left, 1000), fn); }
  }

  setSpeed(speed) { if (Object.hasOwn(SPEEDS, speed)) this.speed = speed; }

  again() {
    this.resetRound();
    this.round++;
    this.players = this.players.filter((p) => p.connected);
    for (const p of this.players) Object.assign(p, { card: makeCard(), marks: [], missed: [], lost: [], ready: false, spectator: false });
    this.fixHost();
  }
}
