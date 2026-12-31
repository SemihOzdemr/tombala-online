import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, makeCard, completedRows } from '../game.js';

function makeRoom(extra = {}) {
  const sent = [];
  const timers = [];
  const room = new Room('TEST', {
    broadcast: (m) => sent.push(structuredClone(m)),
    setTimer: (fn) => { timers.push(fn); return fn; },
    ...extra,
    clearTimer: (fn) => { const i = timers.indexOf(fn); if (i >= 0) timers.splice(i, 1); },
  });
  return { room, sent, timers, tick: () => timers.shift()?.() };
}

test('kağıt kuralları', () => {
  for (let k = 0; k < 500; k++) {
    const card = makeCard();
    assert.equal(card.length, 3);
    for (const row of card) { assert.equal(row.length, 9); assert.equal(row.filter(Boolean).length, 5); }
    for (let c = 0; c < 9; c++) {
      const col = card.map((r) => r[c]).filter(Boolean);
      assert.ok(col.length >= 1);
      assert.deepEqual(col, [...col].sort((a, b) => a - b));
      for (const n of col) assert.equal(n === 90 ? 8 : Math.floor(n / 10), c);
    }
    assert.equal(new Set(card.flat().filter(Boolean)).size, 15);
  }
});

/** Sıradaki adımı oynatır: çeken çeker, taşı olan koyar, satırı dolan bağırır. */
function playRound(room, { claim = true } = {}) {
  room.pull(room.turn.by);
  const n = room.drawn.at(-1);
  for (const id of [...room.turn.waiting]) room.place(id, n);
  if (claim) for (const p of room.active) {
    const rows = completedRows(p.card, new Set(p.marks));
    const next = !room.prizes.cinko1.length ? 1 : !room.prizes.cinko2.length ? 2 : 3;
    if (rows >= next) room.claim(p.id);
  }
}

test('çekme, yerleştirme ve bağırma ile tombalaya kadar gider', () => {
  const { room, sent, timers, tick } = makeRoom();
  const ps = ['Ayşe', 'Ali', 'Ece', 'Can'].map((name) => room.addPlayer({ name, avatar: '🎅' }));
  assert.equal(new Set(ps.map((p) => p.color)).size, 4);
  ps.slice(0, 3).forEach((p) => room.setReady(p.id, true));
  assert.equal(room.phase, 'lobby');
  room.setReady(ps[3].id, true);
  assert.equal(room.phase, 'countdown');
  tick();
  const turns = [];
  for (let i = 0; i < 90 && !room.over; i++) { turns.push(room.turn.by); playRound(room); assert.equal(timers.length, 1); tick(); }
  assert.deepEqual(turns.slice(0, 5), [...ps, ps[0]].map((p) => p.id));
  assert.equal(room.phase, 'finished');
  assert.equal(timers.length, 0);
  const { cinko1, cinko2, tombala } = room.prizes;
  assert.ok(cinko1.length === 1 && cinko2.length === 1 && tombala.length === 1);
  assert.equal(completedRows(room.player(tombala[0].id).card, new Set(room.drawn)), 3);
  assert.equal(room.players.reduce((s, p) => s + p.score, 0), 8);
  assert.ok(!JSON.stringify(room.state()).includes(ps[0].token));
  room.again();
  assert.ok(room.phase === 'lobby' && room.players.every((p) => !p.ready && !p.spectator && !p.marks.length));
});

test('taş kendiliğinden yerleşmez, yanlış hamle sayılmaz, bekleme olur', () => {
  const { room, sent, tick } = makeRoom();
  const [a, b] = ['A', 'B'].map((name) => room.addPlayer({ name, avatar: '🎅' }));
  a.card = [[1, 10, 20, 30, 40, 0, 0, 0, 0], [2, 11, 21, 31, 41, 0, 0, 0, 0], [3, 12, 22, 32, 42, 0, 0, 0, 0]];
  b.card = structuredClone(a.card);
  room.start(); room.bag = [40, 30, 20, 10, 1]; tick();
  room.pull(b.id); assert.equal(room.drawn.length, 0, 'sırası gelmeyen çekemez');
  room.pull(a.id); assert.deepEqual(room.drawn, [1]);
  assert.deepEqual([a.marks, b.marks], [[], []]);
  room.place(a.id, 2); assert.equal(sent.at(-1).t, 'oops'); assert.equal(a.marks.length, 0);
  room.place(a.id, 1); assert.ok(sent.at(-1).first); assert.equal(room.turn.waiting.length, 1);
  tick(); assert.equal(room.turn.by, b.id, 'süre dolunca sıra geçer');
  room.place(b.id, 1); assert.deepEqual(b.marks, [1], 'kaçırılan taş sonradan konur');
  room.claim(a.id); assert.equal(sent.at(-1).why, 'claim');
  for (const n of [10, 20, 30, 40]) { room.pull(room.turn.by); room.place(a.id, n); room.place(b.id, n); if (n !== 40) tick(); }
  room.claim(b.id); room.claim(a.id);
  assert.deepEqual(room.prizes.cinko1.map((w) => w.id), [b.id], 'ilk bağıran alır');
});

test('duraklatma, geç katılan ve ayrılan', () => {
  const { room, timers, tick } = makeRoom();
  const a = room.addPlayer({ name: 'A', avatar: '🎅' });
  const b = room.addPlayer({ name: 'A', avatar: '🎅' });
  assert.equal(b.name, 'A 2');
  room.setReady(a.id, true); room.setReady(b.id, true);
  tick(); tick();
  assert.equal(room.drawn.length, 1, 'çekmeyenin yerine süre dolunca çekilir');
  assert.equal(room.addPlayer({ name: 'Geç', avatar: '🎅' }).spectator, true);
  room.setPaused(true);
  assert.equal(timers.length, 0);
  room.setPaused(false); tick();
  assert.equal(room.turn.by, b.id);
  room.setConnected(b.id, false); tick();
  assert.equal(room.drawn.length, 2, 'kopan oyuncu oyunu kilitlemez');
  room.setConnected(a.id, false); room.fixHost();
  assert.notEqual(room.hostId, a.id);
});

test('çıkan sayı aynı elde bir daha çıkmaz', () => {
  for (let k = 0; k < 300; k++) {
    const { room, tick } = makeRoom();
    ['A', 'B', 'C'].forEach((name) => room.addPlayer({ name, avatar: '🎅' }));
    room.start(); tick();
    while (room.turn.step !== 'end') { if (k % 2) room.pull(room.turn.by); tick(); }
    assert.equal(room.drawn.length, 90);
    assert.equal(new Set(room.drawn).size, 90);
  }
});

test('kaçan taş belirli süre geri alınır, sonra gider', () => {
  let t = 0;
  const { room, sent, tick } = makeRoom({ now: () => t });
  const [a, b] = ['A', 'B'].map((name) => room.addPlayer({ name, avatar: '🎅' }));
  a.card = [[1, 10, 20, 30, 40, 0, 0, 0, 0], [2, 11, 21, 31, 41, 0, 0, 0, 0], [3, 12, 22, 32, 42, 0, 0, 0, 0]];
  b.card = structuredClone(a.card);
  room.start(); room.bag = [5, 3, 2, 1]; tick();
  const view = (p) => room.state().players.find((x) => x.id === p.id);
  const step = () => { room.draw(); tick(); };
  step(); // 1 kaçtı
  assert.deepEqual(view(a).missed, [{ n: 1, total: 40000, leftMs: 40000 }]);
  t = 30000; room.place(a.id, 1);
  assert.deepEqual([a.marks, view(a).missed], [[1], []]);
  room.setPaused(true); t = 90000;
  assert.equal(view(b).missed[0].leftMs, 10000, 'molada süre durur');
  room.setPaused(false); t = 101000; room.place(b.id, 1);
  assert.equal(sent.at(-1).why, 'late');
  assert.deepEqual([b.marks, view(b).lost], [[], [1]]);
  step(); // 2 kaçtı, B kopuyor
  room.setConnected(b.id, false); t += 500000; room.setConnected(b.id, true);
  assert.equal(view(b).missed[0].leftMs, 40000, 'dönen oyuncuya süre baştan verilir');
  step(); step();
  assert.equal(room.turn.step, 'end');
  assert.ok(view(b).missed.some((m) => m.n === 1), 'torba bitince son şans');
  room.place(b.id, 1); assert.deepEqual(b.marks, [1]);
});
