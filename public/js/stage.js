// Torba sahnesi: yükselir, sallanır, taşı fırlatır, taşlar kartlara uçar.
import { arcFrames, burst, flyLayer } from './fx.js';
import { sound } from './sound.js';

const SACK = `<svg class="stage-svg" viewBox="0 0 200 200" aria-hidden="true">
<defs>
 <radialGradient id="stgVelvet" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#f2566a"/><stop offset=".5" stop-color="#d62f45"/><stop offset="1" stop-color="#96182f"/></radialGradient>
 <linearGradient id="stgRope" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#e09a22"/></linearGradient>
</defs>
<g class="stage-mitt stage-mitt-l"><path d="M22 132q-18-2-18 13 0 13 14 14 14 0 16-12z" fill="#1f7a4d"/><path d="M20 128l16 22" stroke="#fff" stroke-width="9" stroke-linecap="round"/></g>
<g class="stage-mitt stage-mitt-r"><path d="M178 132q18-2 18 13 0 13-14 14-14 0-16-12z" fill="#1f7a4d"/><path d="M180 128l-16 22" stroke="#fff" stroke-width="9" stroke-linecap="round"/></g>
<g class="stage-lid">
 <g fill="#e6e9f8"><circle cx="64" cy="26" r="11"/><circle cx="80" cy="19" r="12"/><circle cx="100" cy="16" r="13"/><circle cx="120" cy="19" r="12"/><circle cx="136" cy="26" r="11"/></g>
 <ellipse cx="100" cy="30" rx="42" ry="13" fill="#4a0d22"/><ellipse cx="100" cy="34" rx="33" ry="8" fill="#2c0615"/>
</g>
<path d="M58 34Q64 52 72 60 34 74 20 118 8 158 30 184 40 197 100 197T170 184Q192 158 180 118 166 74 128 60 136 52 142 34 100 52 58 34z" fill="url(#stgVelvet)"/>
<path d="M78 72Q52 88 42 118M96 74Q88 84 86 92M124 72Q148 88 158 116M110 74q6 8 7 16" stroke="#7d1228" stroke-width="4" stroke-linecap="round" fill="none" opacity=".35"/>
<path d="M36 118q8-24 26-34" stroke="#ff9aa8" stroke-width="7" stroke-linecap="round" fill="none" opacity=".65"/>
<path d="M26 172Q60 192 100 192T174 172Q168 197 100 197T26 172z" fill="#6f0f25" opacity=".45"/>
<g transform="rotate(-9 52 164)"><rect x="37" y="150" width="30" height="28" rx="5" fill="#1f7a4d"/><path d="M47 150v28M57 150v28M37 159h30M37 168h30" stroke="#4fb27f" stroke-width="3"/><rect x="37" y="150" width="30" height="28" rx="5" fill="none" stroke="#fff3d6" stroke-width="2.500" stroke-dasharray="5 4"/></g>
<g transform="rotate(10 149 160)"><path d="M149 143l5.500 11.500 12.500 1.500-9.300 8.500 2.500 12.500-11.200-6.200-11.200 6.200 2.500-12.500-9.300-8.500 12.500-1.500z" fill="#f7c04a" stroke="#fff3d6" stroke-width="2.500" stroke-linejoin="round" stroke-dasharray="5 3.500"/></g>
<path d="M69 61Q100 74 131 61" stroke="url(#stgRope)" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M75 60l5 7M87 63l5 7M100 64l5 7M112 62l5 7M122 59l4 6" stroke="#b87414" stroke-width="2.200" stroke-linecap="round"/>
<g fill="none" stroke="url(#stgRope)" stroke-width="5.500" stroke-linecap="round"><path d="M100 70q-22-10-20 5 4 9 20-5zM100 70q22-10 20 5-4 9-20-5z"/><path d="M98 72q-4 10-9 14M102 72q4 10 9 14"/></g><circle cx="88" cy="89" r="5" fill="#f7c04a"/><circle cx="112" cy="89" r="5" fill="#f7c04a"/><circle cx="100" cy="71" r="6" fill="#ffd976"/>
<g class="stage-trim" fill="#fff"><circle cx="58" cy="36" r="12"/><circle cx="73" cy="41" r="13"/><circle cx="91" cy="43" r="14"/><circle cx="110" cy="43" r="14"/><circle cx="128" cy="41" r="13"/><circle cx="142" cy="36" r="12"/><path d="M62 46q8 8 18 5M88 54q12 4 22-1M122 51q9 0 14-5" stroke="#d5def5" stroke-width="3.500" stroke-linecap="round" fill="none"/></g>
<g class="stage-face">
 <ellipse cx="56" cy="129" rx="11" ry="7" fill="#ff9fb0" opacity=".85"/><ellipse cx="144" cy="129" rx="11" ry="7" fill="#ff9fb0" opacity=".85"/>
 <g class="stage-f stage-f-idle"><g class="stage-blink"><ellipse cx="74" cy="115" rx="9.500" ry="12" fill="#3a1020"/><circle cx="77.500" cy="110" r="4" fill="#fff"/><circle cx="71" cy="120" r="2" fill="#fff"/><ellipse cx="126" cy="115" rx="9.500" ry="12" fill="#3a1020"/><circle cx="129.500" cy="110" r="4" fill="#fff"/><circle cx="123" cy="120" r="2" fill="#fff"/></g><path d="M90 128q5 7 10 0 5 7 10 0" stroke="#3a1020" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>
 <g class="stage-f stage-f-squeeze" stroke="#3a1020" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M65 106l16 9-16 9M135 106l-16 9 16 9"/><path d="M88 134q4-6 8 0t8 0 8 0"/></g>
 <g class="stage-f stage-f-wow"><ellipse cx="74" cy="114" rx="11" ry="13.500" fill="#3a1020"/><circle cx="78" cy="108" r="5" fill="#fff"/><circle cx="70" cy="120" r="2.500" fill="#fff"/><ellipse cx="126" cy="114" rx="11" ry="13.500" fill="#3a1020"/><circle cx="130" cy="108" r="5" fill="#fff"/><circle cx="122" cy="120" r="2.500" fill="#fff"/><ellipse cx="100" cy="135" rx="7" ry="9" fill="#5a0f22"/><ellipse cx="100" cy="139" rx="4.500" ry="4" fill="#ff7f93"/></g>
 <g class="stage-f stage-f-happy"><path d="M64 118q10-15 20 0M116 118q10-15 20 0" stroke="#3a1020" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M87 126h26q-1 16-13 16t-13-16z" fill="#5a0f22"/><path d="M92 138q8-7 16 0-3 4-8 4t-8-4z" fill="#ff7f93"/></g>
 <g class="stage-f stage-f-sad"><ellipse cx="74" cy="117" rx="8.500" ry="10" fill="#3a1020"/><circle cx="77" cy="113" r="3.500" fill="#fff"/><ellipse cx="126" cy="117" rx="8.500" ry="10" fill="#3a1020"/><circle cx="129" cy="113" r="3.500" fill="#fff"/><path d="M62 102l12-5M138 102l-12-5" stroke="#3a1020" stroke-width="4" stroke-linecap="round"/><path d="M92 135q8-7 16 0" stroke="#3a1020" stroke-width="4" stroke-linecap="round" fill="none"/></g>
</g></svg>`;

const GIFTS = `<svg class="stage-gifts" viewBox="0 0 120 90" aria-hidden="true"><rect x="8" y="36" width="58" height="48" rx="6" fill="#2f9a62"/><rect x="4" y="28" width="66" height="15" rx="5" fill="#3cb375"/><path d="M37 28v56" stroke="#fff3d6" stroke-width="9"/><path d="M37 27q-22-24-24-9 0 10 24 9 24 1 24-9-2-15-24 9z" fill="none" stroke="#fff3d6" stroke-width="6" stroke-linejoin="round"/><rect x="70" y="50" width="42" height="35" rx="5" fill="#7a55c7"/><rect x="67" y="44" width="48" height="12" rx="4" fill="#9270dd"/><path d="M91 44v41" stroke="#f7c04a" stroke-width="7"/><path d="M91 43q-16-17-17-6 0 7 17 6 17 1 17-6-1-11-17 6z" fill="none" stroke="#f7c04a" stroke-width="4.500" stroke-linejoin="round"/></svg>`;
const CANES = `<svg class="stage-canes" viewBox="0 0 110 100" aria-hidden="true"><g fill="none" stroke-linecap="round"><path id="stgCane" d="M44 94 30 34Q26 12 44 10t20 18" stroke="#fff" stroke-width="13"/><path d="M44 94 30 34Q26 12 44 10t20 18" stroke="#d62f45" stroke-width="13" stroke-dasharray="9 12" stroke-linecap="butt"/><path d="M60 94 78 44Q84 26 97 32t8 22" stroke="#fff" stroke-width="10"/><path d="M60 94 78 44Q84 26 97 32t8 22" stroke="#1f7a4d" stroke-width="10" stroke-dasharray="7 10" stroke-linecap="butt"/></g><path d="M52 70q-20-14-20 0t20 4q20 10 20-4t-20 0z" fill="#f7c04a"/><circle cx="52" cy="72" r="5" fill="#e09a22"/></svg>`;
const DRIFT = `<svg class="stage-drift" viewBox="0 0 600 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 66Q50 40 120 34T250 18Q300 8 356 20T480 34 600 66Q596 80 560 80H40Q4 80 0 66z" fill="#fff"/><path d="M0 66Q80 58 160 62T330 54 480 62 600 66Q596 80 560 80H40Q4 80 0 66z" fill="#dbe6ff"/></svg>`;

const UNDER = new Set([6, 9, 66, 68, 86, 89]);
function makeBall(n, size) {
  const b = document.createElement('div');
  b.className = 'fx-ball';
  b.style.width = b.style.height = `${size}px`;
  b.style.fontSize = `${size}px`;
  b.innerHTML = `<i class="fx-ball-ring"></i><i class="fx-ball-face"></i><b${UNDER.has(n) ? ' class="fx-under"' : ''}>${n}</b>`;
  return b;
}

export function mountStage(container) {
  container.classList.add('stage-host');
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const root = document.createElement('div');
  root.className = 'stage-root';
  root.dataset.face = 'idle';
  root.innerHTML = `<div class="stage-glow"></div>${GIFTS}${CANES}
    <div class="stage-clip"><div class="stage-sack"><div class="stage-breathe">${SACK}</div></div></div>
    ${DRIFT}<div class="stage-count" hidden></div><div class="stage-say" role="status"></div><div class="stage-big" aria-live="assertive"></div>`;
  container.appendChild(root);
  const $ = (c) => root.querySelector(c);
  const sack = $('.stage-sack'); const lid = $('.stage-lid'); const say = $('.stage-say'); const count = $('.stage-count'); const big = $('.stage-big');
  let run = null;

  const face = (f) => { root.dataset.face = f; };

  /** Zamanlayıcı tabanlı koşu: animasyon olayları gelmese de mutlaka biter. */
  function begin(total) {
    run?.finish();
    const timers = []; const nodes = []; const anims = [];
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    const me = {
      promise,
      at(ms, fn) { timers.push(setTimeout(() => { if (run !== me) return; try { fn(); } catch (e) { console.warn('stage', e); } }, ms)); },
      anim(el, frames, opts) { try { const a = el.animate(frames, opts); anims.push(a); return a; } catch { return null; } },
      node(el) { nodes.push(el); flyLayer().appendChild(el); return el; },
      finish() {
        if (run !== me) return;
        run = null;
        timers.forEach(clearTimeout);
        anims.forEach((a) => { try { a.cancel(); } catch { /* bitti */ } });
        nodes.forEach((x) => x.remove());
        root.classList.remove('stage-busy');
        big.textContent = '';
        face('idle');
        resolve();
      },
    };
    run = me;
    root.classList.add('stage-busy');
    timers.push(setTimeout(() => { me.natural = true; me.finish(); }, total));
    return me;
  }

  /* Taş torbadan çıkar ve herkes yerleştirene kadar torbanın üstünde bekler. */
  let held = null; let dropCb = null;
  const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const pose = (x, y, s = 1, rot = 0) => `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${rot}deg) scale(${s})`;
  function spot() {
    const b = root.getBoundingClientRect();
    const size = Math.round(Math.min(132, Math.max(84, b.height * 0.45)));
    return { size, cx: b.left + b.width / 2, my: b.top + b.height * 0.3, x: b.left + b.width / 2, y: Math.min(innerHeight - size * 0.6, Math.max(size / 2 + 6, b.top + b.height * 0.24)) };
  }
  function settle() {
    if (!held || held.drag) return;
    const p = spot();
    held.x = p.x; held.y = p.y;
    held.ball.style.transform = pose(p.x, p.y);
    held.rays.style.transform = pose(p.x, p.y);
  }
  addEventListener('resize', settle);
  addEventListener('scroll', settle, { passive: true });

  function holdBall(n, d = 0) {
    clearBall(true);
    const p = spot();
    const rays = document.createElement('div');
    rays.className = 'fx-rays stage-rays-hold';
    rays.style.width = rays.style.height = `${p.size * 2.2}px`;
    const ball = makeBall(n, p.size);
    ball.classList.add('fx-ball-main', 'stage-held');
    flyLayer().append(rays, ball);
    held = { n, ball, rays, size: p.size, x: p.x, y: p.y, drag: null };
    settle();
    if (d) {
      const k = (x, y, s, rot, offset, easing = 'ease-out') => ({ transform: pose(x, y, s, rot), offset, easing });
      try {
        ball.animate([k(p.cx, p.my, 0.3, -50, 0, 'cubic-bezier(.2,.8,.4,1)'), k(p.cx + p.size * 0.3, Math.max(p.size * 0.45, p.y - p.size * 0.42), 1.05, 16, 0.4, 'ease-in-out'), k(p.cx, p.y + p.size * 0.05, 1.18, -5, 0.72), k(p.x, p.y, 1, 0, 1)], { duration: d });
        rays.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: d });
      } catch { /* animasyonsuz da olur */ }
    }
    ball.addEventListener('pointerdown', (e) => {
      if (!held || held.ball !== ball) return;
      e.preventDefault();
      held.drag = { id: e.pointerId };
      try { ball.setPointerCapture(e.pointerId); } catch { /* olsun */ }
      ball.classList.add('stage-dragging');
    });
    ball.addEventListener('pointermove', (e) => {
      if (held?.drag?.id !== e.pointerId) return;
      ball.style.transform = pose(e.clientX, e.clientY - (e.pointerType === 'touch' ? 30 : 0), 0.62);
    });
    const end = (e) => {
      if (held?.drag?.id !== e.pointerId) return;
      held.drag = null;
      ball.classList.remove('stage-dragging');
      ball.style.pointerEvents = 'none';
      const under = document.elementFromPoint(e.clientX, e.clientY - (e.pointerType === 'touch' ? 30 : 0));
      ball.style.pointerEvents = '';
      settle();
      if (e.type === 'pointerup') dropCb?.(under);
    };
    ball.addEventListener('pointerup', end);
    ball.addEventListener('pointercancel', end);
  }

  function clearBall(now = false) {
    if (!held) return;
    const { ball, rays, x, y } = held;
    held = null;
    rays.remove();
    ball.style.pointerEvents = 'none';
    if (now || document.hidden) { ball.remove(); return; }
    try { ball.animate([{ transform: pose(x, y), opacity: 1 }, { transform: pose(x, y + 90, 0.2, 180), opacity: 0 }], { duration: 320, easing: 'ease-in', fill: 'both' }); } catch { /* boş ver */ }
    setTimeout(() => ball.remove(), 330);
  }

  /** Bekleyen taşın bir kopyası oyuncunun koyduğu kutuya uçar. */
  function flyTo(el, color, n, fromEl) {
    return new Promise((done) => {
      const q = el?.isConnected ? el.getBoundingClientRect() : null;
      if (!q || !q.width || document.hidden) return done();
      const f = fromEl?.isConnected ? fromEl.getBoundingClientRect() : null;
      const p = f?.width ? { x: f.left + f.width / 2, y: f.top + f.height / 2, size: spot().size } : held?.n === n ? held : spot();
      const e = Math.min(q.width, q.height);
      const pad = Math.max(10, Math.min(e / 2, 24));
      const g = { x: Math.min(innerWidth - pad, Math.max(pad, q.left + q.width / 2)), y: Math.min(innerHeight - pad, Math.max(pad, q.top + q.height / 2)) };
      const c = makeBall(n, p.size);
      c.style.setProperty('--ring', color?.main || '#f7c04a');
      c.classList.add('fx-ball-fly');
      flyLayer().appendChild(c);
      const from = { x: p.x, y: p.y };
      const dur = calm() ? 260 : 520;
      try { c.animate(arcFrames(from, g, { lift: 30 + Math.hypot(g.x - from.x, g.y - from.y) * 0.16, s0: f?.width ? f.width / p.size : 0.8, s1: e / p.size, spin: g.x < from.x ? -360 : 360, hump: 0.25 }), { duration: dur, fill: 'both' }); } catch { /* boş ver */ }
      setTimeout(() => {
        c.remove();
        sound.play('land');
        burst(g.x, g.y, { colors: [color?.main || '#f7c04a', color?.light || '#fff3c4', '#f7c04a', '#ffffff'], count: 14, speed: 150 + e * 1.5, size: 6, life: 0.6 });
        done();
      }, dur);
    });
  }

  function playDraw({ n, animMs = 2400 } = {}) {
    const T = Math.max(600, Number(animMs) || 2400);
    clearBall(true);
    const r = begin(T);
    try {
      const k0 = calm() ? 0.4 : 1;
      const S = (y, sx, sy, rot, offset, easing = 'ease-in-out') => ({ transform: `translateY(${y}%) rotate(${rot}deg) scale(${sx},${sy})`, offset, easing });
      const fr = [S(0, 1, 1, 0, 0), S(5, 1.08, 0.9, 0, 0.06, 'cubic-bezier(.3,1.4,.5,1)'), S(-35, 1.14, 1.18, 0, 0.22)];
      for (let i = 0; i < 8; i++) {
        const k = i / 7; const a = (4 + 6 * k) * (i % 2 ? 1 : -1) * k0;
        fr.push(S(-35 + (i % 2 ? 2 : -2), 1.15 + 0.05 * k, 1.15 + 0.03 * k, a, 0.25 + 0.25 * k));
      }
      fr.push(S(-24, 1.32, 0.98, 0, 0.54, 'ease-out'), S(-28, 1.04, 1.32, 0, 0.58), S(3, 1.12, 0.96, 0, 0.72), S(-3, 1.02, 1.04, 0, 0.85), S(0, 1, 1, 0, 1));
      r.anim(sack, fr, { duration: T });
      r.anim(lid, [{ transform: 'scale(.92,.62)', offset: 0 }, { transform: 'scale(.92,.62)', offset: 0.5 }, { transform: 'scale(1.08,1.25)', offset: 0.57 }, { transform: 'scale(.92,.62)', offset: 1 }], { duration: T });
      r.at(0.1 * T, () => face('squeeze'));
      r.at(0.22 * T, () => sound.play('drum', 0.3 * T));
      r.at(0.55 * T, () => {
        const p = spot();
        face('wow');
        sound.play('pop');
        burst(p.cx, p.my, { count: 26, speed: 380, size: 10, colors: ['#f7c04a', '#fff3c4', '#ffffff', '#ff8fb1'], life: 0.8 });
        holdBall(n, 0.43 * T);
      });
    } catch (e) { console.warn('stage', e); }
    return r.promise.then(() => { if (r.natural && held?.n !== n) holdBall(n); });
  }

  function countdown(ms = 3000) {
    const T = Math.max(300, Number(ms) || 3000);
    const r = begin(T);
    const steps = T < 900 ? [['Başla!', 1]] : [['Hazır ol!', 0.25], ['3', 0.18], ['2', 0.18], ['1', 0.18], ['Başla!', 0.21]];
    let acc = 0;
    for (const [txt, part] of steps) {
      const d = part * T;
      r.at(acc * T, () => {
        const go = txt === 'Başla!'; const num = txt.length === 1;
        big.textContent = txt;
        big.classList.toggle('stage-big-num', num);
        face(go ? 'happy' : num ? 'squeeze' : 'wow');
        sound.play(go ? 'go' : 'tick');
        r.anim(big, [{ transform: 'scale(.3) rotate(-10deg)', opacity: 0, offset: 0 }, { transform: 'scale(1.18) rotate(3deg)', opacity: 1, offset: 0.25 }, { transform: 'scale(1) rotate(-2deg)', opacity: 1, offset: 0.42 }, { transform: 'scale(1.03) rotate(-2deg)', opacity: 1, offset: 0.84 }, { transform: 'scale(1.4) rotate(0)', opacity: 0, offset: 1 }], { duration: d, fill: 'both', easing: 'ease-out' });
        r.anim(sack, [{ transform: 'none' }, { transform: 'translateY(4%) scale(1.08,.9)', offset: 0.15 }, { transform: `translateY(${go ? -26 : -11}%) scale(.98,1.08)`, offset: 0.45 }, { transform: 'none' }], { duration: d, easing: 'ease-in-out' });
        if (go) {
          const b = root.getBoundingClientRect();
          burst(b.left + b.width / 2, b.top + b.height * 0.45, { count: 34, speed: 460, size: 10, life: 1 });
        }
      });
      acc += part;
    }
    return r.promise;
  }

  return {
    playDraw,
    holdBall,
    clearBall,
    flyTo,
    onDrop(fn) { dropCb = fn; },
    mood(f) { if (!run) face(f); },
    countdown,
    setIdle(text) {
      say.textContent = text || '';
      say.classList.toggle('stage-say-on', !!text);
    },
    setCount(drawn) {
      const left = Math.max(0, 90 - (Number(drawn) || 0));
      count.hidden = false;
      count.textContent = left ? `Torbada ${left} taş` : 'Torba boşaldı!';
    },
    reset() {
      run?.finish();
      clearBall(true);
      face('idle');
      this.setIdle('');
      this.setCount(0);
    },
  };
}
