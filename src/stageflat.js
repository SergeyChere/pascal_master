// ===== The same road as a flat picture, for devices without 3D =====
class StageFlat extends StageBase {
  constructor() { super(); this.svg = document.createElement('div'); this.svg.className = 'flat'; this.el.append(this.svg); this.svg.addEventListener('click', () => { if (!this.hand) this.onTap?.(); }); this.svg.style.touchAction = 'pinch-zoom'; this.high = { S: 1.1 }; this.grip(this.svg); this.pops = []; this.view = { x: 0, y: 0, w: 400, h: 300 }; this.bot = { x: 0, z: 0, dy: 0, a: 0, k: 1, sq: 0 }; }
  setParts(got) { this.got = new Set(got); if (this.levels) this.draw(); }
  load(levels, { mode = 'road', at = 0, glide = false } = {}) { this.settle(); this.fresh = this.finger = null; this.hush(); this.levels = levels; this.layout(); this.pops = []; for (const l of levels) Object.assign(l.kit, { gone: new Set(), lit: new Set(), dots: new Map(), now: (l.lights || ['green'])[0], book: l.book ? { name: (l.page || Object.keys(l.files || {}))[0] || 'Logbook', text: l.page ? l.page[1] : Object.values(l.files || {})[0] || '', mark: -1 } : null }); this.marks = []; this.opened = new Set(); this.enter(at); this.draw(); this.frameOn(mode === 'road' ? 'level' : mode, at, !glide); }
  enter(i) { const l = this.here = this.levels[i]; this.offset = l.offset; this.noMarks = !!(l.river || l.maze); this.streak = 0; this.picked = 0; this.seen = null; this.put(l.start.x, l.start.z, l.dirIndex); }
  put(x, z, dir) { Object.assign(this.bot, { x: x + this.offset.x, z: z + this.offset.z, dir, dy: 0, a: 0, k: 1, sq: 0, sv: 0, turning: null, afloat: false, stars: 0 }); this.listening = false; }
  spot() { return { x: this.bot.x, z: this.bot.z }; }
  moveTo(x, z) { const b = this.bot; b.way = (b.way || 0) + Math.hypot(x - b.x, z - b.z); b.x = x; b.z = z; }
  mark(n, x, z) { if (!this.noMarks) { this.marks = this.marks.filter(m => m.x !== x || m.z !== z); this.marks.push({ x, z, n }); this.draw(); } }
  // Building a desk: where the finger is, and what has changed
  groundAt(X, Y, h = 0) { const r = this.svg.getBoundingClientRect(), v = this.view, k = Math.min(r.width / v.w, r.height / v.h); return { x: ((X - r.left - r.width / 2) / k + v.x + v.w / 2) / 60 - 0.5, z: ((Y - r.top - r.height / 2) / k + v.y + v.h / 2) / 60 - 0.5 + h }; }
  point(q) { this.finger = q; const f = this.svg.querySelector('.finger'); if (f) { f.style.display = q ? '' : 'none'; if (q) f.setAttribute('transform', `translate(${(q.x + this.offset.x) * 60} ${(q.z + this.offset.z) * 60})`); } }
  redraw(l, all) { this.fresh = all.length === 1 ? `${all[0].x + l.offset.x},${all[0].z + l.offset.z}` : null; this.draw(); this.fresh = null; this.point(this.finger); }
  nudge() { this.bot.sv = -3; }
  draw() {
    const S = 60, out = [];
    this.levels.forEach((l, i) => {
      const { x: ox, z: oz } = l.offset, far = [], up = [];
      if (i) { const q = this.levels[i - 1]; out.push(tileSVG((q.offset.x + q.end.x + 1) * S, (q.offset.z + q.end.z) * S)); }
      if (l.grid) for (let z = 0; z < l.map.length; z++) for (let x = 0; x < l.w; x++) out.push(`<rect x="${(x + ox) * S + 4}" y="${(z + oz) * S + 4}" width="52" height="52" rx="9" fill="#fff" stroke="#9db4ec" stroke-width="2" stroke-dasharray="6 6"/>`);
      l.map.forEach((row, z) => [...row].forEach((c, x) => {
        if (c === ' ') return; const X = x + ox, Z = z + oz, px = X * S, pz = Z * S, k = `${X},${Z}`, thing = c === 't' ? (l.things || [])[far.push(k) - 1] : undefined;
        if (c === '~') { out.push(squareSVG(c, px, pz, { right: row[x + 1] === c, down: (l.map[z + 1] || '')[x] === c })); return; }
        if (c === '=') out.push(`<rect x="${px - 0.5}" y="${pz - 70}" width="${S + 1}" height="200" fill="#2b41cf"/><rect x="${px}" y="${pz + 8}" width="${S}" height="44" fill="#f3c68a" stroke="var(--ol)" stroke-width="2.5"/>`); else if (!/[Xlt1-6]/.test(c)) out.push(tileSVG(px, pz));
        if (c !== 'o' || !l.kit.gone.has(k)) up.push(`<g${this.fresh === k ? ` class="fresh" style="transform-origin:${px + 30}px ${pz + 30}px"` : ''}>${squareSVG(c, px, pz, { name: thing, on: l.kit.lit.has(k), now: l.kit.now, small: l.desk, n: c === 'X' ? X * 3 + Z * 7 : X + Z })}</g>`);
        if (c === 'A') up.push(`<path d="M-20 -6H4V-15L23 0L4 15V6H-20Z" transform="translate(${px + 30} ${pz + 30}) rotate(${l.arrow === 'right' ? 90 : -90})" fill="#2541c4"/>`);
        if (c === 'p') up.push(`<circle cx="${px + 30}" cy="${pz - 12}" r="9" fill="#ee4650" stroke="var(--ol)" stroke-width="3"/>`);
        if (c === 'G') up.push(`<path class="arm" data-g="${X},${Z}" d="M${px + 30} ${pz}V${this.opened.has(X + ',' + Z) ? pz + 6 : pz + S}" stroke="#ee4650" stroke-width="8" stroke-linecap="round"/>`);
      }));
      out.push(...up); // things stand on the road, not under the next square
      const px = (l.start.x + ox) * S, pz = (l.start.z + oz) * S;
      if (l.desk) { for (const [what, x, y] of this.behind(l)) out.push(what === 'screen' ? this.screenOf(l, x, y) : what === 'book' ? this.bookOf(l.kit.book, x, y) : this.towerOf(x, y)); return; }
      if (l.signal) out.push(this.towerOf(px + 125, pz - 119));
      if (l.kit.book) out.push(this.bookOf(l.kit.book, ...(l.book === 'road' ? [(ox + l.w / 2) * S - 90, oz * S - 142] : [px + 76, pz - 108])));
      if (l.screen) out.push(this.screenOf(l, px + 70, pz - 128));
      if (l.sill) out.push(`<rect x="${(l.end.x + ox) * S - 90}" y="${pz - 150}" width="190" height="126" rx="6" fill="#7cc9ff" stroke="#fff" stroke-width="12"/><rect x="${(l.end.x + ox) * S - 96}" y="${pz - 156}" width="202" height="138" rx="8" fill="none" stroke="var(--ol)" stroke-width="3"/><circle cx="${(l.end.x + ox) * S + 66}" cy="${pz - 118}" r="13" fill="#ffe04a"/>`);
    });
    this.svg.innerHTML = `<svg class="board"><g>${out.join('')}</g><g class="finger" style="display:none"><rect x="1" y="1" width="58" height="58" rx="11" fill="none" stroke="var(--pen)" stroke-width="5"/></g><g class="marks">${this.marks.map(m => `<text x="${m.x * S + 45}" y="${m.z * S + 51}">${m.n}</text>`).join('')}</g><g class="me"><path class="nose" d="M26 0L14 -9V9Z"/><g class="body"><svg x="-38" y="-80" width="76" height="85" viewBox="0 0 420 470">${robotSVG(this.got).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><g class="stars">${'<path d="M0 -8L2.4 -2.6L8 -2.4L3.6 1.2L5 7L0 3.8L-5 7L-3.6 1.2L-8 -2.4L-2.4 -2.6Z"/>'.repeat(4)}</g></g></g><g class="air"></g></svg>`;
    this.board = this.svg.querySelector('.board'); this.me = this.svg.querySelector('.me'); this.air = this.svg.querySelector('.air');
  }
  // Behind the road of a desk: the big screen in the middle, the logbook on its left, the radio tower on the right. [what, x, y, width, height]
  behind(l) {
    const x = l.offset.x * 60, y = l.offset.z * 60, w = l.w * 60, one = l.w === 1 && l.map.length === 1, W = Pascal.SCREEN[0] * 21 + 30, H = Pascal.SCREEN[1] * 21 + 28, all = []; let a = x, b = x + w;
    const put = (what, px, py, pw, ph) => { all.push([what, px, py, pw, ph]); a = Math.min(a, px); b = Math.max(b, px + pw); };
    if (l.screen) put('screen', one ? x + 70 : x + w / 2 - W / 2, one ? y - 128 : y - H - 12, W, H);
    if (l.book) put('book', l.screen ? a - 196 : one ? x + 76 : x + w / 2 - 90, one ? y - 108 : y - 132, 180, 116);
    if (l.signal) put('tower', b + 14, y - 100, 60, 112);
    return all;
  }
  towerOf(x, y) { return `<g fill="none" stroke="var(--ol)" stroke-width="4" stroke-linejoin="round"><path d="M${x + 5} ${y + 105}L${x + 30} ${y + 11}L${x + 55} ${y + 105}M${x + 13} ${y + 77}H${x + 47}M${x + 21} ${y + 45}H${x + 39}" stroke="#ee4650"/><circle cx="${x + 30}" cy="${y + 7}" r="7" fill="#ffc83a"/></g>`; }
  bookOf(k, x, y) {
    const all = k.text.split('\n'); if (!all[all.length - 1]) all.pop(); const from = Math.max(0, Math.min(k.mark >= 0 ? k.mark - 2 : Infinity, all.length - 5)), t = (s, i, c, b) => `<text x="${x + 14}" y="${y + 20 + i * 18}" style="font:${b} 13px var(--head)" fill="${c}">${String(s).slice(0, 22).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
    return `<rect x="${x}" y="${y}" width="180" height="116" rx="7" fill="#fff" stroke="var(--ol)" stroke-width="3"/><path d="M${x + 8} ${y}V${y + 116}" stroke="#d42c38" stroke-width="2"/>${k.mark >= from && k.mark >= 0 ? `<rect x="${x + 11}" y="${y + 25 + (k.mark - from) * 18}" width="165" height="17" fill="#ffe04a"/>` : ''}${t(k.name, 0, '#2541c4', 800)}${all.slice(from, from + 5).map((s, i) => t(s, i + 1, '#1d2558', 600)).join('')}`;
  }
  screenOf(l, x, y) {
    const [cols, rows] = Pascal.SCREEN, P = 21, want = l.picture ? dotsOf(l.picture) : new Map(), n = (t, a, b) => `<text x="${a}" y="${b}" style="font:800 11px var(--head)" text-anchor="middle" fill="#c9d4ff">${t}</text>`; let s = `<rect x="${x}" y="${y}" width="${cols * P + 30}" height="${rows * P + 28}" rx="9" fill="#141b4d" stroke="var(--ol)" stroke-width="4"/>`;
    for (let a = 1; a <= cols; a++) { s += n(a, x + 14 + a * P, y + 15); for (let b = 1; b <= rows; b++) { if (a === 1) s += n(b, x + 13, y + 15 + b * P); const c = l.kit.dots.get(`${a},${b}`), w = want.get(`${a},${b}`); s += `<circle data-d="${a},${b}" cx="${x + 14 + a * P}" cy="${y + 11 + b * P}" r="8" fill="${c ? Pascal.COLORS[c] : '#273070'}" ${w && !c ? `stroke="${Pascal.COLORS[w]}" stroke-width="2.5"` : ''}/>`; } }
    return s;
  }
  // What the robot does with lights, pins, lamps, the logbook and the screen
  light(c) { const k = this.here?.kit; if (!k || k.now === c) return; k.now = c; this.sound('light', c); this.draw(); }
  key(a) { return `${a.x + this.offset.x},${a.z + this.offset.z}`; }
  async pop(text) { const p = { text, x: this.bot.x, z: this.bot.z, k: 0 }; this.pops.push(p); await this.tween(650, (e, k) => { p.k = k; if (k === 1) this.pops.splice(this.pops.indexOf(p), 1); }); }
  async peek(name, value) { const b = this.bot, again = this.seen === name; this.seen = name; if (name === 'cango') return this.wait(50); if (name === 'signal') { this.sound('radio', value); if (value) this.pop(value); return this.wait(700); } if (!again) this.sound('look'); await this.tween(again ? 110 : 330, (e, k) => { b.a = Math.sin(k * Math.PI) * 6; }); }
  async stand(sec) { const era = this.era; if (this.here.desk && sec < 1) return this.wait(sec * 760); for (let left = sec, k = 0; left > 0.01; left--, k++) { this.sound('tick', k); await this.wait(Math.min(1, left) * 760); if (era !== this.era) return; } }
  async grab(a) { this.bot.sv = -3; if (!a.grab) { this.sound('empty'); return this.wait(320); } this.sound('grab', ++this.picked); this.here.kit.gone.add(this.key(a)); this.draw(); this.pop(this.picked); await this.wait(360); }
  async press(a) { const b = this.bot, dx = DX[b.dir], dz = DZ[b.dir], x = b.x, z = b.z; await this.tween(320, (e, k) => { const f = 0.24 * Math.sin(k * Math.PI); b.x = x + dx * f; b.z = z + dz * f; }); this.sound(a.press ? 'lamp' : 'click', a.on ? a.lit : 0); if (a.press) { const s = this.here.kit.lit, k = this.key(a); if (a.on) s.add(k); else s.delete(k); this.draw(); } }
  async dot({ x, y, c }) { // the lamp of the screen changes, the rest of the picture stays
    const d = this.here.kit.dots, id = `${x},${y}`, ink = Pascal.COLORS[c]; if (ink) d.set(id, c); else d.delete(id);
    if (this.here.picture) this.draw(); else this.svg.querySelector(`[data-d="${id}"]`)?.setAttribute('fill', ink || '#273070'); if (this.calmly(90)) this.sound('dot', x + y); await this.pace(d.size <= 14);
  }
  async clear() { const d = this.here.kit.dots; for (const id of d.keys()) this.svg.querySelector(`[data-d="${id}"]`)?.setAttribute('fill', '#273070'); d.clear(); }
  async pen(c) { const k = this.here.kit; if (this.here.desk) { if (k.pen !== c && this.calmly(500)) this.sound('pen'); k.pen = c; return; } this.bot.sv = 1.5; this.sound('pen'); await this.wait(200); }
  async book(e) {
    const k = this.here?.kit.book; if (!k) return; const old = k.name === e.name ? k.text : ''; k.name = e.name; k.mark = -1;
    if (e.book === 'read') { k.text = this.whole ?? e.text; k.mark = e.n; } else { k.text = e.book === 'write' ? old + e.text : e.text; if (e.book !== 'write') this.whole = e.book === 'reset' ? e.text : undefined; }
    this.sound({ write: 'write', read: 'look', close: 'shut' }[e.book] || 'page', e.text.trim().length); this.draw(); await this.wait({ write: 420, read: 330 }[e.book] || 380);
  }
  async fly() { if (this.leaving) return this.flyAway(); const b = this.bot; this.sound('fly'); await this.tween(2200, (e, k) => { b.dy = -95 * Math.sin(Math.min(1, k * 1.7) * Math.PI / 2) * (k > 0.72 ? 1 - Math.pow((k - 0.72) / 0.28, 2) : 1); b.a = Math.sin(k * 12) * 6 * (1 - k); }, k => k); b.dy = 0; b.a = 0; b.sv = -3; }
  frameOn(what, at = 0, now) {
    this.framing = [what, at]; const S = 60, l = this.levels[at], b = this.bot;
    this.want = what === 'build' ? { x: l.offset.x * S - 12, y: l.offset.z * S - 30, w: l.w * S + 24, h: l.map.length * S + 42 } : what === 'level' ? this.area(l) : what === 'robot' || what === 'home' ? { x: b.x * S - 60, y: b.z * S - 80, w: 180, h: 150 } : { x: b.x * S - 150, y: b.z * S - 130, w: 360, h: 260 };
    this.want.h /= Math.max(0.35, 1 - this.pad / (this.el.clientHeight || 1));
    if (now) this.view = { ...this.want };
  }
  area(l) { // the map and what stands around it
    if (l.desk) { const X = l.offset.x * 60, Y = l.offset.z * 60, all = this.behind(l), a = Math.min(X, ...all.map(q => q[1])) - 24, b = Math.min(Y - 60, ...all.map(q => q[2])) - 14, c = Math.max(X + l.w * 60, ...all.map(q => q[1] + q[3])) + 24; return { x: a, y: b, w: c - a, h: Y + l.map.length * 60 + 22 - b }; }
    const S = 60, up = l.sill ? 100 : l.signal ? 70 : l.book === 'road' ? 110 : l.book || l.screen ? 60 : /L/.test(l.map[0]) ? 30 : l.river ? 20 : 0, more = l.screen ? 300 : l.book && l.book !== 'road' ? 70 : 0;
    return { x: l.offset.x * S - 40, y: l.offset.z * S - 80 - up, w: l.w * S + 80 + more, h: l.map.length * S + 110 + up + (l.river ? 30 : 0) };
  }
  headOnScreen() { const S = 60, r = this.board.getBoundingClientRect(), v = this.view, k = Math.min(r.width / v.w, r.height / v.h); return { x: r.width / 2 + ((this.bot.x + 0.5) * S - v.x - v.w / 2) * k, y: r.height / 2 + ((this.bot.z + 0.5) * S - 78 - v.y - v.h / 2) * k, tall: 78 * k }; }
  clearMarks() { this.marks = []; this.opened.clear(); this.draw(); }
  async openGate(x, z) { this.sound('gate'); this.opened.add(x + ',' + z); this.draw(); await this.wait(450); }
  async turn(res) { const b = this.bot, a = b.dir, era = this.era; this.sound('turn', res.turn); await this.tween(430, (e, k) => { b.turning = (a + res.turn * (e - Math.sin(k * Math.PI * 2) * 0.045)) * 90; b.a = Math.sin(k * Math.PI) * 7 * res.turn; }); if (era !== this.era) return; b.turning = null; b.a = 0; b.dir = res.dir; }
  async crash(why) {
    const b = this.bot, era = this.era, dx = DX[b.dir], dz = DZ[b.dir], x = b.x, z = b.z, far = { eraser: 0.3, brick: 0.3, gate: 0.3, edge: 0.25, ink: 0.55, red: 0.12 }[why], at = f => { b.x = x + dx * f; b.z = z + dz * f; };
    await this.tween(far * 400, k => at(far * k), k => k); if (era !== this.era) return; this.sound({ eraser: 'bump', brick: 'bump', gate: 'rattle', edge: 'edge', ink: 'splash', red: 'horn' }[why]);
    if (why === 'ink') { await this.tween(500, k => { b.k = 1 - k * 0.7; b.a = k * 60; }); if (era !== this.era) return; await this.wait(400); if (era !== this.era) return; await this.tween(700, (e, k) => { b.k = 0.3 + 0.45 * boing(k); b.a = 60 * (1 - e); }); if (era === this.era) b.afloat = true; return; }
    if (why === 'edge') { await this.tween(1250, (e, k) => { b.a = (12 + Math.sin(k * 24) * 9) * Math.min(1, k * 6, (1 - k) * 5); at(far * Math.min(1, (1 - k) * 4)); }); return; }
    if (why === 'red') { b.sv = -3; await this.wait(500); return; }
    b.sv = -5; if (why === 'eraser' || why === 'brick') b.stars = 1.5; await this.tween(520, (e, k) => { at(far * (1 - e)); b.dy = -Math.sin(k * Math.PI) * 9; b.a = Math.sin(k * 25) * 10 * (1 - k); }); if (era === this.era) await this.wait(300);
  }
  nod() { this.bot.sv = 1.6; }
  async hop(mute) { const b = this.bot, era = this.era; if (b.afloat) return; if (!mute) this.sound('hop'); b.sv = -2; await this.tween(380, (e, k) => { b.dy = -60 * k * (1 - k); }); if (era === this.era) b.sv = -3; }
  async no() { const b = this.bot; this.sound('no'); await this.tween(700, (e, k) => { b.a = Math.sin(k * Math.PI * 5) * 9 * (1 - k); }); }
  async cheer() { const b = this.bot, era = this.era; if (b.afloat || b.k < 0.5) return; this.sound('cheer'); b.sv = 3; await this.tween(560, (e, k) => { b.dy = -110 * k * (1 - k); }); if (era !== this.era) return; b.sv = -4; await this.tween(320, (e, k) => { b.dy = -40 * k * (1 - k); }); if (era === this.era) b.sv = -2; }
  async face() {}
  async reveal(id) {
    const era = this.era, b = this.bot; this.hush(); this.frameOn('robot'); await this.wait(500); if (era !== this.era) return;
    this.sound('charge'); await this.tween(760, (e, k) => { b.k = 1 - k * 0.25; b.a = Math.sin(k * 60) * 3 * k; }); if (era !== this.era) return; b.a = 0; this.setParts([...this.got, id]); this.sound('part');
    await this.tween(700, (e, k) => { b.k = 0.75 + 0.25 * boing(k); }); if (era === this.era) await this.cheer();
  }
  async flyAway() { const b = this.bot; this.sound('fly'); await this.tween(2800, k => { b.dy = -k * k * 230; b.k = 1 - 0.85 * k; }, k => k); }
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
    if (this.pops.length || this.air.firstChild) this.air.innerHTML = this.pops.map(p => `<text x="${p.x * 60 + 30}" y="${(p.z * 60 - 62 - p.k * 26).toFixed(1)}" opacity="${Math.min(1, (1 - p.k) * 4).toFixed(2)}">${String(p.text).replace(/</g, '&lt;')}</text>`).join('');
    const stars = this.me.querySelector('.stars'); stars.style.display = b.stars > 0 ? '' : 'none'; if (b.stars > 0) [...stars.children].forEach((s, i) => { const a = t * 4.2 + i * Math.PI / 2; s.setAttribute('transform', `translate(${(Math.cos(a) * 33).toFixed(1)} ${(Math.sin(a) * 9 - 66).toFixed(1)})`); });
  }
}
