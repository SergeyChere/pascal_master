// ===== The same road as a flat picture, for devices without 3D =====
class StageFlat extends StageBase {
  constructor() { super(); this.svg = document.createElement('div'); this.svg.className = 'flat'; this.el.append(this.svg); this.svg.addEventListener('click', () => this.onTap?.()); this.view = { x: 0, y: 0, w: 400, h: 300 }; this.bot = { x: 0, z: 0, dy: 0, a: 0, k: 1, sq: 0 }; }
  setParts(got) { this.got = new Set(got); if (this.levels) this.draw(); }
  load(levels, { mode = 'road', at = 0 } = {}) { this.settle(); this.hush(); this.levels = levels; this.layout(); this.marks = []; this.opened = new Set(); this.enter(at); this.draw(); this.frameOn(mode === 'road' ? 'level' : mode, at, true); }
  enter(i) { const l = this.levels[i]; this.offset = l.offset; this.noMarks = !!l.river; this.put(l.start.x, l.start.z, l.dirIndex); }
  put(x, z, dir) { Object.assign(this.bot, { x: x + this.offset.x, z: z + this.offset.z, dir, dy: 0, a: 0, k: 1, sq: 0, sv: 0, turning: null, afloat: false, stars: 0 }); this.listening = false; }
  spot() { return { x: this.bot.x, z: this.bot.z }; }
  moveTo(x, z) { const b = this.bot; b.way = (b.way || 0) + Math.hypot(x - b.x, z - b.z); b.x = x; b.z = z; }
  mark(n, x, z) { if (!this.noMarks) { this.marks.push({ x, z, n }); this.draw(); } }
  draw() {
    const S = 60, out = [], tile = (x, z, c) => `<rect x="${x * S + 3}" y="${z * S + 3}" width="54" height="54" rx="9" fill="${c}" stroke="var(--ol)" stroke-width="2.5"/>`;
    this.levels.forEach((l, i) => {
      const { x: ox, z: oz } = l.offset;
      if (i) { const q = this.levels[i - 1]; out.push(tile(q.offset.x + q.end.x + 1, q.offset.z + q.end.z, 'var(--road)')); }
      l.map.forEach((row, z) => [...row].forEach((c, x) => {
        if (c === ' ') return; const X = x + ox, Z = z + oz, px = X * S, pz = Z * S;
        if (c === '=') out.push(`<rect x="${px - 0.5}" y="${pz - 70}" width="${S + 1}" height="200" fill="#2b41cf"/><rect x="${px}" y="${pz + 8}" width="${S}" height="44" fill="#f3c68a" stroke="var(--ol)" stroke-width="2.5"/>`); else out.push(tile(X, Z, 'var(--road)'));
        if (c === '#') out.push(`<rect x="${px + 9}" y="${pz + 14}" width="42" height="30" rx="7" fill="#ff9db4" stroke="var(--ol)" stroke-width="3"/><rect x="${px + 26}" y="${pz + 13}" width="18" height="32" fill="#4a7df0" stroke="var(--ol)" stroke-width="3"/>`);
        if (c === 'F' || c === 'E') out.push(`<path d="M${px + 46} ${pz + 48}V${pz + 4}l-24 9 24 9" fill="#ee4650" stroke="var(--ol)" stroke-width="3" stroke-linejoin="round"/>`);
        if (c === 'p') out.push(`<circle cx="${px + 30}" cy="${pz - 12}" r="9" fill="#ee4650" stroke="var(--ol)" stroke-width="3"/>`);
        if (c === 'G') out.push(`<path class="arm" data-g="${X},${Z}" d="M${px + 30} ${pz}V${this.opened.has(X + ',' + Z) ? pz + 6 : pz + S}" stroke="#ee4650" stroke-width="8" stroke-linecap="round"/>`);
      }));
    });
    this.svg.innerHTML = `<svg class="board"><g>${out.join('')}</g><g class="marks">${this.marks.map(m => `<text x="${m.x * S + 45}" y="${m.z * S + 51}">${m.n}</text>`).join('')}</g><g class="me"><path class="nose" d="M26 0L14 -9V9Z"/><g class="body"><svg x="-38" y="-80" width="76" height="85" viewBox="0 0 420 470">${robotSVG(this.got).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><g class="stars">${'<path d="M0 -8L2.4 -2.6L8 -2.4L3.6 1.2L5 7L0 3.8L-5 7L-3.6 1.2L-8 -2.4L-2.4 -2.6Z"/>'.repeat(4)}</g></g></g></svg>`;
    this.board = this.svg.querySelector('.board'); this.me = this.svg.querySelector('.me');
  }
  frameOn(what, at = 0, now) {
    this.framing = [what, at]; const S = 60, l = this.levels[at], b = this.bot;
    this.want = what === 'level' ? { x: l.offset.x * S - 40, y: l.offset.z * S - 80 - (l.river ? 20 : 0), w: l.w * S + 80, h: l.map.length * S + 110 + (l.river ? 50 : 0) } : what === 'robot' || what === 'home' ? { x: b.x * S - 60, y: b.z * S - 80, w: 180, h: 150 } : { x: b.x * S - 150, y: b.z * S - 130, w: 360, h: 260 };
    this.want.h /= Math.max(0.35, 1 - this.pad / (this.el.clientHeight || 1));
    if (now) this.view = { ...this.want };
  }
  headOnScreen() { const S = 60, r = this.board.getBoundingClientRect(), v = this.view, k = Math.min(r.width / v.w, r.height / v.h); return { x: r.width / 2 + ((this.bot.x + 0.5) * S - v.x - v.w / 2) * k, y: r.height / 2 + ((this.bot.z + 0.5) * S - 78 - v.y - v.h / 2) * k, tall: 78 * k }; }
  clearMarks() { this.marks = []; this.opened.clear(); this.draw(); }
  async openGate(x, z) { this.sound('gate'); this.opened.add(x + ',' + z); this.draw(); await this.wait(450); }
  async turn(res) { const b = this.bot, a = b.dir, era = this.era; this.sound('turn', res.turn); await this.tween(430, (e, k) => { b.turning = (a + res.turn * (e - Math.sin(k * Math.PI * 2) * 0.045)) * 90; b.a = Math.sin(k * Math.PI) * 7 * res.turn; }); if (era !== this.era) return; b.turning = null; b.a = 0; b.dir = res.dir; }
  async crash(why) {
    const b = this.bot, era = this.era, dx = DX[b.dir], dz = DZ[b.dir], x = b.x, z = b.z, far = { eraser: 0.3, gate: 0.3, edge: 0.25, ink: 0.55 }[why], at = f => { b.x = x + dx * f; b.z = z + dz * f; };
    await this.tween(far * 400, k => at(far * k), k => k); if (era !== this.era) return; this.sound({ eraser: 'bump', gate: 'rattle', edge: 'edge', ink: 'splash' }[why]);
    if (why === 'ink') { await this.tween(500, k => { b.k = 1 - k * 0.7; b.a = k * 60; }); if (era !== this.era) return; await this.wait(400); if (era !== this.era) return; await this.tween(700, (e, k) => { b.k = 0.3 + 0.45 * boing(k); b.a = 60 * (1 - e); }); if (era === this.era) b.afloat = true; return; }
    if (why === 'edge') { await this.tween(1250, (e, k) => { b.a = (12 + Math.sin(k * 24) * 9) * Math.min(1, k * 6, (1 - k) * 5); at(far * Math.min(1, (1 - k) * 4)); }); return; }
    b.sv = -5; if (why === 'eraser') b.stars = 1.5; await this.tween(520, (e, k) => { at(far * (1 - e)); b.dy = -Math.sin(k * Math.PI) * 9; b.a = Math.sin(k * 25) * 10 * (1 - k); }); if (era === this.era) await this.wait(300);
  }
  nod() { this.bot.sv = 1.6; }
  async hop(mute) { const b = this.bot, era = this.era; if (b.afloat) return; if (!mute) this.sound('hop'); b.sv = -2; await this.tween(380, (e, k) => { b.dy = -60 * k * (1 - k); }); if (era === this.era) b.sv = -3; }
  async no() { const b = this.bot; this.sound('no'); await this.tween(700, (e, k) => { b.a = Math.sin(k * Math.PI * 5) * 9 * (1 - k); }); }
  async cheer() { const b = this.bot, era = this.era; if (b.afloat) return; this.sound('cheer'); b.sv = 3; await this.tween(560, (e, k) => { b.dy = -110 * k * (1 - k); }); if (era !== this.era) return; b.sv = -4; await this.tween(320, (e, k) => { b.dy = -40 * k * (1 - k); }); if (era === this.era) b.sv = -2; }
  async face() {}
  async reveal(id) {
    const era = this.era, b = this.bot; this.hush(); this.frameOn('robot'); await this.wait(500); if (era !== this.era) return;
    this.sound('charge'); await this.tween(760, (e, k) => { b.k = 1 - k * 0.25; b.a = Math.sin(k * 60) * 3 * k; }); if (era !== this.era) return; b.a = 0; this.setParts([...this.got, id]); this.sound('part');
    await this.tween(700, (e, k) => { b.k = 0.75 + 0.25 * boing(k); }); if (era === this.era) await this.cheer();
  }
  async flyAway() { this.sound('fly'); await this.tween(2600, k => { this.bot.dy = -k * k * 500; }); }
  frame(dt, t) {
    if (!this.board) return; const v = this.view, b = this.bot, s = 1 - Math.pow(0.002, dt);
    b.sv = (b.sv || 0) - (b.sq * 300 + (b.sv || 0) * 13) * dt; b.sq = Math.max(-0.3, Math.min(0.3, b.sq + b.sv * dt)); b.stars = Math.max(0, b.stars - dt);
    const bob = b.afloat ? Math.sin(t * 2.7) * 3 : -Math.abs(Math.sin((b.way || 0) * Math.PI * 2)) * 3, tip = b.a + (b.afloat ? Math.sin(t * 1.9) * 7 : 0) + (this.listening ? 7 : 0) + (this.talking ? Math.sin(t * 9) * 2 : 0);
    if (this.framing[0] === 'follow') this.frameOn('follow', this.framing[1]);
    for (const k of ['x', 'y', 'w', 'h']) v[k] += (this.want[k] - v[k]) * s;
    this.board.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
    this.me.setAttribute('transform', `translate(${((b.x + 0.5) * 60).toFixed(1)} ${((b.z + 0.5) * 60).toFixed(1)})`);
    this.me.firstChild.setAttribute('transform', `rotate(${b.turning ?? b.dir * 90})`);
    this.me.lastChild.setAttribute('transform', `translate(0 ${(b.dy + bob).toFixed(1)}) rotate(${tip.toFixed(1)}) scale(${(b.k * (1 - b.sq * 0.55)).toFixed(3)} ${(b.k * (1 + b.sq)).toFixed(3)})`);
    const stars = this.me.querySelector('.stars'); stars.style.display = b.stars > 0 ? '' : 'none'; if (b.stars > 0) [...stars.children].forEach((s, i) => { const a = t * 4.2 + i * Math.PI / 2; s.setAttribute('transform', `translate(${(Math.cos(a) * 33).toFixed(1)} ${(Math.sin(a) * 9 - 66).toFixed(1)})`); });
  }
}
