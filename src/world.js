// ===== The desk: a small map the robot drives on =====
// Map letters, roads: S start, F flag, E way out, . road, = ruler bridge, G gate, L traffic light, A arrow sign, o a pin to grab, p road with a pin next to it
// In the way: # eraser, X toy brick, ~ ink. Beside the road: l lamp, t a thing to look at. Space = no road (next to a bridge it is ink)
// Only in the sandbox: < and > squares with an arrow, 1 to 6 things by their number
// A level can also have: lights (a color for every second, the last one stays; round: they begin again), arrow, signal (words of the radio tower),
// secret (opens the gate), things (names for the letters t), files, screen, picture (what must shine on the screen), units (toolboxes)
const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1], DIRS = { E: 0, S: 1, W: 2, N: 3 };
const THINGS = ['flower', 'dice', 'leaf', 'coin', 'candy', 'button'];

class World {
  constructor(level) {
    this.level = level; this.rows = level.map;
    this.w = Math.max(...this.rows.map(r => r.length)); this.h = this.rows.length;
    this.each((c, x, z) => { if (c === 'S') this.start = { x, z }; if (c === 'F' || c === 'E') this.goal = { x, z }; });
    this.reset();
  }
  each(fn) { this.rows.forEach((r, z) => [...r].forEach((c, x) => fn(c, x, z))); }
  reset() {
    Object.assign(this, { x: this.start.x, z: this.start.z, dir: DIRS[this.level.dir || 'E'], out: '', heard: [], keys: [], log: [], stop: null, steps: 0, clock: 0, sent: 0, pen: 'yellow', dots: new Map(), flew: null, unit: null });
    this.pins = new Set(); this.lamps = new Map(); this.things = new Map(); this.files = { ...this.level.files };
    this.each((c, x, z) => { const k = `${x},${z}`; if (c === 'o') this.pins.add(k); if (c === 'l') this.lamps.set(k, false); if (c === 't') this.things.set(k, (this.level.things || [])[this.things.size] || 'stone'); if (THINGS[c - 1]) this.things.set(k, THINGS[c - 1]); });
  }
  tile(x, z) { return (this.rows[z] || '')[x] || ' '; }
  get atGoal() { return !this.goal || (this.x === this.goal.x && this.z === this.goal.z); }
  get lines() { return this.out.split('\n').map(s => s.trimEnd()).filter(s => s.trim()); }
  get dark() { return [...this.lamps.values()].filter(on => !on).length; }
  // The traffic light changes with time: wait(1) is one second, and every look takes a moment too
  get light() { const l = this.level.lights || ['green'], n = Math.floor(this.clock); return l[this.level.round ? n % l.length : Math.min(n, l.length - 1)]; }
  hear(text) { this.heard.push(text); }
  // The gate opens for a secret message, or when the robot has said everything he was told
  get open() {
    const flat = s => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
    if (this.level.secret) return flat(this.out).includes(flat(this.level.secret));
    return this.heard.length >= 2 && this.heard.every(a => a.trim() && this.out.toLowerCase().includes(a.trim().toLowerCase()));
  }
  // Why he cannot drive to this square; null: he can
  wall(x, z) {
    const c = this.tile(x, z);
    return ' lt123456'.includes(c) ? 'edge' : c === '#' ? 'eraser' : c === 'X' ? 'brick' : c === '~' ? 'ink' : c === 'G' && !this.open ? 'gate' : c === 'L' && this.light === 'red' ? 'red' : null;
  }
  // What the robot sees or hears when the program asks
  sense(name) {
    if (name === 'light') { const v = this.light; this.clock += 0.25; if (this.level.round && v === 'green' && this.light !== v) this.clock -= 0.25; return v; } // green that he has seen stays green until he waits
    if (name === 'arrow') return { '<': 'left', '>': 'right' }[this.tile(this.x, this.z)] || this.level.arrow || 'none';
    if (name === 'signal') return (this.level.signal || [])[this.sent++] || '';
    if (name === 'cango') { const w = this.wall(this.x + DX[this.dir], this.z + DZ[this.dir]); return !w || w === 'red'; }
    const t = this.beside(); return t ? this.things.get(`${t.x},${t.z}`) : 'nothing'; // look
  }
  beside() { for (const d of [0, 3, 1, 2]) { const k = (this.dir + d) % 4, x = this.x + DX[k], z = this.z + DZ[k]; if (this.things.has(`${x},${z}`)) return { x, z }; } return null; }
  // One robot event -> what happened, so that the stage can show it
  act(e) {
    if (e.out !== undefined) { this.out += e.out; if (e.out.trim()) this.log.push('say'); return { say: e.out }; }
    if (e.act === 'turnleft') { this.dir = (this.dir + 3) % 4; this.log.push('turn'); return { dir: this.dir, turn: -1 }; }
    if (e.act === 'turnright') { this.dir = (this.dir + 1) % 4; this.log.push('turn'); return { dir: this.dir, turn: 1 }; }
    if (e.act === 'wait') { this.clock += Math.max(0, e.n); this.log.push('wait'); return { wait: Math.max(0, Math.min(10, e.n)) }; }
    if (e.act === 'color') { this.pen = e.c; return { pen: e.c }; }
    if (e.act === 'pixel') { this.dots.set(`${e.x},${e.y}`, this.pen); this.log.push('dot'); return { dot: { x: e.x, y: e.y, c: this.pen } }; }
    if (e.act === 'clrscr') { this.dots.clear(); return { clear: true }; }
    if (e.act === 'fly') { this.flew = { said: this.lines.length }; this.log.push('fly'); return { fly: true }; }
    if (e.act === 'grab') { const k = `${this.x},${this.z}`, got = this.pins.delete(k); this.log.push('grab'); return { grab: got, x: this.x, z: this.z, left: this.pins.size }; }
    if (e.act === 'press') {
      const x = this.x + DX[this.dir], z = this.z + DZ[this.dir], k = `${x},${z}`, lamp = this.lamps.has(k); this.log.push('press');
      if (lamp) this.lamps.set(k, !this.lamps.get(k)); return { press: lamp, x, z, on: lamp && this.lamps.get(k), lit: this.lamps.size - this.dark };
    }
    const path = [];
    for (let i = 0; i < e.n; i++) {
      const x = this.x + DX[this.dir], z = this.z + DZ[this.dir];
      // off a bridge there is ink, everywhere else the road just ends
      if (this.tile(x, z) === '~' || (this.tile(x, z) === ' ' && this.tile(this.x, this.z) === '=')) { this.x = x; this.z = z; path.push({ x, z }); this.stop = 'ink'; break; }
      this.stop = this.wall(x, z); if (this.stop) break;
      this.x = x; this.z = z; this.steps++; path.push({ x, z, gate: this.tile(x, z) === 'G' });
    }
    if (path.length) this.log.push('go');
    return { path, stop: this.stop, asked: e.n };
  }
}

// Runs a whole program on a map without drawing anything. watch(event, answer) sees everything that happens
function simulate(Pascal, src, level, inputs = [], random, watch = () => {}) {
  const w = new World(level), res = { world: w, error: null, starved: false, line: 0 };
  let v, n = 0, ticks = 0, looks = 0;
  const enough = () => { if (++looks > 3000) throw new Pascal.PasError(0, 'The program never ends.'); };
  try {
    const it = Pascal.compile(src, { units: level.units }).start({ random, files: w.files });
    for (let r = it.next(); !r.done; r = it.next(v)) {
      const e = r.value; v = undefined; res.line = e.line || res.line;
      if (e.tick) { if (++ticks > 250) throw new Pascal.PasError(0, 'The program never ends.'); continue; }
      if (e.unit) { w.unit = e.unit; continue; }
      if (e.book) { enough(); continue; }
      if (e.sense) { enough(); v = w.sense(e.sense); watch(e, v); continue; }
      if (e.need) {
        const a = e.bad === undefined ? (typeof inputs === 'function' ? inputs(n, e.need) : inputs[n]) : undefined;
        if (a === undefined) { res.starved = true; break; }
        n++; v = String(a); if (e.need === 'key') { v = v[0]; w.keys.push(v); } else w.hear(v); watch(e, v); continue;
      }
      w.act(e); watch(e);
      if (w.stop || w.out.length > 20000 || w.log.length > 3000) break;
    }
  } catch (x) { if (!(x instanceof Pascal.PasError)) throw x; res.error = x; }
  return res;
}
if (typeof module !== 'undefined') module.exports = { World, simulate, DX, DZ, DIRS, THINGS };
