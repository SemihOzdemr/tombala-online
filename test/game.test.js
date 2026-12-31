import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, makeCard, completedRows } from '../game.js';

function makeRoom() {
  const sent = [];
  const timers = [];
  const room = new Room('TEST', {
    broadcast: (m) => sent.push(structuredClone(m)),
    setTimer: (fn) => { timers.push(fn); return fn; },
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

test('herkes hazır olunca başlar, tombalaya kadar gider', () => {
  const { room, sent, timers, tick } = makeRoom();
  const ps = ['Ayşe', 'Ali', 'Ece', 'Can'].map((name) => room.addPlayer({ name, avatar: '🎅' }));
  assert.equal(new Set(ps.map((p) => p.color)).size, 4);
  ps.slice(0, 3).forEach((p) => room.setReady(p.id, true));
  assert.equal(room.phase, 'lobby');
  room.setReady(ps[3].id, true);
  assert.equal(room.phase, 'countdown');
  for (let i = 0; i < 200 && room.phase !== 'finished'; i++) tick();
  assert.equal(room.phase, 'finished');
  assert.equal(timers.length, 0);
  const draws = sent.filter((m) => m.t === 'draw');
  assert.equal(new Set(draws.map((d) => d.n)).size, draws.length);
  for (const d of draws) for (const h of d.hits) assert.equal(room.player(h.id).card[h.row][h.col], d.n);
  const { cinko1, cinko2, tombala } = room.prizes;
  assert.ok(cinko1.length && cinko2.length && tombala.length);
  assert.ok(cinko1[0].at <= cinko2[0].at && cinko2[0].at <= tombala[0].at);
  for (const w of tombala) assert.equal(completedRows(room.player(w.id).card, new Set(room.drawn)), 3);
  assert.ok(!JSON.stringify(room.state()).includes(ps[0].token));
  room.again();
  assert.equal(room.phase, 'lobby');
  assert.ok(room.players.every((p) => !p.ready && !p.spectator));
});

test('duraklatma, geç katılan ve ayrılan', () => {
  const { room, timers, tick } = makeRoom();
  const a = room.addPlayer({ name: 'A', avatar: '🎅' });
  const b = room.addPlayer({ name: 'A', avatar: '🎅' });
  assert.equal(b.name, 'A 2');
  room.setReady(a.id, true); room.setReady(b.id, true);
  tick(); tick();
  assert.equal(room.drawn.length, 1);
  assert.equal(room.addPlayer({ name: 'Geç', avatar: '🎅' }).spectator, true);
  room.setPaused(true);
  assert.equal(timers.length, 0);
  room.setPaused(false); tick();
  assert.equal(room.drawn.length, 2);
  room.setConnected(a.id, false); room.fixHost();
  assert.equal(room.hostId, b.id);
});
