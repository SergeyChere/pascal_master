// ===== What every stage can do: small animations, driving, the speech bubble =====
// Two stages share this: Stage3D (three.js) and StageFlat (a simple picture, for devices without 3D).
const boing = k => k === 1 ? 1 : 1 - Math.pow(2, -9 * k) * Math.cos(k * 9.4); // runs past the end and comes back, like a spring

class StageBase {
  constructor() {
    this.el = document.createElement('div'); this.el.className = 'stage-in'; this.el.stage = this; // the tests look for it here
    this.bubble = document.createElement('div'); this.bubble.className = 'say'; this.bubble.hidden = true; this.bubble.setAttribute('aria-live', 'polite');
    this.moves = []; this.speed = 1; this.got = new Set(); this.last = 0; this.era = 0; this.streak = 0; this.phrase = 0; this.chat = 0; this.rest = 0; this.pad = 0;
    this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (window.IntersectionObserver) new IntersectionObserver(e => { this.away = !e[e.length - 1].isIntersecting; }).observe(this.el); // out of sight: no need to draw
    const loop = t => { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016); this.last = t; if (this.el.isConnected) { this.stepMoves(dt); this.frame(dt, t / 1000); this.placeBubble(); } };
    requestAnimationFrame(loop);
  }
  // A message covers the lower part of the stage: the road moves up into the free part
  room(px) { px = Math.min(px, this.el.clientHeight * 0.6); if (Math.abs(px - this.pad) < 1) return; this.pad = px; if (this.framing) this.frameOn(...this.framing); }
  attach(host) { host.prepend(this.el); this.el.append(this.bubble); this.resize?.(); }
  tween(ms, fn, ease = k => k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)) {
    return new Promise(done => this.moves.push({ t: 0, ms: Math.max(1, ms), fn, ease, done }));
  }
  wait(ms) { return this.tween(ms, this.nothing); }
  nothing() {}
  stepMoves(dt) {
    this.chat -= dt * 1000 * this.speed; this.talking = this.chat > 0;
    this.rest = this.talking || this.listening || this.moves.some(m => m.fn !== this.nothing) ? 0 : this.rest + dt; // how long he has done nothing
    for (const m of [...this.moves]) { m.t += dt * 1000 * this.speed; const k = Math.min(1, m.t / m.ms); m.fn(m.ease(k), k); if (k === 1) { this.moves.splice(this.moves.indexOf(m), 1); m.done(); } }
  }
  // Jump to the end of everything that is moving. A long move that was waiting sees a new era and stops
  settle() { this.era++; this.quiet = true; for (const m of this.moves.splice(0)) { m.fn(m.ease(1), 1); m.done(); } this.quiet = false; Sound.motor(0); }
  sound(name, ...a) { if (!this.quiet) Sound.play(name, ...a); }
  // Building a desk of the sandbox: while there is a hand, the finger puts things on the squares and does not turn the desk.
  // hand: { holds(letter): can the finger take this thing?, down(square), move(square), up() }
  grip(el) {
    let on = null; const near = p => p && this.square(Math.round(p.x), Math.round(p.z));
    el.addEventListener('pointerdown', e => {
      if (!this.hand || e.button > 0) return; el.setPointerCapture(e.pointerId); const c = this.taken(e.clientX, e.clientY) || near(on = this.groundAt(e.clientX, e.clientY)); on = on || c; this.point(c); this.hand.down(c);
    });
    el.addEventListener('pointermove', e => {
      if (!this.hand) return; const p = this.groundAt(e.clientX, e.clientY); if (!on || !p) { this.point(on || e.pointerType === 'touch' ? null : this.taken(e.clientX, e.clientY) || near(p)); return; }
      const n = Math.ceil(Math.hypot(p.x - on.x, p.z - on.z) * 8), a = on; for (let i = 1; i <= n; i++) { const c = near({ x: a.x + (p.x - a.x) * i / n, z: a.z + (p.z - a.z) * i / n }); if (c) this.hand.move(c); } // a quick finger jumps over squares
      on = p; this.point(near(p));
    });
    const off = e => { if (!this.hand) return; if (on) this.hand.up(); on = null; if (e.pointerType === 'touch') this.point(null); }; el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', () => { if (this.hand && !on) this.point(null); });
  }
  square(x, z) { const l = this.here; return z >= 0 && z < l.map.length && x >= 0 && x < l.w ? { x, z } : null; }
  // A high thing covers the square behind it. If the finger touches its picture, the finger means the thing
  taken(X, Y) {
    for (let h = 1.45; h > 0.05; h -= 0.1) { const p = this.groundAt(X, Y, h), q = p && this.square(Math.round(p.x), Math.round(p.z)), c = q && this.here.map[q.z][q.x]; if (c && (this.high[c] || 0) >= h && Math.hypot(p.x - q.x, p.z - q.z) < 0.42 && this.hand.holds(c)) return q; }
    return null;
  }
  // The child has changed the desk: only the new squares are drawn again
  change(map, dir) {
    const l = this.here, old = l.map, turned = l.dirIndex !== DIRS[dir]; l.map = map; l.dirIndex = DIRS[dir];
    const all = []; map.forEach((r, z) => [...r].forEach((c, x) => { if (c !== old[z][x]) all.push({ x, z, c }); if (c === 'S') l.start = { x, z }; }));
    this.redraw(l, all); if (turned || all.some(q => q.c === 'S')) { this.put(l.start.x, l.start.z, l.dirIndex); this.nudge(); }
  }

  // Shows what World.act answered. The robot does one thing after another
  show(a) {
    if (a.turn) { this.streak = 0; this.seen = null; return this.turn(a); }
    if (a.path) { this.seen = null; return this.go(a); }
    if (a.dot) return this.dot(a.dot);
    if (a.clear) return this.clear();
    if (a.pen) return this.pen(a.pen);
    if (a.wait !== undefined) return this.stand(a.wait);
    if (a.grab !== undefined) return this.grab(a);
    if (a.press !== undefined) return this.press(a);
    if (a.fly) return this.fly();
    return this.wait(1);
  }

  // How long a dot of the big screen takes. In the sandbox a long picture gets faster and faster
  pace(few) {
    const l = this.here, n = ++l.kit.drawn; if (!l.desk) return this.wait(few ? 170 : 34);
    if (l.quick ? n % 24 === 0 : n < 24 || n % (n < 120 ? 1 : n < 400 ? 4 : 12) === 0) return this.wait(l.quick || n >= 24 ? 1 : 45);
  }
  // In a quick program too many sounds one after another are only noise. True: now it is time for one
  calmly(gap) { const t = performance.now(); if (this.here.desk && t - (this.heard || 0) < gap) return false; this.heard = t; return true; }

  // One smooth drive of d squares: speeds up, rolls and, if nothing is in the way, slows down
  async drive(d, brake, move, step) {
    const V = 1 / 400, A = Math.min(240, d * 400), B = brake ? A : 0, all = d / V + (A + B) / 2; let seen = 0;
    await this.tween(all, k => {
      const t = k * all, left = all - t, s = k === 1 ? d : t < A ? V * t * t / (2 * A) : left < B ? d - V * left * left / (2 * B) : V * (t - A / 2);
      while (seen + 0.5 <= s && seen < d) step(++seen);
      move(s); if (!this.quiet) Sound.motor(t < A ? t / A : left < B ? left / B : 1);
    }, k => k);
    Sound.motor(0);
  }
  async go(res) {
    const era = this.era, path = res.path.map(s => ({ ...s, x: s.x + this.offset.x, z: s.z + this.offset.z })), ink = res.stop === 'ink'; let i = 0, n = this.streak; // go(1); go(1); on a straight road: he counts on
    while (i < path.length) { // a gate cuts the road into two drives
      if (path[i].gate) { await this.openGate(path[i].x, path[i].z); if (era !== this.era) return; }
      let j = i + 1; while (j < path.length && !path[j].gate) j++;
      const last = j === path.length, from = this.spot(), to = path[j - 1], d = j - i, way = [(to.x - from.x) / d, (to.z - from.z) / d], first = i, base = n;
      await this.drive(ink && last ? d - 0.55 : d, !(last && res.stop), s => this.moveTo(from.x + way[0] * s, from.z + way[1] * s), k => { const q = path[first + k - 1]; this.mark(base + k, q.x, q.z); this.sound('step', base + k); });
      if (era !== this.era) return;
      n += d; this.streak = n; i = j;
    }
    if (res.stop) await this.crash(res.stop, path.length > 0);
  }

  // Says a phrase and waits until it is read. False: another phrase came in between
  async say(text, hold = 500 + Math.min(1700, String(text).length * 45), mute = false) {
    const me = ++this.phrase, on = !!String(text).trim();
    this.bubble.textContent = text; this.bubble.hidden = !on; this.chat = on ? Math.min(hold, 300 + String(text).length * 50) : 0;
    if (on) { this.bubble.classList.remove('pop'); void this.bubble.offsetWidth; this.bubble.classList.add('pop'); this.nod?.(); if (!mute) this.sound('talk', text, this.speed); }
    await this.wait(hold); return me === this.phrase;
  }
  hush() { this.phrase++; this.bubble.hidden = true; this.chat = 0; }
  // The robot waits for an answer
  listen(on) { this.listening = on; if (on) this.sound('ask'); }

  // Puts several maps one after another, so that they make one long road
  layout() {
    let prev = null;
    for (const l of this.levels) {
      const find = q => { for (let z = 0; z < l.map.length; z++) { const x = l.map[z].search(q); if (x >= 0) return { x, z }; } };
      l.start = find(/S/); l.w = Math.max(...l.map.map(r => r.length)); l.end = find(/[EF]/) || { x: l.map[l.start.z].length - 1, z: l.start.z }; l.dirIndex = DIRS[l.dir || 'E'];
      l.kit = { pins: new Map(), lamps: new Map(), things: new Map(), lights: new Map(), pages: {}, page: null, drawn: 0 }; // what stands there and can move
      l.offset = prev ? { x: prev.offset.x + prev.end.x + 2 - l.start.x, z: prev.offset.z + prev.end.z - l.start.z } : l.from || { x: 0, z: 0 };
      prev = l;
    }
  }
  // Above the robot; if there is no room above, beside him. Never over the buttons in the corner
  placeBubble() {
    if (this.bubble.hidden) return;
    const b = this.bubble, p = this.headOnScreen(), W = this.el.clientWidth, side = p.tall * 0.36 + 16, knobs = (this.el.parentNode.querySelector('.knobs')?.offsetWidth || 0) + 16, wide = px => { const v = px ? `${Math.floor(px)}px` : ''; if (b.style.maxWidth !== v) b.style.maxWidth = v; };
    let x, y = p.y - b.offsetHeight - 14, way = '';
    if (y < 4) {
      const low = p.y + p.tall * 0.24 > 130, right = W - p.x - side - (low ? 8 : knobs), left = p.x - side - 8;
      if (right >= 110 || left >= 110) { way = right >= 110 ? 'beside' : 'before'; wide(way === 'beside' ? right : left); x = way === 'beside' ? p.x + side : p.x - side - b.offsetWidth; y = Math.max(8, p.y + p.tall * 0.24 - b.offsetHeight / 2); }
    }
    if (!way) { wide(0); y = Math.max(8, p.y - b.offsetHeight - 14); x = Math.max(8, Math.min(W - b.offsetWidth - (y < 60 && b.offsetWidth < W - knobs - 8 ? knobs : 8), p.x - b.offsetWidth / 2)); }
    this.bubble.classList.toggle('beside', way === 'beside'); this.bubble.classList.toggle('before', way === 'before');
    this.bubble.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    this.bubble.style.setProperty('--tail', Math.max(18, Math.min(b.offsetWidth - 18, p.x - x)).toFixed(1) + 'px');
  }
}
