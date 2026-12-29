// ===== The desk: a small map the robot drives on =====
// Map letters: S start, F flag, E way out, . road, # eraser, = ruler bridge, G gate, p road with a pin next to it, space = no road (next to a bridge it is ink)
const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1], DIRS = { E: 0, S: 1, W: 2, N: 3 };

class World {
  constructor(level) {
    this.level = level; this.rows = level.map;
    this.w = Math.max(...this.rows.map(r => r.length)); this.h = this.rows.length;
    this.rows.forEach((r, z) => [...r].forEach((c, x) => { if (c === 'S') this.start = { x, z }; if (c === 'F' || c === 'E') this.goal = { x, z }; }));
    this.reset();
  }
  reset() {
    Object.assign(this, { x: this.start.x, z: this.start.z, dir: DIRS[this.level.dir || 'E'], out: '', heard: [], log: [], stop: null });
  }
  tile(x, z) { return (this.rows[z] || '')[x] || ' '; }
  get atGoal() { return !this.goal || (this.x === this.goal.x && this.z === this.goal.z); }
  get lines() { return this.out.split('\n').map(s => s.trimEnd()).filter(s => s.trim()); }
  hear(text) { this.heard.push(text); }
  // The gate opens when the robot has said everything he was told
  get open() { return this.heard.length >= 2 && this.heard.every(a => a.trim() && this.out.toLowerCase().includes(a.trim().toLowerCase())); }
  // One robot event -> what happened, so that the 3D scene can show it
  act(e) {
    if (e.out !== undefined) { this.out += e.out; if (e.out.trim()) this.log.push('say'); return { say: e.out }; }
    if (e.act === 'turnleft') { this.dir = (this.dir + 3) % 4; this.log.push('turn'); return { dir: this.dir, turn: -1 }; }
    if (e.act === 'turnright') { this.dir = (this.dir + 1) % 4; this.log.push('turn'); return { dir: this.dir, turn: 1 }; }
    const path = [];
    for (let i = 0; i < e.n; i++) {
      const x = this.x + DX[this.dir], z = this.z + DZ[this.dir], c = this.tile(x, z);
      // off a bridge there is ink, everywhere else the road just ends
      if (c === ' ' && this.tile(this.x, this.z) === '=') { this.x = x; this.z = z; path.push({ x, z }); this.stop = 'ink'; break; }
      if (c === ' ') this.stop = 'edge'; else if (c === '#') this.stop = 'eraser'; else if (c === 'G' && !this.open) this.stop = 'gate';
      if (this.stop) break;
      this.x = x; this.z = z; path.push({ x, z, gate: c === 'G' });
    }
    if (path.length) this.log.push('go');
    return { path, stop: this.stop, asked: e.n };
  }
}

// Runs a whole program on a map without drawing anything
function simulate(Pascal, src, level, inputs = [], random) {
  const w = new World(level), res = { world: w, error: null, starved: false, line: 0 };
  let v, n = 0, ticks = 0;
  try {
    const it = Pascal.compile(src).start({ random });
    for (let r = it.next(); !r.done; r = it.next(v)) {
      const e = r.value; v = undefined; res.line = e.line || res.line;
      if (e.tick) { if (++ticks > 250) throw new Pascal.PasError(0, 'The program never ends.'); continue; }
      if (e.need) {
        const a = e.bad === undefined ? (typeof inputs === 'function' ? inputs(n, e.need) : inputs[n]) : undefined;
        if (a === undefined) { res.starved = true; break; }
        n++; v = String(a); w.hear(v); continue;
      }
      w.act(e);
      if (w.stop || w.out.length > 20000 || w.log.length > 3000) break;
    }
  } catch (x) { if (!(x instanceof Pascal.PasError)) throw x; res.error = x; }
  return res;
}
if (typeof module !== 'undefined') module.exports = { World, simulate, DX, DZ, DIRS };
