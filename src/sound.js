// ===== Sounds: all of them are made on the spot, there are no sound files =====
const Sound = (() => {
  const KEY = 'robot-road-sound';
  let ctx = null, out = null, hiss = null, engine = null, on = true, woke = -1e9, vol = 1;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* no storage: sound stays on */ }

  function plug(c) { // everything goes through one volume knob and a limiter
    ctx = c; engine = null; out = c.createGain(); out.gain.value = 1;
    const soft = c.createDynamicsCompressor(); soft.threshold.value = -9; soft.ratio.value = 12; out.connect(soft); soft.connect(c.destination);
    hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); let q = 7; for (let i = 0; i < d.length; i++) { q = (q * 16807) % 2147483647; d[i] = q / 1073741823 - 1; }
  }
  // A browser lets a page make sounds only after a click or a key
  function wake() {
    if (!on) return;
    try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; if (!ctx) plug(new A()); if (ctx.state !== 'running') { woke = performance.now(); ctx.resume().catch(() => {}); } } catch { /* no sound on this device */ }
  }
  const live = () => on && ctx && (ctx.state === 'running' || performance.now() - woke < 600 || ctx.startRendering); // just woken: the first sound may wait a moment

  // One note: from pitch f to pitch "to" in t seconds
  function note(f, { to = f, t = 0.2, at = 0, g = 0.1, type = 'sine', rise = 0.006, cut = 0 } = {}) {
    const s = ctx.currentTime + 0.01 + at, o = ctx.createOscillator(), v = ctx.createGain(); let last = v;
    o.type = type; o.frequency.setValueAtTime(f, s); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
    v.gain.setValueAtTime(0.0001, s); v.gain.exponentialRampToValueAtTime(g * vol, s + rise); v.gain.exponentialRampToValueAtTime(0.0001, s + t);
    o.connect(v); if (cut) { last = ctx.createBiquadFilter(); last.type = 'lowpass'; last.frequency.value = cut; v.connect(last); } last.connect(out); o.start(s); o.stop(s + t + 0.03);
  }
  // A puff of noise through a filter
  function puff(f, { to = f, t = 0.2, at = 0, g = 0.1, type = 'bandpass', q = 1, rise = 0.004 } = {}) {
    const s = ctx.currentTime + 0.01 + at, b = ctx.createBufferSource(), w = ctx.createBiquadFilter(), v = ctx.createGain();
    b.buffer = hiss; b.loop = true; w.type = type; w.Q.value = q; w.frequency.setValueAtTime(f, s); w.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t);
    v.gain.setValueAtTime(0.0001, s); v.gain.exponentialRampToValueAtTime(g * vol, s + rise); v.gain.exponentialRampToValueAtTime(0.0001, s + t); b.connect(w); w.connect(v); v.connect(out); b.start(s); b.stop(s + t + 0.03);
  }
  const semi = (base, n) => base * Math.pow(2, n / 12), LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  const play = {
    // every square sounds one step higher, so you can hear the robot count
    step(n) { note(semi(523, LADDER[(n - 1) % LADDER.length]), { t: 0.22, g: 0.17, type: 'triangle' }); note(semi(1046, LADDER[(n - 1) % LADDER.length]), { t: 0.09, g: 0.05 }); },
    turn(side) { const a = side > 0 ? 260 : 420, b = side > 0 ? 420 : 260; note(a, { to: b, t: 0.36, g: 0.055, type: 'sawtooth', rise: 0.05, cut: 1300 }); note(a * 2, { to: b * 2, t: 0.3, g: 0.022, type: 'square', rise: 0.05, cut: 2200 }); puff(3200, { t: 0.03, g: 0.09 }); puff(2600, { t: 0.04, at: 0.36, g: 0.13 }); },
    // robot talk: one little beep for every letter
    talk(text, speed = 1) { const s = String(text).replace(/\s+/g, ' ').slice(0, 30), gap = 0.047 / Math.min(2, speed), ask = /\?\s*$/.test(s); [...s].forEach((c, i) => { if (/[\s.,!?'"]/.test(c)) return; const k = c.toLowerCase().charCodeAt(0) % 11, up = ask && i > s.length - 5 ? 1.35 : 1; note((330 + k * 27) * up, { to: (350 + k * 24) * up * 1.04, t: 0.062, at: i * gap, g: 0.075, type: 'square', cut: 1700 }); }); },
    ask() { note(523, { t: 0.12, g: 0.09, type: 'triangle' }); note(659, { to: 784, t: 0.2, at: 0.11, g: 0.09, type: 'triangle', rise: 0.02 }); },
    bump() { note(170, { to: 52, t: 0.24, g: 0.6 }); puff(1300, { to: 300, t: 0.12, g: 0.5, type: 'lowpass' }); note(260, { to: 640, t: 0.17, at: 0.07, g: 0.2, type: 'triangle' }); note(640, { to: 230, t: 0.32, at: 0.23, g: 0.16, type: 'triangle' }); [0.5, 0.62, 0.74].forEach((a, i) => note(1500 + i * 180, { t: 0.1, at: a, g: 0.035 })); },
    edge() { puff(2100, { to: 1500, t: 0.24, g: 0.2, q: 9 }); [0, 1, 2].forEach(i => { note(330 - i * 25, { to: 470 - i * 30, t: 0.17, at: 0.26 + i * 0.28, g: 0.1, type: 'triangle', rise: 0.03 }); note(470 - i * 30, { to: 300 - i * 25, t: 0.15, at: 0.41 + i * 0.28, g: 0.09, type: 'triangle', rise: 0.03 }); }); },
    splash() { puff(1500, { to: 280, t: 0.6, g: 0.55, q: 0.7, rise: 0.015 }); puff(3800, { to: 1200, t: 0.3, g: 0.2, q: 0.8 }); note(180, { to: 60, t: 0.28, g: 0.35 }); [0.5, 0.64, 0.75, 0.92, 1.1].forEach((a, i) => note(260 + (i * 97) % 210, { to: 620 + (i * 131) % 300, t: 0.09, at: a, g: 0.12 })); },
    gate() { for (let i = 0; i < 6; i++) puff(2600 + i * 240, { t: 0.025, at: i * 0.055, g: 0.2, q: 4 }); [1318, 1976, 2637].forEach((f, i) => note(f, { t: 0.55, at: 0.34, g: 0.06 / (i + 1) })); },
    rattle() { for (let i = 0; i < 5; i++) { puff(2400 - i * 160, { t: 0.03, at: 0.05 + i * 0.07, g: 0.17, q: 5 }); note(1180 + (i % 2) * 160, { t: 0.08, at: 0.05 + i * 0.07, g: 0.035 }); } },
    cheer() { [0, 4, 7, 12].forEach((n, i) => { note(semi(523, n), { t: 0.2, at: i * 0.085, g: 0.13, type: 'triangle' }); note(semi(1046, n), { t: 0.12, at: i * 0.085, g: 0.035, type: 'square', cut: 3000 }); }); [12, 16, 19].forEach(n => note(semi(523, n), { t: 0.55, at: 0.36, g: 0.075, type: 'triangle' })); puff(1800, { to: 700, t: 0.09, at: 0.3, g: 0.22 }); },
    charge() { note(140, { to: 880, t: 0.76, g: 0.07, type: 'sawtooth', rise: 0.3, cut: 1500 }); for (let i = 0; i < 9; i++) note(500 + i * 110, { t: 0.06, at: 0.76 * (1 - Math.pow(1 - i / 9, 1.7)), g: 0.05, type: 'triangle' }); },
    part() { [0, 4, 7, 11, 14, 16, 19, 23, 26, 28].forEach((n, i) => note(semi(392, n), { t: 0.32, at: i * 0.055, g: 0.075 })); [0, 7, 12, 16].forEach(n => note(semi(392, n), { t: 1.3, at: 0.6, g: 0.075, type: 'triangle', rise: 0.04 })); puff(6500, { to: 9000, t: 0.9, at: 0.5, g: 0.035, q: 0.7, rise: 0.2 }); },
    yes() { note(784, { t: 0.13, g: 0.12, type: 'triangle' }); note(1175, { t: 0.24, at: 0.09, g: 0.12, type: 'triangle' }); },
    no() { note(392, { to: 349, t: 0.2, g: 0.1, type: 'square', cut: 1500 }); note(311, { to: 262, t: 0.34, at: 0.17, g: 0.1, type: 'square', cut: 1300 }); },
    hop() { note(330, { to: 880, t: 0.17, g: 0.13, type: 'triangle' }); note(190, { to: 90, t: 0.1, at: 0.44, g: 0.09 }); puff(900, { t: 0.05, at: 0.44, g: 0.12, q: 0.8 }); },
    fly() { puff(300, { to: 1400, t: 2.4, g: 0.4, q: 0.5, rise: 0.5 }); note(70, { to: 260, t: 2.4, g: 0.16, type: 'sawtooth', rise: 0.4, cut: 700 }); },
    // chapters 4 to 10
    tick(k = 0) { note(k % 2 ? 1180 : 1480, { t: 0.05, g: 0.1, type: 'square', cut: 3200 }); puff(k % 2 ? 2400 : 3200, { t: 0.03, g: 0.1, q: 3 }); },
    light(c) { const up = c === 'green'; note(up ? 660 : 520, { t: 0.14, g: 0.1, type: 'triangle' }); note(up ? 990 : 390, { t: 0.26, at: 0.11, g: 0.1, type: 'triangle' }); },
    horn() { for (const f of [233, 294]) { note(f, { t: 0.2, g: 0.09, type: 'sawtooth', rise: 0.02, cut: 1500 }); note(f, { t: 0.42, at: 0.26, g: 0.09, type: 'sawtooth', rise: 0.02, cut: 1500 }); } },
    look() { note(880, { to: 1320, t: 0.1, g: 0.06, type: 'triangle' }); note(1320, { to: 1100, t: 0.09, at: 0.09, g: 0.05, type: 'triangle' }); },
    // every pin sounds one step higher
    grab(n = 1) { const f = semi(440, LADDER[(n - 1) % LADDER.length]); note(f * 0.6, { to: f * 1.5, t: 0.13, g: 0.14, type: 'triangle' }); note(f * 2, { t: 0.3, at: 0.16, g: 0.09 }); note(f * 3, { t: 0.2, at: 0.2, g: 0.04 }); puff(2600, { t: 0.04, g: 0.12, q: 2 }); },
    empty() { note(300, { to: 210, t: 0.13, g: 0.08, type: 'triangle' }); note(280, { to: 190, t: 0.16, at: 0.16, g: 0.08, type: 'triangle' }); },
    click() { puff(3000, { t: 0.025, g: 0.3, q: 2 }); puff(1900, { t: 0.03, at: 0.09, g: 0.22, q: 2 }); },
    lamp(n = 0) { puff(3000, { t: 0.025, g: 0.3, q: 2 }); if (!n) { note(420, { to: 160, t: 0.22, at: 0.04, g: 0.08, type: 'triangle' }); return; } for (let i = 0; i < 3; i++) note(3100 + i * 210, { t: 0.03, at: 0.06 + i * 0.05, g: 0.03, type: 'square' }); const f = semi(392, LADDER[(n - 1) % LADDER.length]); [1, 1.5, 2].forEach((k, i) => note(f * k, { t: 0.6, at: 0.2 + i * 0.03, g: 0.08 / (i + 1), type: 'triangle', rise: 0.02 })); },
    // Morse: one short or long beep for every letter
    radio(word) { let at = 0; for (const c of String(word || '..').slice(0, 9)) { const long = c.charCodeAt(0) % 2, t = long ? 0.1 : 0.05; note(1240, { t, at, g: 0.08, type: 'square', cut: 2600 }); at += t + 0.028; } puff(5200, { t: at + 0.05, g: 0.03, q: 0.8, rise: 0.02 }); },
    write(n = 5) { for (let i = 0; i < Math.min(14, 2 + n); i++) puff(3600 + (i * 577) % 1700, { to: 2700 + (i * 311) % 900, t: 0.045, at: i * 0.055, g: 0.1, q: 1.4, rise: 0.012 }); },
    page() { puff(1400, { to: 5200, t: 0.26, g: 0.2, q: 0.6, rise: 0.09 }); puff(900, { t: 0.05, at: 0.27, g: 0.16, q: 0.8 }); },
    shut() { note(150, { to: 80, t: 0.12, g: 0.3 }); puff(800, { to: 300, t: 0.09, g: 0.3, type: 'lowpass' }); },
    dot(n = 1) { note(semi(660, LADDER[n % LADDER.length]), { t: 0.09, g: 0.07, type: 'triangle' }); },
    pen() { note(520, { to: 1040, t: 0.14, g: 0.09 }); note(780, { to: 1560, t: 0.14, at: 0.06, g: 0.05 }); },
    key() { puff(2100, { t: 0.022, g: 0.25, q: 1.5 }); note(190, { t: 0.04, g: 0.12 }); },
  };
  // How loud each sound is, next to the others
  const LOUD = { step: 4, turn: 5, talk: 2.9, ask: 3.1, bump: 1.8, edge: 4, splash: 2, gate: 1.7, rattle: 5.5, cheer: 2.4, charge: 3.2, part: 1.7, yes: 2.4, no: 2.6, hop: 3.2, fly: 1.7, motor: 1.6, tick: 5.5, light: 2.6, horn: 2.2, look: 4.6, grab: 2.4, empty: 3, click: 6, lamp: 2.4, radio: 2.2, write: 6.5, page: 2.6, shut: 2.2, dot: 7, pen: 5, key: 6 };
  // The motor hums while the robot drives; speed is from 0 to 1
  function motor(speed) {
    if (!live()) return;
    if (!engine) {
      if (!speed) return;
      const a = ctx.createOscillator(), b = ctx.createOscillator(), w = ctx.createBiquadFilter(), v = ctx.createGain(), l = ctx.createOscillator(), lv = ctx.createGain();
      a.type = 'sawtooth'; b.type = 'triangle'; w.type = 'lowpass'; w.frequency.value = 1150; v.gain.value = 0; l.frequency.value = 21; lv.gain.value = 5; l.connect(lv); lv.connect(a.frequency); a.connect(w); b.connect(w); w.connect(v); v.connect(out); a.start(); b.start(); l.start(); engine = { a, b, v };
    }
    const n = ctx.currentTime; engine.a.frequency.setTargetAtTime(96 + speed * 88, n, 0.05); engine.b.frequency.setTargetAtTime(192 + speed * 178, n, 0.05); engine.v.gain.setTargetAtTime(speed * LOUD.motor * 0.03, n, 0.04);
  }
  if (typeof document !== 'undefined') {
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend?.().catch(() => {}); else wake(); });
  }
  return {
    get on() { return on; },
    set(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* not saved */ } if (v) { wake(); setTimeout(() => this.play('yes'), 60); } else if (ctx) { if (engine) engine.v.gain.value = 0; ctx.suspend?.().catch(() => {}); } },
    play(name, ...a) { if (live()) try { vol = LOUD[name]; play[name](...a); } catch (e) { console.warn(e); } },
    motor, names: Object.keys(play),
    // for tests: draw a sound into a buffer instead of the speakers
    async render(name, sec, ...a) { const old = [ctx, out, hiss, engine], O = new OfflineAudioContext(1, 44100 * sec, 44100); plug(O); vol = LOUD[name]; if (name === 'motor') motor(1); else play[name](...a); const b = await O.startRendering(); [ctx, out, hiss, engine] = old; return b.getChannelData(0); },
  };
})();
