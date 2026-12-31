import { COLORS, AVATARS, REACTIONS } from './palette.js';
import { Net } from './net.js';
import { fortunesFor, penaltyFor, pickOne } from './sayings.js';
import { mountStage } from './stage.js';
import { startSnow, confetti, fireworks, floatEmoji, mountScene } from './fx.js';
import { sound } from './sound.js';

const COMMON = 'MASA'; // herkesin oturduğu ortak masa
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const store = {
  get(k) { try { return localStorage.getItem('tombala:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('tombala:' + k, v); } catch { /* gizli sekme */ } },
  del(k) { try { localStorage.removeItem('tombala:' + k); } catch { /* gizli sekme */ } },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPEEDS = [['slow', 'Yavaş'], ['normal', 'Normal'], ['fast', 'Hızlı']];
const PRIZES = [['cinko1', '1. Çinko'], ['cinko2', '2. Çinko'], ['tombala', 'Tombala!']];

/* ---------- durum ---------- */
let S = null;              // sunucudan gelen son durum
let me = null;             // benim id
let room = null;
let shown = [];            // ekranda açıklanmış sayılar, çıkış sırasıyla
let shownSet = new Set();
let queue = [];            // animasyon bekleyen draw mesajları
let current = null;        // şu an animasyonu oynayan draw
let pumping = false;
let epoch = 0;             // el değişince artar, eski animasyonlar boşa düşer
let roundKey = null;
let fresh = true;          // (yeniden) bağlandıktan sonraki ilk durum
let countdownFor = null;
let finishedFor = null;
const claimBtn = $('btn-claim');
const landing = new Set();  // havada uçan taşlar: "oyuncu:sayı"
const cards = new Map();   // id -> kağıt DOM'u

const stage = mountStage($('stage'));
mountScene();
startSnow();

/* ---------- bildirimler ---------- */
function toast(text, { sticky = false, id = null } = {}) {
  if (id) dropToast(id);
  const t = el('div', 'toast', text);
  if (id) t.dataset.toast = id;
  $('toasts').append(t);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  if (!sticky) setTimeout(() => t.remove(), 3200);
}
function dropToast(id) { document.querySelector(`[data-toast="${id}"]`)?.remove(); }

/* ---------- ağ ---------- */
const net = new Net({
  onStatus(ok) {
    if (ok) dropToast('net');
    else if (!document.querySelector('[data-toast="net"]')) toast('Bağlantı koptu, tekrar bağlanıyor…', { sticky: true, id: 'net' });
  },
  onMessage(m) {
    switch (m.t) {
      case 'welcome':
        me = m.you; room = m.room; fresh = true;
        store.set('tok:' + room, m.token);
        net.joinMsg = { ...profile(), room, token: m.token };
        history.replaceState(null, '', room === COMMON ? location.pathname : '?oda=' + room);
        setBusy(false);
        break;
      case 'state': onState(m.state); break;
      case 'draw': onDraw(m); break;
      case 'mark': onMark(m); break;
      case 'win': onWin(m); break;
      case 'oops': onOops(m); break;
      case 'react': {
        const c = cards.get(m.from);
        if (c) floatEmoji(c.el, m.emoji);
        break;
      }
      case 'kicked':
        goHome('Masa sahibi seni masadan kaldırdı.');
        break;
      case 'error':
        setBusy(false);
        if (m.code === 'no_room') goHome(m.msg || 'Böyle bir oda bulamadık.');
        else if (m.code === 'full' && !S) goHome(m.msg || 'Bu masa dolmuş.');
        else toast(m.msg || 'Bir şeyler ters gitti, tekrar dener misin?');
        break;
    }
  },
});

/* ---------- giriş ekranı ---------- */
let avatar = AVATARS.includes(store.get('avatar')) ? store.get('avatar') : AVATARS[Math.floor(Math.random() * AVATARS.length)];
const cleanCode = (s) => (s || '').replace(/[ıİi]/g, 'I').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
let invited = cleanCode(new URLSearchParams(location.search).get('oda'));
if (invited.length !== 4) invited = '';
const profile = () => ({ name: $('in-name').value.trim().slice(0, 14) || 'Misafir', avatar });

$('in-name').value = store.get('name') || '';
for (const a of AVATARS) {
  const b = el('button', 'avatar', a);
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.onclick = () => { avatar = a; store.set('avatar', a); sound.play('click'); paintAvatars(); };
  $('avatars').append(b);
}
function paintAvatars() {
  for (const b of $('avatars').children) b.setAttribute('aria-checked', String(b.textContent === avatar));
}
function paintHome() {
  $('home-sub').textContent = invited && invited !== COMMON ? `${invited} odası seni bekliyor!` : 'Torba dolu, çaylar demli. Bir sen eksiksin!';
}
function setBusy(b) { for (const x of [$('btn-main'), $('btn-alt'), $('btn-join')]) x.disabled = b; }

function enter(code) {
  const name = $('in-name').value.trim();
  if (!name) {
    toast('Önce nickini yazar mısın?');
    $('in-name').classList.remove('shake'); void $('in-name').offsetWidth; $('in-name').classList.add('shake');
    $('in-name').focus();
    return;
  }
  store.set('name', name); store.set('avatar', avatar);
  setBusy(true);
  setTimeout(() => setBusy(false), 4000);
  const token = code && store.get('tok:' + code);
  net.join({ ...profile(), ...(code ? { room: code } : {}), ...(token ? { token } : {}) });
}
$('home-form').onsubmit = (e) => {
  e.preventDefault();
  if (document.activeElement === $('in-code')) return $('btn-join').click();
  enter(invited || COMMON);
};
$('btn-alt').onclick = () => enter(null);
$('btn-code').onclick = () => {
  const open = $('join-row').hidden;
  $('join-row').hidden = !open;
  $('btn-code').setAttribute('aria-expanded', String(open));
  if (open) $('in-code').focus();
};
$('btn-join').onclick = () => {
  const c = cleanCode($('in-code').value);
  if (c.length !== 4) { toast('Oda kodu 4 harfli olmalı.'); $('in-code').focus(); return; }
  enter(c);
};
$('in-code').oninput = () => { $('in-code').value = cleanCode($('in-code').value); };

function goHome(msg) {
  net.stop();
  dropToast('net');
  if (room) store.del('tok:' + room);
  else if (invited) store.del('tok:' + invited);
  S = null; me = null; room = null; invited = '';
  resetRound(); roundKey = null; countdownFor = null; finishedFor = null;
  for (const c of cards.values()) c.el.remove();
  cards.clear();
  $('modal').hidden = true; $('banner').hidden = true; $('board').hidden = true;
  history.replaceState(null, '', location.pathname);
  $('screen-room').hidden = true; $('screen-home').hidden = false;
  document.body.classList.remove('in-room');
  keepAwake(false);
  paintHome();
  if (msg) toast(msg);
}

/* ---------- durum işleme ---------- */
function resetRound() {
  epoch++;
  shown = []; shownSet = new Set(); queue = []; current = null; pumping = false;
  landing.clear();
  $('banner').hidden = true;
  stage.reset?.();
  setTurnClock(null);
}

function onState(s) {
  const at = performance.now();
  for (const p of s.players) for (const m of p.missed) m.until = at + m.leftMs;
  const first = fresh;
  fresh = false;
  const prev = S;
  S = s;
  const key = `${s.code}:${s.round}:${s.phase === 'lobby' ? 'l' : 'g'}`;
  if (key !== roundKey) {
    const wasLobby = roundKey?.endsWith(':l');
    roundKey = key;
    resetRound();
    if (s.phase === 'lobby') { $('modal').hidden = true; toggleBoard(false); }
    else if (wasLobby) scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (first) {
    // Yeni bağlandık: çıkmış her şeyi olduğu gibi göster, animasyon oynatma.
    epoch++; queue = []; current = null; pumping = false;
    shown = [...s.drawn]; shownSet = new Set(shown);
    landing.clear();
    if (s.turn?.step === 'place') stage.holdBall(s.turn.n); else stage.clearBall(true);
  } else if (s.drawn.some((n) => !known(n))) {
    // draw mesajı hiç gelmemiş sayılar olabilir; kısa süre bekleyip onları da işle.
    const ep = epoch;
    setTimeout(() => {
      if (ep !== epoch || !S) return;
      const missing = S.drawn.filter((n) => !known(n));
      if (missing.length) { missing.forEach(addShown); render(); maybeFinish(); }
    }, 900);
  }
  if (prev && s.phase === 'lobby') {
    if (s.players.length > prev.players.length) sound.play('join');
    else if (s.players.some((p) => p.ready && !prev.players.find((q) => q.id === p.id)?.ready)) sound.play('ready');
  }
  $('screen-home').hidden = true; $('screen-room').hidden = false;
  document.body.classList.add('in-room');
  const mineNow = s.players.find((p) => p.id === me), before = prev?.players.find((p) => p.id === me);
  const slipped = !first && s.phase === 'playing' && s.turn?.step !== 'end' && mineNow?.missed.find((m) => !before?.missed?.some((x) => x.n === m.n));
  if (slipped) { sound.play('miss'); toast(`${slipped.n} kaçtı! Süresi dolmadan kağıdının altından al.`, { id: 'late' }); }
  render();
  if (s.phase === 'countdown' && countdownFor !== key) {
    countdownFor = key;
    stage.countdown(s.countdownMs ?? 5000);
  }
  if (s.turn?.step !== 'place' && !current) stage.clearBall();
  setTurnClock(s.turn);
  if (s.phase === 'playing' && prev && !!s.paused !== !!prev.paused) stage.setIdle(s.paused ? 'Mola' : '');
  keepAwake(true);
  maybeFinish();
}

const known = (n) => shownSet.has(n) || current?.n === n || queue.some((d) => d.n === n);
function addShown(n) { if (!shownSet.has(n)) { shownSet.add(n); shown.push(n); } }

/* ---------- çekiliş ---------- */
function onDraw(d) {
  if (shownSet.has(d.n)) return;
  d.at = performance.now();
  queue.push(d);
  pump();
}

async function pump() {
  if (pumping) return;
  pumping = true;
  const ep = epoch;
  while (queue.length) {
    const d = queue.shift();
    current = d;
    if (!S.drawn.includes(d.n)) S.drawn.push(d.n);
    S.turn = d.turn;
    render();
    // Sekme arka plandaysa ya da taşlar biriktiyse animasyonsuz yetiş.
    const quick = document.hidden || queue.length > 0 || performance.now() - d.at > 2500;
    if (quick) stage.holdBall(d.n);
    else {
      // Sayı torbadan çıkar çıkmaz herkes kağıdına koyabilir.
      const seen = setTimeout(() => {
        if (ep !== epoch) return;
        addShown(d.n);
        setTurnClock(S.turn, performance.now() - d.at);
        render();
      }, d.animMs * 0.66);
      try { await Promise.race([stage.playDraw({ n: d.n, animMs: d.animMs }), sleep(d.animMs + 1200)]); }
      catch (err) { console.error(err); }
      if (ep !== epoch) { clearTimeout(seen); return; }
    }
    current = null;
    addShown(d.n);
    if (S.turn?.step !== 'place' || S.turn.n !== d.n) stage.clearBall();
    render();
  }
  pumping = false;
  maybeFinish();
}

/* ---------- taşı yerleştirme ---------- */
let lockedUntil = 0;
function tryPlace(cell) {
  const c = cards.get(me);
  const my = S?.players.find((p) => p.id === me);
  if (!cell || !c?.cells || !my || my.spectator || S.phase !== 'playing') return;
  let n = 0;
  c.cells.forEach((row, r) => row.forEach((x, i) => { if (x === cell) n = my.card[r][i]; }));
  if (my.marks.includes(n) || performance.now() < lockedUntil) return;
  if (n && my.lost.includes(n)) { toast(`${n} için süre doldu.`, { id: 'late' }); return; }
  if (!n || !shownSet.has(n)) {
    if (!shown.length || current) return;      // daha taş görünmedi, ceza yok
    lockedUntil = performance.now() + 1200;    // rastgele basmaya karşı kısa bekleme
    cell.classList.remove('nope'); void cell.offsetWidth; cell.classList.add('nope');
    if (!n) { sound.play('miss'); return; }
  }
  net.send({ t: 'place', n });
}
stage.onDrop((under) => tryPlace(under?.closest?.('.is-mine .cell')));

async function onMark(m) {
  const p = S?.players.find((x) => x.id === m.id);
  if (!p || p.marks.includes(m.n)) return;
  p.marks.push(m.n);
  p.missed = p.missed.filter((x) => x.n !== m.n);
  const from = m.id === me ? lateChip(m.n) : null;
  if (S.turn && m.turn) { S.turn = m.turn; }
  addShown(m.n);
  const ep = epoch, key = `${m.id}:${m.n}`;
  landing.add(key);
  const c = cards.get(m.id);
  let cell = null;
  p.card.forEach((row, r) => row.forEach((n, i) => { if (n === m.n) cell = c?.cells?.[r]?.[i]; }));
  const flight = stage.flyTo(cell, COLORS[p.color], m.n, from);
  render();
  await flight;
  if (ep !== epoch) return;
  landing.delete(key);
  if (m.first && c) floatEmoji(c.el, '⚡');
  if (m.turn?.waiting === 0) stage.mood('happy');
  render(m.n);
}

function onWin(m) {
  if (!S) return;
  S.prizes = m.prizes;
  const p = S.players.find((x) => x.id === m.wins[0].id);
  if (p) p.score = m.score;
  S.turn = m.turn;
  setTurnClock(m.turn);
  render();
  reveal(m.wins);
}

function onOops(m) {
  const p = S?.players.find((x) => x.id === m.id), c = cards.get(m.id);
  if (!p || !c) return;
  if (m.why === 'late') { if (m.id === me) toast('O taşın süresi doldu.', { id: 'late' }); return; }
  sound.play('miss');
  floatEmoji(c.el, '🙈');
  c.el.classList.remove('hit'); void c.el.offsetWidth; c.el.classList.add('hit');
  const who = m.id === me ? null : p.name;
  toast(m.why === 'claim' ? (who ? `${who} boşuna bağırdı!` : 'Daha olmadı, satırın dolunca bas!') : (who ? `${who} yanlış yere koydu!` : 'O sayı çıkmadı!'), { id: 'oops' });
}

/* ---------- kaçan taşlar ---------- */
const tray = el('span', 'late-tray');
const lateChip = (n) => tray.querySelector(`[data-n="${n}"]`);
let lateTimer = 0;
function paintLate(my) {
  const now = performance.now();
  const list = S.phase === 'playing' && my && !my.spectator ? my.missed : [];
  if (!S.paused) for (const m of list.filter((x) => x.until <= now)) { my.lost.push(m.n); my.missed = my.missed.filter((x) => x !== m); }
  const live = S.phase === 'playing' && my && !my.spectator ? my.missed : [];
  for (const b of [...tray.children]) if (!live.some((m) => String(m.n) === b.dataset.n)) b.remove();
  for (const m of live) {
    let b = lateChip(m.n);
    if (!b) {
      b = el('button', 'late', m.n);
      b.type = 'button'; b.dataset.n = m.n; b.setAttribute('aria-label', `Kaçan taş ${m.n}, geri al`);
      b.onclick = (e) => { e.stopPropagation(); net.send({ t: 'place', n: m.n }); };
      tray.append(b);
    }
    const key = `${Math.round(m.until / 400)}:${S.paused}`;
    if (b.dataset.key === key) continue;
    b.dataset.key = key;
    b.run?.cancel();
    const left = S.paused ? m.leftMs : m.until - now, from = Math.min(1, left / m.total);
    b.style.setProperty('--p', from);
    if (!S.paused) b.run = b.animate([{ '--p': from }, { '--p': 0 }], { duration: Math.max(1, left), fill: 'both' });
  }
  clearTimeout(lateTimer);
  if (live.length && !S.paused) lateTimer = setTimeout(() => { if (S) render(); }, Math.max(50, Math.min(...live.map((m) => m.until)) - now + 30));
}

/* ---------- sıra ve süre ---------- */
let clockAnim = null, clockTicks = [], clockKey = '';
function setTurnClock(t, lateMs = 0) {
  clockAnim?.cancel(); clockAnim = null;
  clockTicks.forEach(clearTimeout); clockTicks = [];
  const bar = $('turn-bar');
  bar.hidden = !t || t.step === 'end' && !t.leftMs;
  if (bar.hidden) return;
  const left = Math.max(0, t.leftMs - lateMs), from = Math.min(1, left / t.total);
  if (S?.paused) { bar.firstElementChild.style.transform = `scaleX(${from})`; return; }
  clockAnim = bar.firstElementChild.animate([{ transform: `scaleX(${from})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left), fill: 'both' });
  for (const s of [3, 2, 1]) if (left > s * 1000 + 200) clockTicks.push(setTimeout(() => sound.play('tick'), left - s * 1000));
}

function paintTurn(my) {
  const t = S.turn, playing = S.phase === 'playing' && my && !my.spectator;
  const mine = t?.step === 'draw' && t.by === me && !S.paused;
  const name = S.players.find((p) => p.id === t?.by)?.name || '';
  let text = '';
  if (S.phase === 'countdown') text = 'Oyun başlıyor!';
  else if (S.paused) text = 'Masa sahibi oyunu durdurdu.';
  else if (!t) text = '';
  else if (t.step === 'end') text = 'Torba bitti! Kaçan taşlarını koy, kağıdın dolunca Tombala de!';
  else if (t.step === 'draw') text = mine ? 'Sıra sende!' : `${name} taş çekiyor…`;
  else if (!shownSet.has(t.n)) text = `${name} çekti, geliyor…`;
  else if (!t.holders) text = `${t.n} kimsede yok!`;
  else if (!t.waiting) text = 'Herkes yerleştirdi!';
  else if (my?.marks.includes(t.n)) text = `Koydun! ${t.waiting} kişi daha arıyor…`;
  else text = `${t.n} kimde varsa kağıdına koysun! ${t.waiting} kişi bekleniyor`;
  if ($('turn-text').textContent !== text) $('turn-text').textContent = text;
  $('btn-pull').hidden = !mine;
  $('stage').classList.toggle('can-pull', mine);
  const next = PRIZES.find(([k]) => !(S.prizes?.[k] || []).length);
  claimBtn.hidden = !playing || !next;
  if (next) {
    claimBtn.textContent = next[0] === 'tombala' ? 'Tombala!' : 'Çinko!';
    const full = playing ? my.card.filter((r) => r.every((n) => !n || my.marks.includes(n))).length : 0;
    claimBtn.classList.toggle('now', full > PRIZES.indexOf(next));
  }
  const k = `${t?.step}:${t?.by}:${S.drawn.length}`;
  if (mine && k !== clockKey) sound.play('ready');
  clockKey = k;
}
const pull = () => { if (S?.turn?.step === 'draw' && S.turn.by === me && !S.paused) { sound.play('click'); net.send({ t: 'pull' }); } };

/* ---------- ödüller ---------- */
let bannerChain = Promise.resolve();
function reveal(wins) {
  if (document.hidden) return;
  const ep = epoch;
  for (const [kind, label] of PRIZES) {
    const ps = wins.filter((w) => w.kind === kind).map((w) => S.players.find((p) => p.id === w.id)).filter(Boolean);
    if (!ps.length) continue;
    bannerChain = bannerChain.then(async () => {
      if (ep !== epoch) return;
      const big = kind === 'tombala';
      sound.play(big ? 'tombala' : 'cinko');
      for (const p of ps) {
        const col = COLORS[p.color], card = cards.get(p.id)?.el;
        const r = card?.getBoundingClientRect();
        const inView = r && r.bottom > 0 && r.top < innerHeight;
        confetti({
          x: inView ? r.left + r.width / 2 : innerWidth / 2,
          y: inView ? r.top + r.height / 2 : innerHeight * 0.4,
          power: big ? 2 : 1,
          colors: [col.main, col.light, '#f7c04a', '#ffffff'],
        });
        card?.classList.add('cheer');
        setTimeout(() => card?.classList.remove('cheer'), 2600);
      }
      const b = $('banner');
      const box = el('div', 'banner-box' + (big ? ' big' : ''));
      const who = el('div', 'banner-who');
      for (const p of ps) who.append(personChip(p));
      box.append(el('div', 'banner-title', big ? 'Tombala!' : label + '!'), who);
      b.replaceChildren(box);
      b.hidden = false;
      await sleep(2400);
      if (ep === epoch) b.hidden = true;
      await sleep(150);
    }).catch((err) => console.error(err));
  }
}
function paint(node, color) {
  const c = COLORS[color] || COLORS[0];
  node.style.setProperty('--c', c.main); node.style.setProperty('--cd', c.dark); node.style.setProperty('--cl', c.light);
}
function personChip(p) {
  const c = el('span', 'person');
  paint(c, p.color);
  c.append(el('span', 'person-av', p.avatar), el('span', 'person-name', p.name));
  return c;
}

function maybeFinish() {
  if (!S || S.phase !== 'finished' || pumping || queue.length) return;
  const key = roundKey;
  if (finishedFor === key) return;
  finishedFor = key;
  bannerChain.then(() => { if (S?.phase === 'finished' && roundKey === key) { showFinish(); render(); } });
}

function showFinish() {
  const m = $('modal');
  const box = el('div', 'modal-box');
  const byId = (id) => S.players.find((p) => p.id === id);
  const list = (k) => (S.prizes?.[k] || []).map((x) => byId(x.id)).filter(Boolean);
  const winners = list('tombala');
  box.append(el('div', 'modal-title', winners.length ? 'Tombala!' : 'El bitti!'));
  if (winners.length) {
    const w = el('div', 'winners');
    for (const p of winners) {
      const x = el('div', 'winner'); paint(x, p.color);
      x.append(el('span', 'winner-av', p.avatar), el('b', '', p.name));
      w.append(x);
    }
    box.append(w);
  }
  const pr = el('div', 'prize-rows');
  for (const [k, label] of PRIZES.slice(0, 2)) {
    const ps = list(k);
    if (!ps.length) continue;
    const row = el('div', 'prize-row');
    row.append(el('b', '', label), ...ps.map(personChip));
    pr.append(row);
  }
  if (pr.children.length) box.append(pr);

  // Falların ve cezanın hepsi oyuncu + el numarasından seçilir, herkes aynısını görür.
  const players = S.players.filter((p) => !p.spectator);
  const drawn = new Set(S.drawn);
  const count = (p) => (p.card || []).flat().filter((n) => n && drawn.has(n)).length;
  const rest = players.filter((p) => !winners.includes(p) && p.card);
  if (rest.length && winners.length) {
    const min = Math.min(...rest.map(count));
    const loser = byId(pickOne(rest.filter((p) => count(p) === min).map((p) => p.id), S.round));
    const pen = el('div', 'penalty');
    pen.append(el('b', 'penalty-stamp', 'Ceza'), personChip(loser), el('span', 'penalty-text', penaltyFor(loser.id, S.round)));
    box.append(pen);
  }
  const fortunes = fortunesFor(S.players.map((p) => p.id), S.round);
  box.append(el('div', 'fal-title', `${nyYear(new Date())} falın`));
  const sc = el('ol', 'scores');
  for (const p of [...S.players].sort((a, b) => b.score - a.score)) {
    const li = el('li', p.id === me ? 'mine-row' : ''); paint(li, p.color);
    const mid = el('span', 'score-mid');
    mid.append(el('b', 'score-name', p.name), el('span', 'score-fal', fortunes[p.id]));
    li.append(el('span', 'score-av', p.avatar), mid, el('b', 'score-pts', `${p.score} puan`));
    sc.append(li);
  }
  box.append(sc);
  const again = el('button', 'btn btn-red btn-xl', 'Bir el daha!');
  again.type = 'button'; again.onclick = () => { sound.play('click'); net.send({ t: 'again' }); };
  const look = el('button', 'btn-link', 'Kağıtlara bak');
  look.type = 'button'; look.onclick = () => { m.hidden = true; };
  const foot = el('div', 'modal-foot');
  foot.append(again, look);
  box.append(foot);
  m.replaceChildren(box);
  m.hidden = false;
  m.scrollTop = 0;
  again.focus({ preventScroll: true });
  fireworks(7000);
}

/* ---------- kağıtlar ---------- */
function getCard(p) {
  let c = cards.get(p.id);
  if (c) return c;
  const root = el('article', 'card');
  const head = el('div', 'card-head');
  const av = el('span', 'card-av'), name = el('span', 'card-name'), host = el('span', 'card-host', '👑');
  host.title = 'Masa sahibi';
  const kick = el('button', 'kick', '×');
  kick.type = 'button'; kick.title = 'Masadan kaldır';
  kick.onclick = (e) => {
    e.stopPropagation();
    const q = S.players.find((x) => x.id === p.id);
    if (q && confirm(`${q.name} masadan kalksın mı?`)) net.send({ t: 'kick', id: p.id });
  };
  head.append(av, name, host, kick);
  if (p.id === me) head.append(claimBtn);
  const grid = el('div', 'card-grid');
  const foot = el('div', 'card-foot');
  const status = el('span', 'card-status'), tags = el('span', 'tags');
  foot.append(status, ...(p.id === me ? [tray] : []), tags);
  root.append(head, grid, foot);
  grid.addEventListener('click', (e) => { if (p.id === me) tryPlace(e.target.closest('.cell')); });
  c = { el: root, av, name, host, status, kick, grid, tags, cells: null, rows: null, key: null, tagKey: '' };
  cards.set(p.id, c);
  return c;
}

function updateCard(p, popN) {
  const c = getCard(p);
  const mine = p.id === me;
  const playing = S.phase !== 'lobby';
  const watching = playing && p.spectator;
  paint(c.el, p.color);
  c.el.classList.toggle('is-mine', mine);
  c.el.classList.toggle('offline', !p.connected);
  c.av.textContent = p.avatar;
  if (c.name.textContent !== p.name) {
    c.name.textContent = p.name;
    c.name.classList.toggle('long', [...p.name].length > 9);
  }
  c.host.hidden = p.id !== S.hostId;
  c.kick.hidden = mine || S.hostId !== me || S.phase !== 'lobby';
  c.kick.setAttribute('aria-label', `${p.name} adlı oyuncuyu masadan kaldır`);

  const hasCard = Array.isArray(p.card) && p.card.length === 3;
  const key = watching || !hasCard ? 'yok' : JSON.stringify(p.card);
  if (key !== c.key) {
    const changed = c.key && c.key !== 'yok';
    c.key = key;
    c.grid.replaceChildren();
    if (key === 'yok') {
      c.cells = null; c.rows = null;
      c.grid.append(el('p', 'watch-note', mine ? 'Bu eli izliyorsun, sonraki elde kağıdın hazır!' : 'Bu eli izliyor'));
    } else {
      c.cells = []; c.rows = [];
      for (const row of p.card) {
        const r = el('div', 'row');
        const list = [];
        for (const n of row) {
          const cell = el('div', n ? 'cell num' : 'cell empty');
          if (n) cell.append(el('span', 'n', n));
          r.append(cell); list.push(cell);
        }
        c.grid.append(r); c.cells.push(list); c.rows.push(r);
      }
      if (changed) { c.grid.classList.remove('flip'); void c.grid.offsetWidth; c.grid.classList.add('flip'); }
    }
  }

  let left = 15;
  if (c.cells) {
    left = 0;
    const missing = [];
    p.card.forEach((row, ri) => {
      let rowLeft = 0;
      row.forEach((n, ci) => {
        if (!n) return;
        const cell = c.cells[ri][ci];
        const on = playing && p.marks.includes(n) && !landing.has(`${p.id}:${n}`);
        const chip = cell.querySelector('.chip');
        if (on && !chip) {
          cell.append(el('span', 'chip' + (popN === n ? ' pop' : ''), n));
          cell.classList.add('marked');
        } else if (!on && chip) { chip.remove(); cell.classList.remove('marked'); }
        cell.classList.remove('wanted');
        cell.classList.toggle('lost', playing && !on && p.lost.includes(n));
        if (!on) { rowLeft++; missing.push(cell); }
      });
      c.rows[ri].classList.toggle('done', playing && rowLeft === 0);
      left += rowLeft;
    });
    if (playing && left === 1 && !missing[0].classList.contains('lost')) missing[0].classList.add('wanted');
  }
  c.el.classList.toggle('last-one', S.phase === 'playing' && !!c.cells && left === 1);
  c.el.classList.toggle('full', playing && !!c.cells && left === 0);

  const late = mine && S.phase === 'playing' && c.cells && p.missed.length > 0;
  let st, cls;
  if (!p.connected) { st = 'Bağlantı koptu'; cls = 'off'; }
  else if (!playing) { st = p.ready ? 'Hazır!' : 'Hazırlanıyor'; cls = p.ready ? 'ok' : 'wait'; }
  else if (!c.cells) { st = 'İzliyor'; cls = 'wait'; }
  else if (late) { st = 'Kaçanlar'; cls = 'gold'; }
  else if (left === 0) { st = 'Kağıt doldu!'; cls = 'gold'; }
  else if (left === 1) { st = 'Son 1!'; cls = 'gold hot'; }
  else { st = `${left} taş kaldı`; cls = 'plain'; }
  if (c.status.textContent !== st) c.status.textContent = st;
  c.status.className = 'card-status ' + cls;

  const got = playing ? PRIZES.slice(0, 2).filter(([k]) => (S.prizes?.[k] || []).some((w) => w.id === p.id)) : [];
  const tk = got.map((g) => g[0]).join();
  if (tk !== c.tagKey) {
    c.tagKey = tk;
    c.tags.replaceChildren(...got.map(([k, label]) => el('span', 'tag tag-' + k, label)));
  }
  return c;
}

function place(container, nodes) {
  nodes.forEach((n, i) => { if (container.children[i] !== n) container.insertBefore(n, container.children[i] || null); });
  while (container.children.length > nodes.length) container.lastChild.remove();
}

/* ---------- çizim ---------- */
function render(popN = null) {
  if (!S) return;
  const lobby = S.phase === 'lobby';
  const mineIdx = S.players.findIndex((p) => p.id === me);
  const my = S.players[mineIdx];
  paintLate(my);
  const isHost = S.hostId === me;
  // benden sonra gelenler sırayla
  const others = mineIdx < 0 ? S.players : [...S.players.slice(mineIdx + 1), ...S.players.slice(0, mineIdx)];

  for (const [id, c] of cards) if (!S.players.some((p) => p.id === id)) { c.el.remove(); cards.delete(id); }
  if (my) place($('my-slot'), [updateCard(my, popN).el]);
  const oc = others.map((p) => updateCard(p, popN).el);
  place($('side-l'), oc.filter((_, i) => i % 2 === 0));
  place($('side-r'), oc.filter((_, i) => i % 2 === 1));

  const T = $('table');
  T.dataset.phase = S.phase;
  T.dataset.density = others.length > 8 ? 'xs' : others.length > 4 ? 's' : 'l';
  T.classList.toggle('single', others.length === 1);
  T.classList.toggle('common', S.code === COMMON);

  $('lobby').hidden = !lobby;
  $('stage-wrap').hidden = lobby;
  $('my-tools').hidden = !lobby || !my;
  $('btn-again').hidden = S.phase !== 'finished' || finishedFor !== roundKey;
  $('bar-code').textContent = S.code;
  $('bar-code').hidden = S.code === COMMON;

  if (lobby) renderLobby(my, isHost);
  else { renderPlay(my, isHost); paintTurn(my); }
  if (lobby || S.phase === 'finished') claimBtn.hidden = true;
}

function renderLobby(my, isHost) {
  const balls = $('code-balls');
  if (balls.dataset.code !== S.code) {
    balls.dataset.code = S.code;
    balls.replaceChildren(...[...S.code].map((ch) => el('span', 'ball', ch)));
    $('code-lbl').textContent = S.code === COMMON ? 'Ortak masadasın' : 'Oda kodu';
    $('btn-wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${inviteText} ${inviteUrl()}`);
  }
  const on = S.players.filter((p) => p.connected);
  const waiting = on.filter((p) => !p.ready);
  let msg;
  if (on.length < 2) msg = 'Masada tek başınasın. Linki gönder, tayfa gelsin!';
  else if (!waiting.length) msg = 'Herkes hazır, torba geliyor!';
  else {
    const w = waiting.map((p) => p.name);
    const who = waiting.length === 1 && waiting[0].id === me ? 'bir tek sen kaldın!'
      : w.length <= 3 ? `${w.join(', ')} bekleniyor` : `${w.slice(0, 2).join(', ')} ve ${w.length - 2} kişi daha bekleniyor`;
    const ok = on.length - waiting.length;
    msg = ok ? `${on.length} kişiden ${ok} tanesi hazır, ${who}` : `${on.length} kişi masada. Hazır olan düğmeye bassın!`;
  }
  if ($('lobby-status').textContent !== msg) $('lobby-status').textContent = msg;

  $('lobby-host').hidden = !isHost;
  for (const b of $('seg-speed').children) b.setAttribute('aria-pressed', String(b.dataset.k === S.speed));

  if (my) {
    $('btn-ready').textContent = my.ready ? 'Hazırsın! (vazgeç)' : 'Hazırım!';
    $('btn-ready').classList.toggle('is-on', !!my.ready);
    $('btn-ready').setAttribute('aria-pressed', String(!!my.ready));
    $('btn-reroll').disabled = !!my.ready;
    const used = new Set(S.players.filter((p) => p.id !== me).map((p) => p.color));
    [...$('swatches').children].forEach((b, i) => {
      b.disabled = used.has(i);
      b.setAttribute('aria-pressed', String(my.color === i));
    });
  }
}

function renderPlay(my, isHost) {
  const last = shown.slice(-5).reverse();
  const key = last.join();
  const L = $('last5');
  if (L.dataset.key !== key || !L.children.length) {
    L.dataset.key = key;
    L.replaceChildren(...(last.length ? last.map((n, i) => el('span', 'ball' + (i === 0 ? ' newest' : ''), n)) : [el('span', 'last-empty', 'İlk taş birazdan!')]));
  }
  stage.setCount(shown.length);
  $('btn-pause').hidden = $('btn-speed').hidden = !isHost || S.phase !== 'playing';
  $('btn-pause').textContent = S.paused ? 'Devam et' : 'Durdur';
  $('btn-speed').textContent = SPEEDS.find((s) => s[0] === S.speed)?.[1] || 'Normal';
  $('btn-speed').setAttribute('aria-label', 'Oyun hızı: ' + $('btn-speed').textContent);
  $('stage-wrap').classList.toggle('paused', !!S.paused);
  // 1-90 tablosu
  const mineNums = new Set(my && !my.spectator && my.card ? my.card.flat().filter(Boolean) : []);
  $('board-title').textContent = `Çıkan taşlar: ${shown.length}/90`;
  if (my) paint($('board-grid'), my.color);
  [...$('board-grid').children].forEach((b, i) => {
    b.className = (shownSet.has(i + 1) ? 'on' : '') + (mineNums.has(i + 1) ? ' mine-n' : '') + (last[0] === i + 1 ? ' now' : '');
  });
}

/* ---------- düğmeler ---------- */
const inviteUrl = () => location.origin + location.pathname + (S?.code && S.code !== COMMON ? '?oda=' + S.code : '');
const inviteText = 'Yılbaşı tombalası başlıyor! Kağıdın hazır, gel:';
async function copyLink() {
  const url = inviteUrl();
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch {
    const t = el('textarea'); t.value = url; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch { /* olmadı */ }
    t.remove();
  }
  toast(ok ? 'Link kopyalandı, gruba yapıştır!' : url);
}
$('btn-copy').onclick = $('bar-code').onclick = () => { sound.play('click'); copyLink(); };
if (navigator.share) {
  $('btn-share').hidden = false; $('btn-wa').hidden = true;
  $('btn-share').onclick = () => navigator.share({ title: 'Tombala', text: inviteText, url: inviteUrl() }).catch(() => {});
}
$('btn-ready').onclick = () => { const my = S?.players.find((p) => p.id === me); sound.play('click'); net.send({ t: 'ready', ready: !my?.ready }); };
$('btn-reroll').onclick = () => { sound.play('click'); net.send({ t: 'reroll' }); };
$('btn-start').onclick = () => { sound.play('click'); net.send({ t: 'start' }); };
$('btn-pull').onclick = (e) => { e.stopPropagation(); pull(); };
$('stage').onclick = pull;
claimBtn.onclick = () => net.send({ t: 'claim' });
$('btn-again').onclick = () => { sound.play('click'); net.send({ t: 'again' }); };
$('btn-pause').onclick = () => { sound.play('click'); net.send({ t: 'pause', paused: !S.paused }); };
$('btn-speed').onclick = () => {
  sound.play('click');
  const i = SPEEDS.findIndex((s) => s[0] === S.speed);
  net.send({ t: 'speed', speed: SPEEDS[(i + 1) % 3][0] });
};
$('btn-leave').onclick = () => {
  if (S && S.phase !== 'lobby' && !confirm('Oyundan çıkmak istiyor musun?')) return;
  net.leave(); goHome();
};
for (const [k, label] of SPEEDS) {
  const b = el('button', '', label);
  b.type = 'button'; b.dataset.k = k;
  b.onclick = () => { sound.play('click'); net.send({ t: 'speed', speed: k }); };
  $('seg-speed').append(b);
}
COLORS.forEach((c, i) => {
  const b = el('button', 'swatch');
  b.type = 'button'; b.title = c.name; b.setAttribute('aria-label', `${c.name} rengi`);
  paint(b, i);
  b.onclick = () => { sound.play('click'); net.send({ t: 'color', color: i }); };
  $('swatches').append(b);
});
for (const e of REACTIONS) {
  const b = el('button', 'react', e);
  b.type = 'button'; b.setAttribute('aria-label', `${e} gönder`);
  b.onclick = () => net.send({ t: 'react', emoji: e });
  $('reactions').append(b);
}
for (let i = 1; i <= 90; i++) $('board-grid').append(el('span', '', i));
function toggleBoard(on) { $('board').hidden = !on; $('btn-board').setAttribute('aria-expanded', String(on)); }
$('btn-board').onclick = () => { sound.play('click'); toggleBoard($('board').hidden); };
$('board-close').onclick = () => toggleBoard(false);
function paintSound() {
  $('btn-sound').textContent = sound.muted ? '🔇' : '🔊';
  $('btn-sound').setAttribute('aria-label', sound.muted ? 'Sesi aç' : 'Sesi kapat');
}
$('btn-sound').onclick = () => { sound.toggle(); paintSound(); };
paintSound();
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('midnight').hidden) $('midnight').hidden = true;
  else if (!$('modal').hidden) $('modal').hidden = true;
  else toggleBoard(false);
});
const unlock = () => { sound.unlock(); };
addEventListener('pointerdown', unlock, { once: true });
addEventListener('keydown', unlock, { once: true });
// iOS sesi arka plandan dönünce askıya alabiliyor
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  addEventListener('pointerdown', unlock, { once: true });
  if (S) keepAwake(true);
});

/* Telefon ekranı oyun sırasında kararmasın. */
let lock = null;
async function keepAwake(on) {
  try {
    if (on && !lock && !document.hidden && navigator.wakeLock) {
      lock = 'bekliyor';
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock?.release) { await lock.release(); lock = null; }
  } catch { lock = null; }
}

/* ---------- yılbaşı sayacı ---------- */
const isNewYear = (d) => d.getMonth() === 0 && d.getDate() === 1;
const nyYear = (d) => (d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1);
let wasNewYear = isNewYear(new Date());
for (const n of document.querySelectorAll('[data-year]')) n.textContent = nyYear(new Date());
function tickClock() {
  const d = new Date();
  const now = isNewYear(d);
  let text;
  if (now) { text = `Mutlu yıllar ${d.getFullYear()}!`; $('ny-clock').classList.remove('close'); }
  else {
    const s = Math.max(0, Math.ceil((new Date(d.getFullYear() + 1, 0, 1) - d) / 1000));
    const days = Math.floor(s / 86400);
    const p = (x) => String(x).padStart(2, '0');
    text = `Yeni yıla ${days ? days + ' gün ' : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
    $('ny-clock').classList.toggle('close', s <= 60);
  }
  if ($('ny-clock').textContent !== text) $('ny-clock').textContent = text;
  if (now && !wasNewYear) celebrate(d.getFullYear());
  wasNewYear = now;
  setTimeout(tickClock, 1005 - (Date.now() % 1000));
}
function celebrate(year) {
  const m = $('midnight');
  const box = el('div', 'midnight-box');
  const close = el('button', 'btn btn-gold btn-xl', 'Oyuna dön');
  close.type = 'button'; close.onclick = () => { m.hidden = true; };
  box.append(el('div', 'midnight-title', 'Mutlu Yıllar'), el('div', 'midnight-year', `${year}!`),
    el('p', 'midnight-sub', 'Sağlık, neşe ve bol tombala dolu bir yıl olsun!'), close);
  m.replaceChildren(box);
  m.hidden = false;
  sound.play('tombala');
  fireworks(15000);
  close.focus({ preventScroll: true });
}
tickClock();

/* ---------- açılış ---------- */
paintAvatars();
paintHome();
if (store.get('name') && store.get('tok:' + (invited || COMMON))) enter(invited || COMMON);
