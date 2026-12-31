// Kar, konfeti, havai fişek, kartopu, uçan emoji ve arka plan sahnesi.
import { sound } from './sound.js';

const mq = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const reduced = () => !!mq?.matches;
const small = () => Math.min(innerWidth, innerHeight) < 600;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FESTIVE = ['#d62f45', '#f7c04a', '#1f7a4d', '#fff8ea', '#5bb8f0', '#ff8fb1', '#a66be0'];

/** Uçan şeylerin sabit katmanı (toplar, kartopları, emojiler). */
export function flyLayer() {
  let l = document.querySelector('body > .fx-layer');
  if (!l) {
    l = document.createElement('div');
    l.className = 'fx-layer';
    l.setAttribute('aria-hidden', 'true');
    document.body.appendChild(l);
  }
  return l;
}

function makeCanvas(cls) {
  const c = document.createElement('canvas');
  c.className = cls;
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const fit = () => {
    const d = Math.min(globalThis.devicePixelRatio || 1, 2);
    c.width = Math.round(innerWidth * d);
    c.height = Math.round(innerHeight * d);
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  fit();
  addEventListener('resize', fit);
  return { c, g };
}

/* ---------- kar ---------- */
let snow = null;
export function startSnow() {
  if (snow) return;
  const { c, g } = makeCanvas('fx-snow');
  const n = reduced() ? 14 : small() ? 38 : 80;
  const flakes = Array.from({ length: n }, () => {
    const z = Math.random();
    return { x: Math.random(), y: Math.random() * innerHeight, r: 1 + z * 2.8, v: 16 + z * 38, a: 0.35 + z * 0.5, w: rnd(0.3, 1), p: rnd(0, 6.3) };
  });
  let raf = 0; let last = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += f.v * dt;
      if (f.y > innerHeight + 6) { f.y = -6; f.x = Math.random(); }
      g.globalAlpha = f.a;
      g.beginPath();
      g.arc(f.x * innerWidth + Math.sin(now / 1000 * f.w + f.p) * 16, f.y, f.r, 0, 6.283);
      g.fill();
    }
    raf = requestAnimationFrame(loop);
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); }
  };
  document.addEventListener('visibilitychange', sync);
  sync();
  snow = c;
}

/* ---------- parçacıklar (konfeti + kıvılcım + havai fişek) ---------- */
let P = null;
let parts = [];
let praf = 0;
let plast = 0;
const MAX = 520;

function star(g, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; const q = i % 2 ? r * 0.38 : r;
    g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}
function ploop(now) {
  const dt = Math.min(0.04, (now - plast) / 1000 || 0.016);
  plast = now;
  const { g } = P;
  g.clearRect(0, 0, innerWidth, innerHeight);
  const next = [];
  for (const p of parts) {
    p.t += dt;
    if (p.t >= p.life || p.y > innerHeight + 30) { p.end?.(p); continue; }
    if (p.t < 0) { next.push(p); continue; }
    const drag = Math.exp(-p.drag * dt);
    p.vx *= drag; p.vy = p.vy * drag + p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const k = p.t / p.life;
    g.save();
    g.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
    g.fillStyle = p.color;
    g.translate(p.x + (p.kind === 'paper' ? Math.sin(p.t * 5 + p.rot) * 5 : 0), p.y);
    if (p.kind === 'paper') {
      g.rotate(p.rot); g.scale(1, Math.cos(p.t * p.flip));
      if (p.round) { g.beginPath(); g.arc(0, 0, p.r * 0.7, 0, 6.283); g.fill(); } else g.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
    } else if (p.kind === 'star') {
      g.rotate(p.rot); star(g, p.r * (1 - k * 0.7));
    } else if (p.kind === 'spark') {
      g.strokeStyle = p.color; g.lineWidth = p.r; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-p.vx * 0.045, -p.vy * 0.045); g.stroke();
    } else {
      g.beginPath(); g.arc(0, 0, p.r * (1 - k * 0.5), 0, 6.283); g.fill();
    }
    g.restore();
    next.push(p);
  }
  // end() yeni parçacık eklemiş olabilir
  parts = next.concat(born);
  born = [];
  if (parts.length) praf = requestAnimationFrame(ploop);
  else { praf = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
}
let born = [];
function emit(list) {
  if (document.hidden || !list.length) return;
  if (!P) P = makeCanvas('fx-canvas');
  const room = Math.max(0, MAX - parts.length - born.length);
  const add = list.slice(0, room).map((p) => ({ t: 0, life: 1, drag: 1, grav: 0, vx: 0, vy: 0, vr: 0, rot: 0, r: 4, color: '#fff', kind: 'dot', ...p }));
  if (praf) born.push(...add);
  else { parts.push(...add); plast = performance.now(); praf = requestAnimationFrame(ploop); }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && praf) {
    cancelAnimationFrame(praf); praf = 0; parts = []; born = [];
    P?.g.clearRect(0, 0, innerWidth, innerHeight);
  }
});

/** Küçük kıvılcım patlaması. */
export function burst(x, y, { colors = FESTIVE, count = 14, speed = 210, size = 7, kinds = ['star', 'dot'], life = 0.7, grav = 260 } = {}) {
  const n = Math.round(count * (reduced() ? 0.4 : 1));
  emit(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.283 + rnd(-0.25, 0.25); const v = speed * rnd(0.45, 1.1);
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, grav, life: life * rnd(0.7, 1.2), r: size * rnd(0.5, 1.1), color: pick(colors), kind: pick(kinds), vr: rnd(-6, 6) };
  }));
}

export function confetti({ x, y, power = 1, colors } = {}) {
  let px = x ?? innerWidth / 2; let py = y ?? innerHeight * 0.4;
  if (px > 0 && px <= 1 && py > 0 && py <= 1) { px *= innerWidth; py *= innerHeight; }
  const cols = colors?.length ? [...colors, '#f7c04a', '#fff8ea'] : FESTIVE;
  const n = Math.round((reduced() ? 24 : small() ? 60 : 100) * Math.min(2, Math.max(0.2, power)));
  const v0 = (small() ? 640 : 860) * Math.sqrt(power);
  emit(Array.from({ length: n }, () => {
    const a = -Math.PI / 2 + rnd(-1.05, 1.05); const v = v0 * rnd(0.3, 1);
    return { x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.7, grav: 620, life: rnd(1.8, 3.2), r: rnd(4, 8), color: pick(cols), kind: Math.random() < 0.12 ? 'star' : 'paper', round: Math.random() < 0.3, vr: rnd(-7, 7), flip: rnd(4, 11), rot: rnd(0, 6) };
  }));
}

function shell() {
  const x = rnd(0.14, 0.86) * innerWidth; const top = rnd(0.12, 0.42) * innerHeight;
  const y0 = innerHeight + 5; const T = 0.62;
  const cols = pick([['#ffd76a', '#fff3c4'], ['#ff6b81', '#ffd1d9'], ['#7ee0a2', '#e2ffe9'], ['#7cc8ff', '#e3f4ff'], ['#d79bff', '#f5e6ff'], FESTIVE]);
  sound.play('firework');
  emit([{ x, y: y0, vy: (top - y0) / T, drag: 0, life: T, r: 4, color: '#ffe9a8', kind: 'spark',
    end: (p) => {
      const n = reduced() ? 16 : small() ? 34 : 54; const v = small() ? 250 : 340;
      emit(Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.283; const ring = i % 3 === 0 ? 0.55 : 1;
        return { x: p.x, y: p.y, vx: Math.cos(a) * v * ring * rnd(0.9, 1.08), vy: Math.sin(a) * v * ring * rnd(0.9, 1.08), drag: 1.9, grav: 120, life: rnd(1, 1.6), r: ring < 1 ? 6 : 3.2, color: pick(cols), kind: ring < 1 ? 'star' : 'spark', vr: 4 };
      }));
    } }]);
}
export function fireworks(ms = 5000) {
  return new Promise((res) => {
    const end = performance.now() + ms;
    const next = () => {
      if (performance.now() >= end) return res();
      if (!document.hidden) shell();
      setTimeout(next, Math.min(reduced() ? 1300 : rnd(330, 720), Math.max(0, end - performance.now())));
    };
    next();
  });
}

/* ---------- kartopu ve emoji ---------- */
const center = (el) => {
  const r = el?.getBoundingClientRect?.();
  if (!r || (!r.width && !r.height)) return null;
  return { x: Math.min(innerWidth - 20, Math.max(20, r.left + r.width / 2)), y: Math.min(innerHeight - 20, Math.max(20, r.top + r.height / 2)), r };
};
/** Yay çizen anahtar kareler. */
export function arcFrames(a, b, { lift = 90, s0 = 1, s1 = 1, spin = 360, hump = 0.12, steps = 20 } = {}) {
  const cx = (a.x + b.x) / 2; const cy = Math.max(-30, Math.min(a.y, b.y) - lift);
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
    const m = 1 - e;
    const x = m * m * a.x + 2 * m * e * cx + e * e * b.x;
    const y = m * m * a.y + 2 * m * e * cy + e * e * b.y;
    const s = s0 + (s1 - s0) * e + Math.sin(k * Math.PI) * hump * s0 * (1 - k);
    out.push({ offset: k, transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${(spin * e).toFixed(1)}deg) scale(${s.toFixed(3)})` });
  }
  return out;
}

export function throwSnowball(fromEl, toEl) {
  return new Promise((resolve) => {
    let ball; let done = false;
    const a = center(fromEl) || { x: innerWidth / 2, y: innerHeight - 20 };
    const b0 = center(toEl);
    if (!b0 || document.hidden) return resolve();
    const ms = 620;
    const hit = () => {
      if (done) return;
      done = true;
      ball?.remove();
      try {
        const b = center(toEl) || b0;
        sound.play('splat');
        burst(b.x, b.y, { colors: ['#ffffff', '#e6f0ff', '#c9dcff'], count: 20, speed: 260, size: 8, kinds: ['dot'], grav: 620 });
        const s = document.createElement('div');
        s.className = 'fx-splat';
        s.innerHTML = '<svg viewBox="0 0 100 110"><path d="M50 10c9 0 10-8 18-6s5 11 12 15 15 2 16 10-9 9-9 17 10 9 7 17-11 5-16 11c-4 5 1 24-5 25s-5-15-11-17-8 15-14 14-3-14-9-18-14 3-19-4 4-11 2-18S8 47 9 39s11-4 16-10 1-13 8-17 10-2 17-2z" fill="#fff"/><path d="M34 34c5-7 13-9 20-8" stroke="#dbe8ff" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="66" cy="56" r="5" fill="#dbe8ff"/><circle cx="42" cy="62" r="4" fill="#dbe8ff"/></svg>';
        flyLayer().appendChild(s);
        const at = `translate(${b.x}px,${b.y}px) translate(-50%,-50%)`;
        s.animate?.([
          { transform: `${at} scale(.2)`, opacity: 1 }, { transform: `${at} scale(1.15)`, opacity: 1, offset: 0.1 },
          { transform: `${at} scale(1)`, opacity: 1, offset: 0.55 }, { transform: `${at} translateY(26px) scale(.95,1.15)`, opacity: 0 },
        ], { duration: 1300, fill: 'both' });
        setTimeout(() => s.remove(), 1320);
        toEl.animate?.([{ transform: 'none' }, { transform: 'translateX(8px) rotate(3deg)' }, { transform: 'translateX(-6px) rotate(-2deg)' }, { transform: 'none' }], { duration: 340 });
      } catch { /* süs */ }
      resolve();
    };
    setTimeout(hit, ms);
    try {
      ball = document.createElement('div');
      ball.className = 'fx-snowball';
      flyLayer().appendChild(ball);
      ball.animate(arcFrames(a, b0, { lift: 110, s0: 0.8, s1: 1.15, spin: 540 }), { duration: ms, fill: 'both' });
    } catch { /* zamanlayıcı bitirir */ }
  });
}

export function floatEmoji(el, emoji) {
  const a = center(el);
  if (!a || !emoji || document.hidden) return;
  const n = reduced() ? 1 : 3;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.className = 'fx-emoji';
    s.textContent = emoji;
    flyLayer().appendChild(s);
    const x = a.x + (i ? rnd(-34, 34) : 0); const y = a.y; const z = i ? 0.6 : 1.15; const w = rnd(8, 18) * (i % 2 ? 1 : -1);
    const f = (dx, dy, sc, o, offset) => ({ transform: `translate(${x + dx}px,${y + dy}px) translate(-50%,-50%) rotate(${dx}deg) scale(${sc})`, opacity: o, offset });
    const dur = 1700 + i * 200;
    s.animate?.([f(0, 0, 0.2, 0, 0), f(w * 0.4, -26, z * 1.25, 1, 0.15), f(-w, -70, z, 1, 0.5), f(w, -135, z * 0.9, 0, 1)], { duration: dur, delay: i * 110, fill: 'both', easing: 'ease-out' });
    setTimeout(() => s.remove(), dur + i * 110 + 60);
  }
}

/* ---------- arka plan sahnesi ---------- */
const fir = (x, y, s, tone = 0) => {
  const c = [['#1f6b4a', '#175238'], ['#2b7f5b', '#1f6347'], ['#2e4f7c', '#253f68']][tone];
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-14" width="12" height="18" rx="3" fill="#6b4436"/>
  <path d="M0-74 46-14Q40-6 30-10 22-3 12-9 0-2-12-9-22-3-30-10-40-6-46-14z" fill="${c[1]}"/>
  <path d="M0-106 37-52Q31-45 23-49 12-41 0-48-12-41-23-49-31-45-37-52z" fill="${c[0]}"/>
  <path d="M0-134 26-90Q20-83 13-87 6-81 0-86-6-81-13-87-20-83-26-90z" fill="${c[0]}"/>
  <path d="M0-134 14-110Q9-105 4-109-2-103-8-108-11-106-14-110zM-37-52l10-14q8 9 16 3 9 8 16 0l-5 12q-12 9-20 1-10 7-17-2zM-46-14l12-16q9 10 18 4 10 9 19 1l-4 14q-12 7-22-1-10 7-23-2z" fill="#fff" opacity=".94"/></g>`;
};
const win = (x, y, w, h, d) => `<g><rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="4" fill="#fff3d6"/><rect class="fx-win" style="animation-delay:${d}s" x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#ffc94d"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#fff3d6" stroke-width="2.5"/><path d="M${x - 5} ${y + h + 4}h${w + 10}" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`;
const house = (x, y, s, wall, dark, roof, d = 0) => `<g transform="translate(${x} ${y}) scale(${s})">
  <ellipse cx="0" cy="-30" rx="105" ry="68" fill="url(#fxHalo)"/>
  <g class="fx-smoke" style="animation-delay:${-d * 1.7}s"><circle cx="34" cy="-136" r="7"/><circle cx="41" cy="-152" r="10"/><circle cx="35" cy="-172" r="13"/></g>
  <rect x="25" y="-126" width="18" height="40" rx="2" fill="${dark}"/><rect x="21" y="-131" width="26" height="9" rx="4.5" fill="#fff"/>
  <rect x="-52" y="-70" width="104" height="74" rx="5" fill="${wall}"/><rect x="-52" y="-70" width="104" height="13" fill="${dark}" opacity=".45"/>
  <path d="M-66-64 0-122 66-64z" fill="${roof}"/>
  <path d="M-70-62Q-74-72-64-78L-6-126Q0-131 6-126L64-78Q74-72 70-62 63-54 56-62 49-70 42-62 35-52 27-63 20-72 13-65 6-56-1-66-8-74-15-65-22-55-30-65-36-72-43-63-50-54-56-61-63-54-70-62z" fill="#fff"/>
  <path d="M-58-72-2-118" stroke="#dce7ff" stroke-width="5" stroke-linecap="round"/>
  <circle cx="0" cy="-84" r="9" fill="#fff3d6"/><circle class="fx-win" cx="0" cy="-84" r="6" fill="#ffc94d"/>
  ${win(-41, -44, 23, 23, d)}${win(18, -44, 23, 23, d + 1.3)}
  <path d="M-11 4v-32a11 11 0 0 1 22 0v32z" fill="${dark}"/><circle cx="6" cy="-11" r="2" fill="#f7c04a"/>
  <circle cx="0" cy="-24" r="5.5" fill="none" stroke="#2f9a62" stroke-width="4"/><circle cx="0" cy="-18" r="2.4" fill="#d62f45"/>
  <path d="M-62 6Q-30-6 0 3 30-7 62 6z" fill="#fff"/></g>`;
const bulbsOn = [[-20, -26, 0], [4, -20, 1], [24, -28, 2], [-14, -62, 3], [12, -58, 0], [-4, -94, 1], [8, -104, 2], [-30, -18, 3]];
const BULB = ['#ff5d73', '#ffd35c', '#5fe0a0', '#6cc6ff'];
const xmasTree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="-50" rx="85" ry="88" fill="url(#fxHalo)"/></g>${fir(x, y, s, 1)}<g transform="translate(${x} ${y}) scale(${s})">${bulbsOn.map(([a, b, c]) => `<circle class="fx-tw" style="animation-delay:${c * 0.55}s" cx="${a}" cy="${b}" r="5" fill="${BULB[c]}"/>`).join('')}<path d="M0-156l5.5 13 14 1-11 9 3.500 14L0-127l-12 8 3.500-14-11-9 14-1z" fill="#ffd35c" stroke="#fff3c4" stroke-width="2" stroke-linejoin="round"/></g>`;
const snowman = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-20" r="25" fill="#fff"/><path d="M-24-14a25 25 0 0 0 48 0 34 34 0 0 1-48 0z" fill="#d3e0fb"/><circle cx="0" cy="-56" r="18" fill="#fff"/><path d="M-22-28-40-42M22-28 40-44" stroke="#6b4436" stroke-width="3.500" stroke-linecap="round"/><path d="M-16-42q16 9 32 0l1 7q-17 9-34 0z" fill="#d62f45"/><path d="M8-38l5 18 8-3-5-16z" fill="#b5213a"/><circle cx="-6" cy="-60" r="2.300" fill="#3a2233"/><circle cx="6" cy="-60" r="2.300" fill="#3a2233"/><path d="M0-56l12 3-12 2z" fill="#ff9a3c"/><path d="M-19-68h38" stroke="#3b2159" stroke-width="5" stroke-linecap="round"/><path d="M-12-70l2-20h20l2 20z" fill="#3b2159"/><path d="M-11-76h22" stroke="#f7c04a" stroke-width="4"/></g>`;

function sceneSVG() {
  return `<svg class="fx-land" viewBox="0 0 1440 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><radialGradient id="fxHalo"><stop offset="0" stop-color="#ffcf70" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient>
  <linearGradient id="fxH1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a63b0"/><stop offset="1" stop-color="#4d4790"/></linearGradient>
  <linearGradient id="fxH2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c4f1"/><stop offset="1" stop-color="#8491d2"/></linearGradient>
  <linearGradient id="fxH3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3d1f7"/></linearGradient></defs>
  <path d="M0 250Q130 130 300 205T620 175 960 190 1220 150 1440 215V460H0z" fill="url(#fxH1)"/>
  <path d="M225 178q40-18 80 24 34-26 0 0-36-18-80-24zM1130 160q70-28 130-6-60-8-130 6z" fill="#8d86cf" opacity=".6"/>
  ${[[70, 222, 0.5], [120, 200, 0.62], [385, 212, 0.55], [430, 210, 0.45], [640, 184, 0.5], [682, 184, 0.62], [900, 192, 0.5], [1050, 180, 0.6], [1095, 172, 0.46], [1370, 192, 0.6]].map(([x, y, s]) => fir(x, y, s, 2)).join('')}
  <path d="M0 330Q180 235 390 285T790 262 1130 280 1440 245V460H0z" fill="url(#fxH2)"/>
  ${fir(60, 312, 0.8)}${fir(330, 282, 0.72)}${house(215, 288, 0.8, '#f2a65a', '#a3512f', '#8c3b46', 0.4)}
  ${fir(468, 290, 0.75, 1)}${house(575, 292, 0.82, '#e8788a', '#9c3049', '#6a2f55', 1.1)}${fir(660, 280, 0.62)}
  ${fir(812, 272, 0.66, 1)}${house(895, 282, 0.86, '#7fb7a4', '#2f6b5c', '#7b3347', 0.7)}${fir(985, 286, 0.8)}
  ${house(1190, 284, 0.84, '#f4c56c', '#a86a2c', '#94364a', 1.7)}${fir(1085, 290, 0.66)}${fir(1300, 276, 0.85, 1)}${fir(1372, 268, 0.68)}
  <path d="M0 385Q220 300 470 362T900 340 1440 350V460H0z" fill="url(#fxH3)"/>
  ${fir(110, 380, 1.08, 1)}${fir(35, 402, 0.85)}${snowman(395, 372, 0.95)}${xmasTree(735, 368, 1.12)}${fir(1010, 368, 0.86)}${snowman(1120, 372, 0.8)}${fir(1290, 376, 1.12)}${fir(1390, 396, 0.94, 1)}
  <path d="M0 430Q260 380 560 416T1080 404 1440 412V460H0z" fill="#fff" opacity=".85"/>
  </svg>`;
}
function skySVG() {
  let s = '';
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    const tw = i % 6 === 0;
    s += `<circle ${tw ? `class="fx-tw" style="animation-delay:${(r() * 3).toFixed(1)}s"` : ''} cx="${(r() * 100).toFixed(1)}%" cy="${(r() * 62).toFixed(1)}%" r="${(0.7 + r() * 1.3).toFixed(1)}" fill="#fff" opacity="${(0.35 + r() * 0.55).toFixed(2)}"/>`;
  }
  return `<svg class="fx-stars" aria-hidden="true">${s}</svg>`;
}
const MOON = `<svg class="fx-moon" viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id="fxMoonG"><stop offset=".45" stop-color="#ffeab0" stop-opacity=".55"/><stop offset="1" stop-color="#ffeab0" stop-opacity="0"/></radialGradient></defs>
  <circle cx="80" cy="80" r="80" fill="url(#fxMoonG)"/><circle cx="80" cy="80" r="42" fill="#fff0c2"/><path d="M51 111a42 42 0 0 0 66-51 46 46 0 0 1-66 51z" fill="#f3d88e"/>
  <circle cx="98" cy="56" r="6" fill="#f3d88e"/><circle cx="60" cy="54" r="4" fill="#f3d88e"/>
  <path d="M61 80q6 6 12 0M87 80q6 6 12 0" stroke="#7d5a4a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M75 91q5 5 10 0" stroke="#7d5a4a" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="59" cy="90" r="5" fill="#ffb59e" opacity=".8"/><circle cx="101" cy="90" r="5" fill="#ffb59e" opacity=".8"/></svg>`;

function lights(box) {
  const w = innerWidth; const span = w < 600 ? 130 : 230; const n = Math.max(2, Math.round(w / span)); const seg = w / n;
  const sag = w < 600 ? 13 : 24; const per = w < 600 ? 3 : 4;
  let wire = `M0 5`; let b = ''; let k = 0;
  for (let i = 0; i < n; i++) {
    wire += `Q${(i + 0.5) * seg} ${5 + sag * 2} ${(i + 1) * seg} 5`;
    for (let j = 0; j < per; j++) {
      const t = (j + 0.5) / per; const x = (i + t) * seg; const y = 5 + 4 * sag * t * (1 - t); const c = BULB[k % 4];
      b += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((0.5 - t) * -16).toFixed(1)})"><circle class="fx-tw" style="animation-delay:${((k % 4) * 0.6).toFixed(1)}s" cx="0" cy="13" r="15" fill="${c}" opacity=".28"/><rect x="-3.500" y="-1" width="7" height="7" rx="2" fill="#2c4a3b"/><path d="M0 5c6 3 7.500 9 5 13q-2 4-5 6-3-2-5-6c-2.500-4-1-10 5-13z" fill="${c}"/><path d="M-2.500 10q-1.500 3 0 6" stroke="#fff" stroke-width="1.800" stroke-linecap="round" fill="none" opacity=".8"/></g>`;
      k++;
    }
  }
  box.innerHTML = `<svg width="${w}" height="80" aria-hidden="true"><path d="${wire}" fill="none" stroke="#20392e" stroke-width="3"/>${b}</svg>`;
}

export function mountScene() {
  if (document.querySelector('.fx-scene')) return;
  const s = document.createElement('div');
  s.className = 'fx-scene';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `${skySVG()}${MOON}${sceneSVG()}<div class="fx-lights"></div>`;
  document.body.prepend(s);
  const box = s.querySelector('.fx-lights');
  lights(box);
  let t; let lw = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lw) return;
    clearTimeout(t);
    t = setTimeout(() => { lw = innerWidth; lights(box); }, 150);
  });
}
