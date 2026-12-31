// Tamamı WebAudio ile sentezlenen neşeli minik sesler. Asla hata fırlatmaz.
const KEY = 'tombala.muted';
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* gizli mod */ }

let ctx = null;
let master = null;
let noiseBuf = null;

function ac() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 1);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
  return ctx;
}

function env(t, vol, dur, attack = 0.005) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.02));
  g.connect(master);
  return g;
}
function tone(t, f0, f1, dur, vol, type = 'sine', attack) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(t, vol, dur, attack));
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(t, dur, vol, type, freq, q = 1, freqEnd) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  s.connect(f);
  f.connect(env(t, vol, dur, 0.003));
  s.start(t, Math.random() * 0.4, dur + 0.05);
}
function bell(t, f, dur, vol) {
  tone(t, f, f, dur, vol);
  tone(t, f * 2, f * 2, dur * 0.7, vol * 0.4);
  tone(t, f * 3.01, f * 3.01, dur * 0.4, vol * 0.22);
  tone(t, f * 5.4, f * 5.4, dur * 0.18, vol * 0.1);
}
function sleigh(t, vol = 0.12) {
  noise(t, 0.09, vol, 'bandpass', 7800, 5);
  noise(t + 0.035, 0.07, vol * 0.6, 'bandpass', 9600, 7);
  tone(t, 5200, 5200, 0.06, vol * 0.12, 'triangle');
  tone(t, 6740, 6740, 0.05, vol * 0.1, 'triangle');
}
const N = { G4: 392, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98 };

const FX = {
  click: (t) => { tone(t, 620, 880, 0.07, 0.22, 'triangle'); },
  join: (t) => { bell(t, N.G5, 0.35, 0.2); bell(t + 0.1, N.C6, 0.5, 0.2); sleigh(t + 0.1, 0.08); },
  ready: (t) => { bell(t, N.C5, 0.25, 0.2); bell(t + 0.08, N.E5, 0.25, 0.2); bell(t + 0.16, N.G5, 0.5, 0.22); },
  tick: (t) => { bell(t, N.G5, 0.3, 0.3); tone(t, 220, 160, 0.12, 0.25, 'triangle'); },
  go: (t) => {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(t + i * 0.05, f, 0.8, 0.22));
    for (let i = 0; i < 5; i++) sleigh(t + i * 0.1, 0.12);
  },
  drum: (t, ms = 800) => {
    // hızlanan küçük trampet + torbanın içinde takırdayan taşlar
    const end = ms / 1000;
    let x = 0; let gap = 0.12;
    while (x < end) {
      const k = x / end;
      tone(t + x, 170 + 60 * k, 80, 0.1, 0.16 + 0.22 * k, 'sine', 0.002);
      noise(t + x, 0.05, 0.05 + 0.07 * k, 'bandpass', 1500 + 900 * k, 1.2);
      if (Math.random() < 0.7) tone(t + x + 0.02, 900 + Math.random() * 900, 500, 0.035, 0.07, 'triangle', 0.002);
      x += gap; gap = Math.max(0.045, gap * 0.9);
    }
  },
  pop: (t) => {
    tone(t, 240, 980, 0.11, 0.5, 'sine', 0.003);
    noise(t, 0.05, 0.22, 'highpass', 2200);
    bell(t + 0.09, N.E6, 0.5, 0.14); bell(t + 0.15, N.G6, 0.6, 0.12);
  },
  land: (t) => {
    tone(t, 420, 170, 0.09, 0.4, 'triangle', 0.002);
    bell(t + 0.02, N.C6, 0.45, 0.2); bell(t + 0.09, N.E6, 0.55, 0.16);
    sleigh(t + 0.02, 0.08);
  },
  miss: (t) => { tone(t, 420, 330, 0.16, 0.16, 'triangle', 0.01); tone(t + 0.17, 330, 220, 0.26, 0.16, 'triangle', 0.01); },
  cinko: (t) => {
    [N.G4, N.C5, N.E5, N.G5].forEach((f, i) => bell(t + i * 0.11, f, 0.5, 0.26));
    [N.C6, N.E6, N.G5].forEach((f) => bell(t + 0.46, f, 1.2, 0.2));
    for (let i = 0; i < 9; i++) sleigh(t + i * 0.11, i % 2 ? 0.08 : 0.15);
  },
  tombala: (t) => {
    // "Jingle bells" nakaratı (halk ezgisi, 1857) + çıngıraklar
    const b = 0.17;
    const tune = [['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]];
    let p = 0;
    for (const [n, l] of tune) {
      bell(t + p * b, N[n], Math.max(0.35, l * b * 1.4), 0.26);
      bell(t + p * b, N[n] * 2, 0.25, 0.08);
      p += l;
    }
    for (let i = 0; i < p; i++) sleigh(t + i * b, i % 2 ? 0.08 : 0.16);
    for (let i = 0; i < p; i += 4) {
      tone(t + i * b, 131, 128, 0.3, 0.26, 'triangle');
      tone(t + (i + 2) * b, 196, 192, 0.25, 0.18, 'triangle');
    }
    const e = t + (p - 4) * b;
    [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(e + i * 0.05, f, 1.8, 0.16));
  },
  splat: (t) => { noise(t, 0.16, 0.5, 'lowpass', 1800, 1, 260); tone(t, 210, 70, 0.12, 0.4, 'sine', 0.002); noise(t + 0.06, 0.2, 0.1, 'highpass', 3000); },
  firework: (t) => {
    tone(t, 380, 1500, 0.32, 0.05, 'sine', 0.05);
    noise(t + 0.34, 0.55, 0.32, 'lowpass', 1400, 0.8, 160);
    tone(t + 0.34, 120, 45, 0.35, 0.35, 'sine', 0.003);
    for (let i = 0; i < 9; i++) noise(t + 0.45 + Math.random() * 0.5, 0.025, 0.08, 'highpass', 4200);
  },
};

let trVoice = null;
let voicesKnown = false;
function pickVoice() {
  try {
    const v = speechSynthesis.getVoices();
    voicesKnown = v.length > 0;
    const tr = v.filter((x) => /^tr\b|^tr[-_]/i.test(x.lang));
    trVoice = tr.find((x) => /google|natural|online|yelda/i.test(x.name)) || tr[0] || null;
  } catch { /* yok */ }
}
if (globalThis.speechSynthesis) {
  pickVoice();
  try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { /* eski Safari */ }
}

export const sound = {
  get muted() { return muted; },
  toggle() {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* boş ver */ }
    try { if (master) master.gain.value = muted ? 0 : 0.55; } catch { /* boş ver */ }
    try { if (muted) globalThis.speechSynthesis?.cancel(); } catch { /* boş ver */ }
    if (!muted) this.unlock();
    return muted;
  },
  /** İlk kullanıcı dokunuşunda çağır. */
  unlock() {
    try {
      const c = ac();
      if (c && c.state !== 'running') c.resume()?.catch?.(() => {});
    } catch { /* boş ver */ }
  },
  play(name, ms) {
    if (muted) return;
    try {
      const c = ac();
      if (!c || !FX[name]) return;
      if (c.state !== 'running') {
        c.resume()?.catch?.(() => {});
        // Kilitliyken biriken sesler sonradan hep birden çalmasın.
        if (name !== 'click' && name !== 'ready' && name !== 'join') return;
      }
      FX[name](c.currentTime + 0.01, ms);
    } catch { /* ses olmasa da oyun sürer */ }
  },
  say(text) {
    if (muted || !text) return;
    try {
      const s = globalThis.speechSynthesis;
      if (!s || !globalThis.SpeechSynthesisUtterance) return;
      if (!trVoice) pickVoice();
      if (!trVoice && voicesKnown) return; // Türkçe ses yoksa tuhaf aksanla okumasın
      if (s.speaking || s.pending) s.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'tr-TR';
      if (trVoice) u.voice = trVoice;
      u.rate = 1.02;
      u.pitch = 1.12;
      s.speak(u);
    } catch { /* sessiz kal */ }
  },
};
