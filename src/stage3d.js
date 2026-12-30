// ===== 3D: the robot and the desk he drives on =====
// Parts the child has not won yet look like a pen drawing: blue, hatched on the shaded side. Won parts are solid and bright.
// Everything has a dark outline that does not get thinner when the camera is far away.
const COLORS = { orange: '#ff8a2a', teal: '#19b6ad', mint: '#8fe6df', pink: '#ff7fa8', steel: '#a9b8de', tyre: '#3b4686', yellow: '#ffc83a', red: '#ee4650', white: '#ffffff', frame: '#4a57b8', dark: '#141b4d', blue: '#2f9df4', green: '#42c26b', purple: '#7b5ce0', wood: '#f3c68a', rubber: '#ff9db4' };

function makeStage3D(T) {
  const U = 1 / 300, px = x => (x - 211) * U, py = y => (450 - y) * U; // the flat drawing -> 3D units
  const ramp = new T.DataTexture(new Uint8Array([165, 222, 255]), 3, 1, T.RedFormat); ramp.needsUpdate = true;
  const cache = new Map(), once = (k, f) => { if (!cache.has(k)) { const v = f(); v.kept = true; cache.set(k, v); } return cache.get(k); };
  // Gives the memory back: what was made only for this thing
  const forget = o => o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.kept) m.geometry.dispose(); const t = m.material, map = t.map; if (map && !map.kept) { map.dispose(); if (!t.kept) t.dispose(); } });
  const toon = c => once('toon' + c, () => new T.MeshToonMaterial({ color: c, gradientMap: ramp }));
  const flat = c => once('flat' + c, () => new T.MeshBasicMaterial({ color: c }));
  // An outline is a slightly bigger copy of the shape, seen from inside
  const line = (c, w) => once(`line${c}${w}`, () => {
    const m = new T.MeshBasicMaterial({ color: c, side: T.BackSide });
    m.onBeforeCompile = s => { s.uniforms.fat = { value: w }; s.vertexShader = 'uniform float fat;\n' + s.vertexShader.replace('#include <begin_vertex>', 'float far = -(modelViewMatrix * vec4(position, 1.)).z; vec3 transformed = position + normal * fat * clamp(far * .27, 1.25, 2.6);'); };
    m.customProgramCacheKey = () => 'line' + w; return m;
  });
  const hulls = new WeakMap();
  function hull(geo) { // smooth normals, so the outline has no gaps at the edges
    if (hulls.has(geo)) return hulls.get(geo);
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map();
    const key = i => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || new T.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); sum.set(k, v); }
    for (const v of sum.values()) v.normalize();
    for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)); n.setXYZ(i, v.x, v.y, v.z); }
    g.kept = geo.kept; hulls.set(geo, g); return g;
  }
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');

  // The pen: a flat blue, with strokes where the sun does not reach
  const SUN = new T.Vector3(2.2, 9, 6).normalize(), light = c => [1, 3, 5].reduce((s, i, k) => s + parseInt(c.slice(i, i + 2), 16) / 255 * [0.3, 0.59, 0.11][k], 0);
  const pen = base => once('pen' + base, () => new T.ShaderMaterial({
    uniforms: { base: { value: new T.Color(base) }, stroke: { value: new T.Color('#5c76e0') }, sun: { value: SUN }, ratio: { value: Math.min(2, devicePixelRatio || 1) } },
    vertexShader: 'varying vec3 n; void main(){ n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 base; uniform vec3 stroke; uniform vec3 sun; uniform float ratio; varying vec3 n; void main(){ vec2 q = gl_FragCoord.xy / ratio; float gap = abs(fract((q.x + q.y) / 5.) - .5) * 5., wide = clamp((.36 - dot(normalize(n), sun)) * 3.2, 0., 1.5); gl_FragColor = vec4(mix(base, stroke, wide > .05 ? 1. - smoothstep(wide - .45, wide + .45, gap) : 0.), 1.);\n#include <colorspace_fragment>\n}',
  }));
  const drawn = c => { const l = light(c); return pen(l > 0.93 ? '#f6f8ff' : l < 0.25 ? '#3f56c4' : mix('#d5deff', '#7f95f3', Math.min(1, (l - 0.25) / 0.6))); };

  // ---------- shapes ----------
  function outline2D(d) { // the same path language as the flat drawing: M L H V Q Z
    const s = new T.Shape(), a = d.match(/[MLHVQZ]|-?[\d.]+/g); let i = 0, x = 0, y = 0; const n = () => +a[i++];
    while (i < a.length) { const c = a[i++];
      if (c === 'M') { x = n(); y = n(); s.moveTo(px(x), py(y)); } else if (c === 'L') { x = n(); y = n(); s.lineTo(px(x), py(y)); } else if (c === 'H') { x = n(); s.lineTo(px(x), py(y)); } else if (c === 'V') { y = n(); s.lineTo(px(x), py(y)); }
      else if (c === 'Q') { const cx = n(), cy = n(); x = n(); y = n(); s.quadraticCurveTo(px(cx), py(cy), px(x), py(y)); } }
    return s;
  }
  function roundRect(w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function slab(shape, depth, bevel = 0.02) {
    const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -(depth - 2 * bevel) / 2); return g;
  }
  const box = (w, h, d, r = 0.03) => slab(roundRect(w, h, r), d, Math.min(r, d / 2 - 0.001));
  const tube = (pts, r, seg = 40) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, 10);
  function words(draw, w = 256, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

  // A mesh with an outline
  function solid(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], fat = 0.011, shadow = true, to } = {}) {
    const m = new T.Mesh(geo, toon(color)); m.position.set(...at); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true; m.userData.color = color;
    if (fat) { const o = new T.Mesh(hull(geo), line('#1d2558', fat)); o.userData.fat = fat; m.add(o); m.userData.line = o; }
    to?.add(m); return m;
  }

  function star(n, r1, r2) { const s = new T.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? r2 : r1; if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, r1); } return s; }

  // ---------- the robot ----------
  const AXLE = 0.24;
  class Robot {
    constructor() {
      const g = this.root = new T.Group(), P = this.parts = {}; this.tilt = new T.Group(); this.wheels = []; this.bars = []; this.eyes = []; g.add(this.tilt);
      // A joint turns around its own point; what is inside keeps the measures of the drawing
      const joint = (parent, x, y, z) => { const q = new T.Group(), inside = new T.Group(); q.position.set(x, y, z); inside.position.set(-x, -y, -z); q.add(inside); parent.add(q); return [q, inside]; };
      const [bodyG, torso] = joint(this.tilt, 0, AXLE, 0), [headG, skull] = joint(torso, 0, py(207), 0); this.bodyG = bodyG; this.headG = headG;
      const part = (id, parent) => { const q = new T.Group(); q.name = id; parent.add(q); return P[id] = q; };
      const only = m => { m.userData.only = true; return m; };        // seen only when the part is real
      const plate = (map, w, h, at, to) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(...at); m.userData.own = true; to.add(m); return m; };
      const D = 0.2, front = D + 0.001;                                // half depth of the body

      // wheels
      const w = part('wheels', this.tilt);
      solid(box(0.52, 0.09, 0.34, 0.03), COLORS.steel, { at: [0, 0.235, 0], to: w });
      const wheel = (x, y, z, r, d) => {
        const q = new T.Group(); q.position.set(x, y, z); w.add(q); this.wheels.push({ q, r, x });
        const cyl = (rr, dd) => new T.CylinderGeometry(rr, rr, dd, 28).rotateZ(Math.PI / 2);
        solid(cyl(r, d), COLORS.tyre, { to: q });
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; solid(box(d * 0.9, 0.03, 0.026, 0.008), '#6573c0', { at: [0, Math.sin(a) * r * 0.99, Math.cos(a) * r * 0.99], rot: [-a + Math.PI / 2, 0, 0], fat: 0, to: q }); }
        solid(cyl(r * 0.5, d + 0.025), COLORS.yellow, { fat: 0.008, to: q });
        solid(cyl(r * 0.14, d + 0.05), COLORS.tyre, { fat: 0, to: q });
      };
      wheel(-0.265, 0.155, -0.02, 0.155, 0.1); wheel(0.265, 0.155, -0.02, 0.155, 0.1); wheel(0, 0.09, 0.2, 0.09, 0.075);

      // body with three drawers
      const b = part('body', torso);
      solid(slab(outline2D('M134 220 L288 218 Q304 218 304 234 L299 354 Q298 370 283 370 L137 371 Q122 371 121 355 L117 236 Q117 220 134 220Z'), D * 2, 0.035), COLORS.teal, { to: b });
      ['x', 'y', 'z'].forEach((t, i) => {
        const x = px(158 + i * 53);
        solid(box(0.15, 0.115, 0.03, 0.014), COLORS.mint, { at: [x, py(339), front + 0.005], fat: 0.007, to: b });
        plate(words((c, W, H) => { c.fillStyle = '#1d2558'; c.font = '700 150px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.fillText(t, W / 2, H * 0.62); }), 0.1, 0.1, [x, py(337), front + 0.022], b);
        solid(new T.SphereGeometry(0.011, 10, 8), '#1d2558', { at: [x, py(352), front + 0.022], fat: 0, shadow: false, to: b });
      });

      // head with a voice
      const h = part('head', skull);
      solid(new T.CylinderGeometry(0.075, 0.085, 0.1, 20), COLORS.steel, { at: [0, py(211), 0], to: h });
      solid(slab(outline2D('M146 92 L274 88 Q290 88 292 103 L298 184 Q299 200 283 201 L141 204 Q125 204 126 188 L130 107 Q131 93 146 92Z'), 0.38, 0.04), COLORS.orange, { to: h });
      for (const s of [-1, 1]) solid(new T.CylinderGeometry(0.062, 0.062, 0.08, 20).rotateZ(Math.PI / 2), COLORS.steel, { at: [s * 0.3, py(146), 0], to: h });
      solid(slab(outline2D('M178 163 H244 Q256 163 256 176 Q256 189 244 189 H178 Q166 189 166 176 Q166 163 178 163Z'), 0.03, 0.008), '#26306b', { at: [0, 0, 0.19], fat: 0.007, to: h });
      for (let i = 0; i < 5; i++) { const m = solid(box(0.018, 0.045, 0.012, 0.005), '#ffe2b8', { at: [px(183 + i * 14), py(176), 0.211], fat: 0, shadow: false, to: h }); this.bars.push(m); }

      // eyes
      const e = part('eyes', skull);
      const eye = (x, y, r, look) => {
        const q = new T.Group(), g = new T.Group(); q.position.set(px(x), py(y), 0.185); q.add(g); e.add(q); this.eyes.push({ q, g, r: r * U });
        const ball = solid(new T.SphereGeometry(r * U, 26, 18), COLORS.white, { fat: 0.009, shadow: false, to: q }); ball.scale.z = 0.5;
        const iris = solid(new T.SphereGeometry(r * U * 0.55, 20, 14), COLORS.blue, { at: [look, -0.004, r * U * 0.36], fat: 0.004, shadow: false, to: g }); iris.scale.z = 0.45; iris.userData.pen = true;
        solid(new T.SphereGeometry(r * U * 0.27, 14, 10), '#1d2558', { at: [look, -0.004, r * U * 0.55], fat: 0, shadow: false, to: g }).scale.z = 0.5;
        only(solid(new T.SphereGeometry(r * U * 0.13, 10, 8), '#ffffff', { at: [look - r * U * 0.2, r * U * 0.18, r * U * 0.66], fat: 0, shadow: false, to: g }));
      };
      eye(178, 133, 24, 0.008); eye(243, 130, 18, 0.006);
      only(solid(tube([[px(229), py(106), 0.2], [px(244), py(99), 0.21], [px(258), py(107), 0.2]], 0.011, 14), '#1d2558', { fat: 0, shadow: false, to: e }));

      // brain under glass
      const br = part('brain', skull);
      const bumps = [[-0.075, 0.05, 0.03, 0.062], [-0.105, 0.03, -0.03, 0.055], [-0.05, 0.095, -0.01, 0.06], [-0.045, 0.045, 0.08, 0.05], [-0.06, 0.04, -0.08, 0.055]];
      for (const [x, y, z, r] of bumps) for (const s of [1, -1]) solid(new T.SphereGeometry(r, 16, 12), COLORS.pink, { at: [px(212) + s * x, py(88) + y, z], fat: 0.006, shadow: false, to: br });
      solid(new T.CylinderGeometry(0.225, 0.232, 0.042, 40), COLORS.steel, { at: [px(212), py(89), 0], to: br });
      const glass = new T.Mesh(new T.SphereGeometry(0.21, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { rim: { value: new T.Color('#1d2558') }, tint: { value: new T.Color('#bfe8ff') } },
        vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform vec3 rim; uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = 1. - max(dot(normalize(n), normalize(v)), 0.); float edge = smoothstep(.62, .74, f); float shine = smoothstep(.93, .96, dot(normalize(n), normalize(vec3(-.45,.55,.7)))); vec3 c = mix(mix(tint, vec3(1.), shine), rim, edge); gl_FragColor = vec4(c, mix(.13 + shine * .55, 1., edge));\n#include <colorspace_fragment>\n}',
      }));
      glass.position.set(px(212), py(88), 0); glass.userData.own = true; glass.renderOrder = 3; br.add(glass); this.glass = glass;

      // antenna
      const an = part('antenna', skull), [rod, wire] = joint(an, 0.33, py(134), 0); this.rod = rod;
      solid(tube([[0.33, py(134), 0], [0.35, py(112), 0], [0.315, py(92), 0], [0.365, py(74), 0], [0.385, py(56), 0]], 0.012, 40), '#46528f', { fat: 0.006, to: wire });
      solid(new T.SphereGeometry(0.052, 20, 16), COLORS.red, { at: [0.39, py(42), 0], to: wire });
      this.waves = [0.1, 0.15].map(r => { const m = solid(new T.TorusGeometry(r, 0.009, 8, 20, Math.PI * 0.6), COLORS.purple, { at: [0.39, py(42), 0], rot: [0, 0, -Math.PI * 0.3], fat: 0, shadow: false, to: wire }); return only(m); });

      // arms: bendy hoses with three-finger hands
      const ar = part('arms', torso);
      const arm = (pts, hand) => {
        const [shoulder, sleeve] = joint(ar, ...pts[0]);
        solid(tube(pts, 0.03, 30), '#cfd8f2', { fat: 0.009, to: sleeve });
        const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
        for (let i = 1; i < 8; i++) { const p = c.getPointAt(i / 8), t = c.getTangentAt(i / 8), m = solid(new T.TorusGeometry(0.031, 0.007, 6, 18), '#8f9fce', { fat: 0, shadow: false, to: sleeve }); m.position.copy(p); m.lookAt(p.clone().add(t)); }
        const q = new T.Group(); q.position.set(...hand.at); q.rotation.set(...hand.rot); sleeve.add(q);
        solid(new T.SphereGeometry(0.058, 18, 14), COLORS.yellow, { to: q });
        for (const a of [-0.6, 0, 0.6]) { const f = solid(new T.CapsuleGeometry(0.021, 0.07, 6, 12), COLORS.yellow, { at: [Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0], rot: [0, 0, -a], to: q }); f.userData.finger = a; }
        return { shoulder, hand: q };
      };
      this.armUp = arm([[-0.29, 0.66, 0], [-0.4, 0.64, 0.03], [-0.47, 0.72, 0.06], [-0.5, 0.83, 0.07]], { at: [-0.51, 0.88, 0.07], rot: [0, 0, 0.2] });
      this.armDown = arm([[0.29, 0.66, 0], [0.4, 0.65, 0.03], [0.465, 0.56, 0.07], [0.46, 0.45, 0.1]], { at: [0.46, 0.4, 0.1], rot: [0, 0, Math.PI - 0.12] });

      // battery
      const ba = part('battery', torso);
      solid(new T.CylinderGeometry(0.026, 0.026, 0.035, 14), COLORS.steel, { at: [px(270), py(241), front], fat: 0.006, to: ba });
      solid(box(0.125, 0.205, 0.05, 0.022), '#f4f6ff', { at: [px(270), py(277), front + 0.005], fat: 0.007, to: ba });
      for (let i = 0; i < 3; i++) only(solid(box(0.085, 0.036, 0.012, 0.006), COLORS.green, { at: [px(270), py(298 - i * 15.5), front + 0.032], fat: 0, shadow: false, to: ba }));
      only(solid(slab(outline2D('M275 252 L261 279 H270 L266 301 L281 273 H272Z'), 0.018, 0.003), COLORS.yellow, { at: [0, 0, front + 0.044], fat: 0.005, shadow: false, to: ba }));

      // screen
      const sc = part('screen', torso);
      solid(box(0.345, 0.245, 0.045, 0.03), COLORS.frame, { at: [px(188), py(273), front], fat: 0.007, to: sc });
      const heart = plate(words((c, W, H) => {
        c.fillStyle = '#141b4d'; c.fillRect(0, 0, W, H); c.fillStyle = '#ff6b9a'; const s = 24;
        ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') c.fillRect(W / 2 - 3.5 * s + x * s, H / 2 - 3 * s + y * s, s + 0.5, s + 0.5); }));
      }, 320, 208), 0.285, 0.185, [px(188), py(273), front + 0.026], sc); only(heart);
      solid(box(0.285, 0.185, 0.006, 0.01), COLORS.dark, { at: [px(188), py(273), front + 0.022], fat: 0, shadow: false, to: sc });

      // jetpack
      const j = part('jet', torso); this.flames = [];
      for (const s of [-1, 1]) {
        const q = new T.Group(); q.position.set(s * 0.15, 0.52, -D - 0.085); j.add(q);
        solid(new T.CylinderGeometry(0.085, 0.085, 0.3, 24), COLORS.red, { to: q });
        solid(new T.CylinderGeometry(0.087, 0.087, 0.06, 24), COLORS.white, { at: [0, 0.04, 0], fat: 0.005, to: q });
        solid(new T.ConeGeometry(0.085, 0.15, 24), COLORS.red, { at: [0, 0.225, 0], to: q });
        solid(new T.CylinderGeometry(0.06, 0.09, 0.06, 24), COLORS.steel, { at: [0, -0.18, 0], to: q });
        const f = only(solid(new T.ConeGeometry(0.055, 0.2, 16).rotateX(Math.PI), '#ffb224', { at: [0, -0.31, 0], fat: 0.006, shadow: false, to: q })); f.userData.flame = true; f.visible = false; this.flames.push(f);
      }
      // stars after a bump
      this.stars = new T.Group(); this.stars.visible = false; this.stars.position.y = py(88); skull.add(this.stars);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; solid(once('star', () => slab(star(5, 0.075, 0.034), 0.024, 0.004)), i % 2 ? '#ffffff' : COLORS.yellow, { at: [Math.cos(a) * 0.4, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.4], fat: 0.009, shadow: false, to: this.stars }); }
      this.heading = 0; this.got = new Set(); this.springs = {}; this.still();
    }
    // Paint the parts: won ones are real, the rest is a pen drawing
    dress(got, theme) {
      this.got = got;
      for (const [id, q] of Object.entries(this.parts)) {
        const real = got.has(id);
        q.traverse(m => {
          if (!m.isMesh) return;
          if (m.userData.only) { m.visible = real && !m.userData.flame; if (!m.userData.color) return; }
          if (m === this.glass) { m.material.uniforms.tint.value.set(real ? '#bfe8ff' : '#e4eaff'); return; }
          if (m.userData.color) m.material = real ? toon(m.userData.color) : m.userData.pen ? pen('#3f56c4') : drawn(m.userData.color);
          else if (m.userData.fat) m.material = line(theme.ink, m.userData.fat);
        });
      }
    }
    turnTo(a) { this.heading = a; this.root.rotation.y = a; }
    // Back to a quiet robot, after he was put somewhere
    still() {
      Object.assign(this, { flying: false, afloat: false, hands: 0, dizzy: 0, squint: 0, look: 0, shake: 0, v: 0, way: 0 }); this.springs = {}; this.was = null;
      this.tilt.position.set(0, 0, 0); this.tilt.rotation.set(0, 0, 0); this.root.scale.setScalar(1);
    }
    // A spring runs after its goal, flies a little past it and comes back
    spring(name, goal, dt, k, c) { const s = this.springs[name] = this.springs[name] || { x: 0, v: 0 }; for (let i = 0; i < 2; i++) { s.v += ((goal - s.x) * k - s.v * c) * dt / 2; s.x += s.v * dt / 2; } return s.x; }
    kick(v) { this.spring('squash', 0, 0, 0, 0); this.springs.squash.v += v; } // below zero: he gets flat, above: long
    ouch() { this.dizzy = 1.7; this.squint = 0.55; }
    // Everything that moves by itself. Lean, wobble and turning wheels come from the way he really moves.
    live(dt, t, { talking, listening, idle }) {
      const p = this.root.position, h = this.root.rotation.y, tp = this.tilt.position, now = { x: p.x, z: p.z, h, d: tp.z }, w0 = this.was || now, sin = Math.sin, lim = (x, m) => Math.max(-m, Math.min(m, x)); this.was = now;
      const speed = ((now.x - w0.x) * sin(h) + (now.z - w0.z) * Math.cos(h) + now.d - w0.d) / dt, turn = (h - w0.h) / dt;
      for (const w of this.wheels) w.q.rotation.x += (speed - turn * w.x) * dt / w.r;
      this.v += (speed - this.v) * Math.min(1, dt * 9); this.way += Math.abs(speed) * dt; // the body is always a little late
      const push = lim((this.v - speed) * 0.12, 0.2), roll = Math.min(1, Math.abs(speed)), lean = this.spring('lean', push, dt, 170, 11), sway = this.spring('sway', lim(turn * 0.014, 0.1), dt, 150, 10);
      this.bodyG.rotation.set(lean, 0, sway); this.bodyG.position.y = AXLE + (this.flying ? 0 : (sin(t * 2.2) * 0.5 + 0.5) * 0.008 + Math.abs(sin(this.way * Math.PI * 2)) * 0.011 * roll);
      const q = lim(this.spring('squash', 0, dt, 330, 13), 0.3); this.tilt.scale.set(1 - q * 0.55, 1 + q, 1 - q * 0.55);
      // head: looks where he is going to turn, listens, talks
      const slot = Math.floor(t / 2.6), glance = idle ? [0, 0.7, 0, -0.8, 0.3, 0, -0.4][slot * 5 % 7] : 0, look = this.spring('look', this.look || glance, dt, 130, 15);
      this.headG.rotation.set(-lean * 0.6 + (talking ? sin(t * 8.5) * 0.035 : 0), look * 0.5 + this.shake, this.spring('ear', listening ? 0.17 : 0, dt, 110, 10) - sway * 0.5 + (talking ? sin(t * 9) * 0.02 : 0));
      this.squint = Math.max(0, this.squint - dt); const shut = this.squint > 0 ? 0.14 : (t % 4.6) > 4.45 ? 0.1 : 1, up = this.spring('gaze', listening ? 0.7 : 0, dt, 120, 14);
      for (const e of this.eyes) { e.q.scale.y = shut; e.g.position.set(lim(look, 1) * e.r * 0.3, up * e.r * 0.25, 0); }
      this.bars.forEach((b, i) => { b.scale.y = talking ? 0.35 + Math.abs(sin(t * 17 + i * 1.7)) * 1.25 : 1; });
      this.rod.rotation.set(this.spring('rodx', push * 2.6, dt, 120, 4), 0, this.spring('rodz', lim(turn * 0.05, 0.35) + (talking ? sin(t * 14) * 0.05 : 0), dt, 120, 4));
      this.waves.forEach((w, i) => { w.scale.setScalar(1 + ((t * (listening ? 1.8 : 0.8) + i * 0.5) % 1) * 0.25); });
      // arms: swing on the way, go up when he is happy or scared
      const hands = this.spring('hands', this.hands, dt, 200, 15), swing = this.spring('swing', push * 2.2, dt, 100, 7), wave = hands * sin(t * 19) * 0.16;
      this.armDown.shoulder.rotation.set(swing + sin(this.way * Math.PI * 2) * 0.2 * roll, 0, hands * 2.1 + wave); this.armUp.shoulder.rotation.set(swing * 0.6, 0, -hands * 0.18 + wave + (talking ? sin(t * 9) * 0.1 : 0));
      this.armUp.hand.rotation.z = 0.2 + sin(t * (talking ? 9 : 2)) * (talking ? 0.28 : 0.07);
      this.dizzy = Math.max(0, this.dizzy - dt); this.stars.visible = this.dizzy > 0; if (this.stars.visible) { this.stars.rotation.y = -t * 4.2; this.stars.scale.setScalar(Math.min(1, this.dizzy * 4, (1.7 - this.dizzy) * 7 + 0.01)); for (const s of this.stars.children) s.rotation.y = t * 7; }
      if (this.afloat) { tp.y = sin(t * 2.7) * 0.035; this.tilt.rotation.z = sin(t * 1.9) * 0.08; this.tilt.rotation.x = sin(t * 2.3) * 0.04; }
      this.flames.forEach((f, i) => { f.visible = this.flying; f.scale.set(1, 1.2 + sin(t * 31 + i) * 0.35, 1); });
    }
  }

  // ---------- the desk ----------
  const HEADING = [Math.PI / 2, 0, -Math.PI / 2, Math.PI]; // E S W N
  class Stage3D extends StageBase {
    constructor() {
      super(); this.is3D = true;
      const r = this.r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; this.el.append(r.domElement); r.domElement.setAttribute('aria-hidden', 'true');
      const s = this.s = new T.Scene(); s.fog = new T.Fog('#ffffff', 14, 34);
      this.cam = new T.PerspectiveCamera(30, 1, 0.1, 80);
      s.add(new T.HemisphereLight('#ffffff', '#cdd6ff', 1.75));
      this.sun = new T.DirectionalLight('#fff3dc', 2.1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02; s.add(this.sun, this.sun.target);
      this.ground = new T.Mesh(new T.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new T.MeshBasicMaterial()); s.add(this.ground);
      this.shade = new T.Mesh(new T.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.18, color: '#1d2558' })); this.shade.position.y = 0.004; this.shade.receiveShadow = true; s.add(this.shade);
      this.world = new T.Group(); s.add(this.world); this.bits = new T.Group(); s.add(this.bits); this.marks = new T.Group(); s.add(this.marks);
      this.robot = new Robot(); s.add(this.robot.root);
      this.view = { az: 0.62, el: 0.52, dist: 8, target: new T.Vector3(), daz: 0, del: 0 }; this.want = null; this.gates = []; this.erasers = []; this.moving = []; this.quake = 0;
      this.high = { S: 1.45, l: 1.3, L: 1.15, F: 0.95, o: 0.45, X: 0.35, '#': 0.45, 1: 1, 2: 0.6, 3: 0.95, 4: 0.7, 5: 0.5, 6: 0.75 }; // for the finger that builds
      this.theme(); this.drag(); this.grip(this.r.domElement);
      new ResizeObserver(() => this.resize()).observe(this.el);
      document.fonts?.ready.then(() => { if (this.levels) this.build(); });
    }
    theme() {
      const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), hex = c => c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c;
      this.colors = { paper: hex(v('--paper')), grid: hex(v('--grid')), pen: hex(v('--pen')), ink: hex(v('--ol')), road: hex(v('--road')), text: hex(v('--ink')) };
      const c = this.colors, map = words((g, W) => { g.fillStyle = c.paper; g.fillRect(0, 0, W, W); g.strokeStyle = c.grid; g.lineWidth = 6; g.strokeRect(0, 0, W, W); }, 128, 128);
      map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(320, 320); map.anisotropy = 8; map.offset.set(0, 0);
      this.ground.material.map = map; this.ground.material.needsUpdate = true; this.s.fog.color.set(hex(v('--far')));
    }
    drag() {
      let on = null; const c = this.r.domElement; c.style.touchAction = 'pinch-zoom'; c.style.cursor = 'grab';
      c.addEventListener('pointerdown', e => { if (this.hand) return; on = { x: e.clientX, y: e.clientY, a: this.view.daz, l: this.view.del }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; });
      c.addEventListener('pointermove', e => { if (!on) return; this.view.daz = on.a - (e.clientX - on.x) * 0.008; this.view.del = Math.max(-0.3, Math.min(0.75, on.l + (e.clientY - on.y) * 0.004)); });
      const off = e => { if (on && e.type === 'pointerup' && Math.hypot(e.clientX - on.x, e.clientY - on.y) < 6) this.onTap?.(); on = null; c.style.cursor = 'grab'; }; c.addEventListener('pointerup', off); c.addEventListener('pointercancel', off);
    }
    // The place on the desk (or h above it) under a point of the window
    groundAt(X, Y, h = 0) {
      const b = this.r.domElement.getBoundingClientRect(), ray = this.ray = this.ray || new T.Raycaster(); ray.setFromCamera(new T.Vector2((X - b.left) / b.width * 2 - 1, 1 - (Y - b.top) / b.height * 2), this.cam);
      const { origin: o, direction: d } = ray.ray, k = (h - o.y) / d.y; return k > 0 ? { x: o.x + d.x * k, z: o.z + d.z * k } : null;
    }
    // A blue frame around the square under the finger
    point(q) {
      if (!this.frame3) { const s = roundRect(1.02, 1.02, 0.17); s.holes.push(roundRect(0.86, 0.86, 0.1)); this.frame3 = new T.Mesh(new T.ShapeGeometry(s, 6).rotateX(-Math.PI / 2), flat(this.colors.pen)); this.frame3.position.y = 0.075; this.s.add(this.frame3); }
      this.frame3.visible = !!q; if (q) { this.frame3.position.x = q.x + this.offset.x; this.frame3.position.z = q.z + this.offset.z; }
    }
    nudge() { this.robot.kick(-2.2); }
    resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.view.up = null; this.cam.updateProjectionMatrix(); if (this.framing) this.frameOn(...this.framing, true); }
    setParts(got) { this.got = new Set(got); this.robot.dress(this.got, this.colors); }

    // ----- building the road from maps -----
    load(levels, { mode = 'road', at = 0, notes = true, glide = false } = {}) { // glide: the camera goes there slowly
      const v = this.view; this.settle(); this.hush(); this.levels = levels; this.notes = notes; if (glide) { v.caz += v.daz; v.cel += v.del; } v.daz = v.del = 0; if (this.frame3) this.frame3.visible = false;
      this.build(); this.clearMarks();
      this.enter(at);
      this.frameOn(mode === 'road' ? 'level' : mode, at, !glide);
    }
    build() {
      const old = [...this.world.children]; this.world.clear(); old.forEach(forget); this.gates = []; this.erasers = []; this.moving = [];
      this.layout(); this.levels.forEach((l, i) => { if (i) { const q = this.levels[i - 1]; this.tile(q.offset.x + q.end.x + 1, q.offset.z + q.end.z); } this.level(l); });
      this.robot.dress(this.got, this.colors);
    }
    tile(x, z, color = this.colors.road) { return solid(once('tile', () => slab(roundRect(0.9, 0.9, 0.13), 0.05, 0.012).rotateX(-Math.PI / 2)), color, { at: [x, 0.026, z], fat: 0.007, shadow: false, to: this.world }); }
    level(l) {
      const g = this.world, { x: ox, z: oz } = l.offset, box3 = l.box = new T.Box3(); l.cells = new Map(); if (l.grid) this.squares(l);
      l.map.forEach((row, z) => [...row].forEach((c, x) => {
        if (c === ' ') return;
        box3.expandByPoint(new T.Vector3(x + ox - 0.5, 0, z + oz - 0.5)); box3.expandByPoint(new T.Vector3(x + ox + 0.5, 1.5, z + oz + 0.5)); this.cell(l, c, x, z);
      }));
      const lo = { x: box3.min.x, z: box3.min.z }, hi = { x: box3.max.x, z: box3.max.z }, mid = (lo.x + hi.x) / 2, sx = l.start.x + ox, sz = l.start.z + oz;
      if (l.maze) l.eye = { az: 0.36, el: 0.98 };
      if (l.signal && !l.desk) { this.tower(l, sx + 2.3, sz - 1.5); box3.expandByPoint(new T.Vector3(sx + 2.3, 2.6, sz - 1.7)); }
      if (l.book && !l.desk) this.logbook(l, l.book === 'road' ? [mid, lo.z - 0.75] : [sx + 1.85, sz - 0.75]);
      if (l.screen && !l.desk) this.bigScreen(l, sx + 0.85, sz - 0.3);
      if (l.sill) this.window(l, l.end.x + ox, l.end.z + oz);
      if (l.desk) { this.around(l, lo, hi); return; }
      const clear = !(l.book || l.screen || l.sill || l.signal);
      if (l.river) this.river(l);
      if (l.props === 'case') this.pencilCase(l.start.x + ox, l.start.z + oz);
      if (l.name && this.notes) this.note(l.name, ...(l.sill ? [hi.x + 1.1, hi.z - 0.3] : [lo.x + 0.9, lo.z - 0.75]));
      if (l.screen) return;
      if (clear) this.pencil(mid + 0.5, lo.z - (l.river ? 4.2 : 1.9), 0.1, COLORS.red, 3); this.pencil(hi.x + (l.next ? 0.2 : 1.1), hi.z + 1.5, -0.45, COLORS.green, 2.4); if (!l.river) this.sharpener(lo.x - 0.4, hi.z + 1.1);
      this.clip(mid - 0.6, hi.z + 0.95, 0.5);
    }
    // One square and what stands on it. On a desk of the sandbox every square is a group, so that it can change alone
    cell(l, c, x, z) {
      const X = x + l.offset.x, Z = z + l.offset.z, key = `${X},${Z}`, all = this.world, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => /[^ ltX1-6~]/.test((l.map[z + b] || '')[x + a] || ' ')); let g = all;
      if (l.desk) {
        const old = l.cells.get(key); if (old) { all.remove(old); forget(old); l.cells.delete(key); for (const k of [l.kit.pins, l.kit.lamps, l.kit.things, l.kit.lights]) k.delete(key); this.erasers = this.erasers.filter(e => e.x !== X || e.z !== Z); }
        if (c === ' ') return null; g = this.world = new T.Group(); all.add(g); l.cells.set(key, g);
      }
      if (c === '=') { let n = 1; while (l.map[z][x - n] === '=') n++; this.ruler(X, Z, n); }
      else if (c === 'X') this.brick(X, Z);
      else if (c === '~') this.puddle(l, x, z);
      else if (c === 'l') this.lamp(l, X, Z, near[0] || [0, 1]);
      else if (c === 't' || THINGS[c - 1]) this.thing(l, X, Z, THINGS[c - 1] || (l.things || [])[l.kit.things.size]);
      else {
        this.tile(X, Z);
        if (c === 'o') this.roadPin(l, X, Z, near.some(n => n[0]));
        if (c === 'L') this.trafficLight(l, X, Z);
        if (c === 'A') this.arrowSign(X, Z, l.arrow === 'right' ? 1 : -1);
        if (c === '<' || c === '>') this.arrowSquare(X, Z, c);
        if (c === 'S') solid(new T.TorusGeometry(0.3, 0.016, 8, 40).rotateX(Math.PI / 2), this.colors.pen, { at: [X, 0.055, Z], fat: 0, shadow: false, to: g });
        if (c === 'F' || c === 'E') this.flag(X, Z, l.desk);
        if (c === '#') this.eraser(X, Z);
        if (c === 'p') this.pin(X, Z - 0.62);
        if (c === 'G') this.gate(X, Z);
      }
      this.world = all; return g;
    }
    // The desk has changed: these squares are built again, and their neighbors, because lamps look at the road and ink flows together
    redraw(l, all) {
      const did = new Set(); for (const q of all) did.add(`${q.x},${q.z}`);
      for (const { x, z, c } of all) { const g = this.cell(l, c, x, z), X = x + l.offset.x, Z = z + l.offset.z; if (g) this.tween(420, (e, k) => { const s = Math.max(0.01, 0.6 + 0.4 * boing(k)); g.scale.setScalar(s); g.position.set(X * (1 - s), 0, Z * (1 - s)); }); }
      for (const { x, z } of all) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${z + b}`, c = (l.map[z + b] || '')[x + a]; if (c && 'lo~'.includes(c) && !did.has(k)) { did.add(k); this.cell(l, c, x + a, z + b); } }
    }
    // Empty squares, where the child can build
    squares(l) {
      const [w, h] = [l.w, l.map.length], map = words((c, W, H) => { const s = W / w; c.lineWidth = 4; c.strokeStyle = '#8fa8ea'; c.setLineDash([11, 9]); for (let x = 0; x < w; x++) for (let z = 0; z < h; z++) { c.beginPath(); c.fillStyle = '#ffffff'; const a = x * s + 6, b = z * s + 6, q = s - 12, r = 14; c.moveTo(a + r, b); c.arcTo(a + q, b, a + q, b + q, r); c.arcTo(a + q, b + q, a, b + q, r); c.arcTo(a, b + q, a, b, r); c.arcTo(a, b, a + q, b, r); c.closePath(); c.fill(); c.stroke(); } }, w * 112, h * 112);
      const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(l.offset.x + w / 2 - 0.5, 0.008, l.offset.z + h / 2 - 0.5); this.world.add(m);
    }
    // What the program of the sandbox needs stands behind the desk: the big screen, the logbook, the radio tower
    around(l, lo, hi) {
      const mid = (lo.x + hi.x) / 2, one = l.w === 1 && l.map.length === 1, back = lo.z - 0.35, tall = this.cam.aspect < 1.2, big = one ? 1 : Math.max(1.25, tall ? Math.min(1.8, (hi.x - lo.x) * 0.23) : 0), W = 3.42 * big; let right = hi.x, left = lo.x; // a high window has room for a big screen
      if (l.screen) { const x = one ? hi.x + 0.35 : mid - W / 2; this.bigScreen(l, x, one ? l.start.z + l.offset.z - 0.3 : back, big, one ? 0 : 0.75); right = Math.max(right, x + W); left = Math.min(left, x); if (!one) l.eye = { az: 0.16, el: 0.42 }; }
      if (l.book) { const b = one ? 1 : 1.6, w = 1.2 * b, x = l.screen ? left - w - 0.15 : one ? hi.x + 1.35 : mid; this.logbook(l, [x, one && !l.screen ? l.start.z + l.offset.z - 0.75 : back - 0.35 * b], b); left = Math.min(left, x - w); right = Math.max(right, x + w); }
      if (l.signal) { const x = right + 0.6, z = one ? l.start.z + l.offset.z - 1 : back; this.tower(l, x, z); l.box.expandByPoint(new T.Vector3(x + 0.3, 2.3, z)); }
      if (!l.screen && (l.map.length > 3 || /X/.test(l.map.join('')))) l.eye = { az: 0.12, el: 1 };
      const d = l.whole; this.pencil(d.x + d.w / 2 - 0.2, d.z - 1.5, 0.1, COLORS.red, 3); this.pencil(d.x + d.w + 0.7, d.z + d.h + 0.6, -0.45, COLORS.green, 2.4); this.sharpener(d.x - 1.1, d.z + d.h - 0.2); this.clip(d.x + d.w / 2 - 1, d.z + d.h + 0.35, 0.5);
    }
    flag(X, Z, near) { // near: in the front corner, so that from above it is clear where it stands
      const g = this.world, x = X + (near ? 0.36 : 0.33), z = Z + (near ? 0.3 : -0.33);
      solid(new T.CylinderGeometry(0.018, 0.018, 0.95, 10), '#8f9fce', { at: [x, 0.5, z], fat: 0.007, to: g });
      const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.42, 0.13); s.lineTo(0, 0.27); s.lineTo(0, 0); const f = solid(slab(s, 0.02, 0.004), COLORS.red, { at: [x + 0.01, 0.68, z], rot: [0, -0.25, 0], fat: 0.008, to: g }); this.moving.push(t => { f.rotation.y = -0.25 + Math.sin(t * 3) * 0.14; });
      solid(new T.SphereGeometry(0.038, 14, 10), COLORS.yellow, { at: [x, 0.99, z], fat: 0.007, to: g });
    }
    eraser(X, Z) {
      const q = new T.Group(); q.position.set(X, 0.24, Z); q.rotation.y = ((X * 7 + Z * 13) % 5 - 2) * 0.14; this.world.add(q);
      solid(box(0.66, 0.36, 0.44, 0.06), COLORS.rubber, { to: q }); solid(box(0.4, 0.385, 0.465, 0.03), '#4a7df0', { at: [0.1, 0, 0], to: q }); solid(box(0.05, 0.392, 0.472, 0.02), '#ffffff', { at: [-0.02, 0, 0], fat: 0, to: q });
      this.erasers.push({ x: X, z: Z, q });
    }
    pin(x, z, color = COLORS.red) { const g = new T.Group(); g.position.set(x, 0, z); this.world.add(g); solid(new T.CylinderGeometry(0.012, 0.004, 0.3, 8), '#8f9fce', { at: [0, 0.15, 0], fat: 0.005, to: g }); solid(new T.CylinderGeometry(0.075, 0.1, 0.16, 18), color, { at: [0, 0.38, 0], to: g }); solid(new T.CylinderGeometry(0.12, 0.12, 0.035, 20), color, { at: [0, 0.47, 0], to: g }); return g; }

    // ----- chapters 4 to 10: lights, pins, lamps, the radio tower, the logbook, the screen, the maze, the window -----
    // A soft light that always looks at you
    glow(size, color, to, at) {
      const m = new T.Sprite(once('glow' + color, () => new T.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, map: words((c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, color); g.addColorStop(0.4, color + '88'); g.addColorStop(1, color + '00'); c.fillStyle = g; c.fillRect(0, 0, W, W); }, 128, 128) })));
      m.scale.setScalar(size); m.position.set(...at); m.visible = false; to.add(m); return m;
    }
    // A number or a word in the air
    sign(text, high = 0.5) {
      const wide = Math.max(1, String(text).length * 0.62), map = once('sign' + text, () => words((c, W, H) => { c.font = '800 150px "Shantell Sans", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 34; c.strokeStyle = '#ffffff'; c.strokeText(text, W / 2, H * 0.7); c.lineWidth = 14; c.strokeStyle = '#1d2558'; c.strokeText(text, W / 2, H * 0.7); c.fillStyle = '#ffe04a'; c.fillText(text, W / 2, H * 0.7); }, Math.round(220 * wide), 220));
      const m = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); m.renderOrder = 5; m.scale.set(high * wide, high, 1); return m;
    }
    pop(text, x, y, z) { const m = this.sign(text), w = m.scale.x / m.scale.y; this.s.add(m); this.tween(720, (e, k) => { const h = 0.52 * (k < 0.3 ? boing(k / 0.3) : k > 0.8 ? (1 - k) * 5 : 1); m.position.set(x, y + 0.45 * e, z); m.scale.set(h * w, h, 1); if (k === 1) this.s.remove(m); }); }
    trafficLight(l, X, Z) { // on a desk of the sandbox it is smaller and stands on its own square
      const q = new T.Group(), now = l.kit.now || (l.lights || ['green'])[0]; if (l.desk) { q.position.set(X - 0.37, 0, Z + 0.3); q.scale.setScalar(0.62); } else q.position.set(X, 0, Z - 0.7); q.rotation.y = 0.3; this.world.add(q);
      solid(new T.CylinderGeometry(0.07, 0.07, 1, 18), '#ffffff', { at: [0, 0.5, 0], to: q }); solid(new T.CylinderGeometry(0.082, 0.082, 0.3, 18), COLORS.purple, { at: [0, 0.15, 0], to: q }); solid(box(0.5, 0.94, 0.26, 0.09), '#36418f', { at: [0, 1.42, 0], to: q });
      const lamp = (y, c, dim) => ({ m: solid(new T.SphereGeometry(0.17, 24, 18), dim, { at: [0, 1.42 + y, 0.09], fat: 0.008, shadow: false, to: q }), on: flat(c), off: toon(dim), glow: this.glow(0.66, c, q, [0.04, 1.42 + y, 0.46]) });
      l.kit.lights.set(`${X},${Z}`, { q, size: q.scale.x, red: lamp(0.21, '#ff3b4a', '#75365a'), green: lamp(-0.21, '#2ee67d', '#2c666a') });
      if (!l.desk) solid(box(0.08, 0.72, 0.012, 0.004).rotateX(-Math.PI / 2), '#ffffff', { at: [X - 0.36, 0.057, Z], fat: 0, shadow: false, to: this.world }); this.lightIs(l, now);
    }
    lightIs(l, color) { l.kit.now = color; for (const k of l.kit.lights.values()) for (const c of ['red', 'green']) { k[c].m.material = c === color ? k[c].on : k[c].off; k[c].glow.visible = c === color; } }
    light(color) { const k = this.here?.kit; if (!k?.lights.size || k.now === color) return; this.lightIs(this.here, color); this.sound('light', color); for (const q of k.lights.values()) this.tween(420, (e, t) => { q.q.scale.y = q.size * (1 + 0.1 * Math.sin(t * Math.PI * 2) * (1 - t)); }); }
    // A square with an arrow that says left or right, like a road sign
    arrowSquare(X, Z, c) {
      const map = once('arrow' + c, () => words((g, W) => { g.translate(W / 2, W / 2); g.scale(c === '>' ? -W / 60 : W / 60, W / 60); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.fillStyle = COLORS.blue; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1d2558'; g.stroke(); g.beginPath(); g.moveTo(8, 13); g.lineTo(8, 2); g.quadraticCurveTo(8, -5, 1, -5); g.lineTo(-10, -5); g.moveTo(-4, -12); g.lineTo(-11, -5); g.lineTo(-4, 2); g.lineWidth = 5.5; g.strokeStyle = '#ffffff'; g.stroke(); }, 192, 192));
      const m = new T.Mesh(once('arrowp', () => new T.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2)), once('arrowm' + c, () => new T.MeshBasicMaterial({ map, transparent: true }))); m.position.set(X, 0.06, Z); this.world.add(m);
    }
    // A little lake of ink. Squares of ink next to each other flow together
    puddle(l, x, z) {
      const X = x + l.offset.x, Z = z + l.offset.z, ink = (a, b) => (l.map[z + b] || '')[x + a] === '~', put = (geo, a, b, c, y) => { const m = new T.Mesh(geo, flat(c)); m.position.set(X + a, y, Z + b); this.world.add(m); return m; }, wave = once('wave', () => box(0.3, 0.035, 0.004, 0.002).rotateX(-Math.PI / 2));
      put(once('ink', () => new T.ShapeGeometry(roundRect(1.02, 1.02, 0.3), 8).rotateX(-Math.PI / 2)), 0, 0, '#2b41cf', 0.012); for (const [a, b] of [[1, 0], [0, 1]]) if (ink(a, b)) put(once('ink2', () => new T.PlaneGeometry(1.02, 1.02).rotateX(-Math.PI / 2)), a / 2, b / 2, '#2b41cf', 0.012);
      put(wave, -0.14, -0.16, '#6f86ff', 0.02); put(wave, 0.17, 0.18, '#6f86ff', 0.02);
    }
    arrowSign(X, Z, way) {
      const s = new T.Shape(); [[-0.36, -0.1], [0.05, -0.1], [0.05, -0.25], [0.42, 0], [0.05, 0.25], [0.05, 0.1], [-0.36, 0.1]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const turn = -way * Math.PI / 2;
      const m = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), flat('#2541c4')); m.position.set(X, 0.058, Z); m.rotation.y = turn; m.scale.setScalar(0.9); this.world.add(m);
      const q = new T.Group(); q.position.set(X + 0.74, 0, Z); q.rotation.y = 0.62; this.world.add(q); solid(new T.CylinderGeometry(0.035, 0.035, 1, 10), COLORS.steel, { at: [0, 0.5, 0], to: q });
      solid(new T.CylinderGeometry(0.36, 0.36, 0.07, 40).rotateX(Math.PI / 2), COLORS.blue, { at: [0, 1.2, 0], to: q }); solid(new T.TorusGeometry(0.32, 0.022, 8, 44), '#ffffff', { at: [0, 1.2, 0.036], fat: 0, shadow: false, to: q });
      const a = new T.Mesh(new T.ShapeGeometry(s), flat('#ffffff')); a.position.set(0, 1.2, 0.042); a.rotation.z = 0.6 + (way > 0 ? Math.PI : 0); a.scale.setScalar(0.62); q.add(a);
    }
    roadPin(l, X, Z, row) { const n = l.kit.pins.size, g = this.pin(X + (row ? 0.05 : 0.4), Z + (row ? 0.38 : 0.05), [COLORS.red, COLORS.blue, COLORS.green, COLORS.purple, COLORS.yellow][n % 5]); g.position.y = 0.04; g.scale.setScalar(0.92); l.kit.pins.set(`${X},${Z}`, g); }
    lamp(l, X, Z, [dx, dz]) {
      const q = new T.Group(); q.position.set(X + dx * 0.16, 0, Z + dz * 0.16); q.rotation.y = Math.atan2(dx, dz); this.world.add(q); // its front looks at the road
      solid(new T.CylinderGeometry(0.17, 0.2, 0.09, 24), '#36418f', { at: [0, 0.045, 0], to: q }); solid(tube([[0, 0.05, 0], [0, 0.7, 0], [0, 1.12, 0.03], [0, 1.3, 0.16], [0, 1.24, 0.3]], 0.032, 30), '#36418f', { to: q });
      solid(new T.CylinderGeometry(0.07, 0.2, 0.17, 24), COLORS.teal, { at: [0, 1.2, 0.32], to: q }); const bulb = solid(new T.SphereGeometry(0.105, 20, 14), '#8790bd', { at: [0, 1.09, 0.32], fat: 0.007, shadow: false, to: q });
      solid(box(0.15, 0.2, 0.06, 0.02), '#ffffff', { at: [0, 0.52, 0.03], fat: 0.007, to: q }); const button = solid(new T.CylinderGeometry(0.045, 0.045, 0.05, 16).rotateX(Math.PI / 2), COLORS.red, { at: [0, 0.52, 0.075], fat: 0.005, shadow: false, to: q });
      const spot = new T.Mesh(once('spot', () => new T.CircleGeometry(0.62, 36).rotateX(-Math.PI / 2)), once('spotm', () => new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0.75, depthWrite: false }))); spot.position.set(0, 0.01, 0.3); spot.visible = false; q.add(spot);
      l.kit.lamps.set(`${X},${Z}`, { q, bulb, button, spot, glow: this.glow(1.35, '#ffd84a', q, [0, 1.08, 0.42]) });
    }
    shine(k, on) { k.bulb.material = on ? flat('#ffe45c') : toon('#8790bd'); k.glow.visible = k.spot.visible = on; }
    tower(l, X, Z) {
      const q = new T.Group(); q.position.set(X, 0, Z); this.world.add(q); const top = 2.05, legs = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2 + 0.5; return [Math.cos(a) * 0.44, Math.sin(a) * 0.44]; }), at = (i, y) => [legs[i % 3][0] * (1 - y / top * 0.86), y, legs[i % 3][1] * (1 - y / top * 0.86)];
      const bar = (a, b, r, c) => { const v = new T.Vector3(...a), w = new T.Vector3(...b), m = solid(new T.CylinderGeometry(r, r, v.distanceTo(w), 8), c, { fat: 0.006, to: q }); m.position.copy(v).add(w).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(v).normalize()); };
      for (let i = 0; i < 3; i++) { bar(at(i, 0), at(i, top), 0.034, COLORS.red); [0.5, 1, 1.45].forEach((y, k) => { bar(at(i, y), at(i + 1, y), 0.02, '#ffffff'); bar(at(i, [0, 0.5, 1][k]), at(i + 1, y), 0.014, '#ffffff'); }); }
      solid(new T.SphereGeometry(0.1, 20, 14), COLORS.yellow, { at: [0, top + 0.1, 0], to: q });
      const rings = [0.24, 0.38, 0.52].flatMap((r, i) => [0, 1].map(k => { const m = new T.Mesh(new T.TorusGeometry(r, 0.018, 8, 22, Math.PI * 0.55), flat('#7b5ce0')); m.position.set(0, top + 0.1, 0); m.rotation.set(0, 0.6, (k ? Math.PI : 0) - Math.PI * 0.275); m.userData.i = i; q.add(m); return m; }));
      l.kit.tower = { x: X, y: top + 0.1, z: Z, hot: 0 }; this.moving.push((t, dt) => { const k = l.kit.tower; k.hot = Math.max(0, k.hot - dt); for (const m of rings) m.visible = k.hot > 0 ? Math.floor(t * 9) % 4 >= m.userData.i : (t * 0.8) % 1 > m.userData.i * 0.3; });
    }
    // Things to look at. Each one is a few simple shapes
    thing(l, X, Z, name) {
      const q = new T.Group(); q.position.set(X, 0, Z + 0.1); this.world.add(q); const ball = (r, c, at, o) => solid(new T.SphereGeometry(r, 20, 14), c, { at, to: q, ...o }), disk = (r, h, c, at, o) => solid(new T.CylinderGeometry(r, r, h, 30), c, { at, to: q, ...o });
      if (name === 'flower') { solid(new T.CylinderGeometry(0.03, 0.035, 0.7, 10), COLORS.green, { at: [0, 0.35, 0], to: q }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ball(0.125, COLORS.pink, [Math.cos(a) * 0.19, 0.82 + Math.sin(a) * 0.19, 0], { fat: 0.008 }).scale.z = 0.5; } ball(0.12, COLORS.yellow, [0, 0.82, 0.06], { fat: 0.008 }).scale.z = 0.6; ball(0.13, COLORS.green, [0.14, 0.3, 0], { fat: 0.008 }).scale.set(1, 0.42, 0.5); q.rotation.y = 0.4; }
      else if (name === 'dice') { const b = solid(box(0.56, 0.56, 0.56, 0.08), '#ffffff', { at: [0, 0.3, 0], to: q }), dot = (x, y, z) => { const m = new T.Mesh(once('pip', () => new T.SphereGeometry(0.05, 12, 8)), flat('#1d2558')); m.position.set(x, y, z); b.add(m); }; for (const [a, c] of [[-0.14, 0.14], [0, 0], [0.14, -0.14]]) dot(a, c, 0.275); for (const a of [-0.13, 0.13]) for (const c of [-0.13, 0.13]) dot(0.275, a, c); dot(0, 0.275, 0); q.rotation.y = 0.35; }
      else if (name === 'leaf') { const s = new T.Shape(); s.moveTo(0, -0.42); s.quadraticCurveTo(0.42, -0.12, 0, 0.5); s.quadraticCurveTo(-0.42, -0.12, 0, -0.42); solid(slab(s, 0.05, 0.015), COLORS.green, { at: [0, 0.5, 0], rot: [-0.25, 0.3, -0.35], to: q }); solid(box(0.025, 0.75, 0.02, 0.006), '#1f8f4a', { at: [0, 0.5, 0.045], rot: [-0.25, 0.3, -0.35], fat: 0, to: q }); }
      else if (name === 'coin') { disk(0.34, 0.09, COLORS.yellow, [0, 0.36, 0], { rot: [Math.PI / 2 - 0.12, 0, -0.5] }); solid(slab(star(5, 0.17, 0.075), 0.04, 0.008), '#e79a12', { at: [0.035, 0.37, 0.05], rot: [-0.12, 0.45, 0], fat: 0, to: q }); q.rotation.y = 0.1; }
      else if (name === 'candy') { ball(0.23, COLORS.orange, [0, 0.27, 0]); for (const s of [-1, 1]) solid(new T.ConeGeometry(0.17, 0.24, 16).rotateZ(s * Math.PI / 2), COLORS.pink, { at: [s * 0.32, 0.27, 0], to: q }); solid(new T.TorusGeometry(0.232, 0.022, 8, 30).rotateY(0.5), '#ffffff', { at: [0, 0.27, 0], fat: 0, to: q }); q.rotation.y = 0.5; }
      else if (name === 'button') { disk(0.36, 0.1, COLORS.teal, [0, 0.38, 0], { rot: [Math.PI / 2 - 0.2, 0, 0] }); solid(new T.TorusGeometry(0.31, 0.04, 10, 36), COLORS.mint, { at: [0, 0.39, 0.045], rot: [-0.2, 0, 0], fat: 0, to: q }); for (const x of [-0.09, 0.09]) for (const y of [-0.09, 0.09]) ball(0.04, '#1d2558', [x, 0.39 + y, 0.06 - y * 0.2], { fat: 0, shadow: false }); q.rotation.y = 0.45; }
      else ball(0.3, '#9aa3c7', [0, 0.2, 0]).scale.set(1.15, 0.8, 1);
      l.kit.things.set(`${X},${Z}`, q);
    }
    brick(X, Z) { const c = [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.green, COLORS.orange][Math.abs(X * 3 + Z * 7) % 5]; solid(once('brick', () => box(0.94, 0.3, 0.94, 0.05)), c, { at: [X, 0.15, Z], to: this.world }); solid(once('stud', () => new T.CylinderGeometry(0.24, 0.24, 0.1, 22)), c, { at: [X, 0.34, Z], fat: 0.008, to: this.world }); }
    // An open notebook: files are written here and read from here
    logbook(l, [X, Z], big = 1) {
      const W = 2.3, H = 1.7, q = new T.Group(); q.position.set(X, 0.86 * big, Z); q.scale.setScalar(big); q.rotation.set(-0.42, 0.1, 0, 'YXZ'); this.world.add(q);
      solid(box(W + 0.16, H + 0.14, 0.1, 0.05), COLORS.blue, { at: [0, 0, -0.07], to: q }); solid(box(W, H, 0.03, 0.02), '#ffffff', { fat: 0.006, to: q }); for (let i = 0; i < 9; i++) solid(new T.TorusGeometry(0.06, 0.014, 6, 16).rotateY(Math.PI / 2), COLORS.steel, { at: [-W * 0.42 + i * W * 0.105, H / 2 + 0.03, 0], fat: 0.005, shadow: false, to: q });
      const c = document.createElement('canvas'); c.width = 640; c.height = 473; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
      const m = new T.Mesh(new T.PlaneGeometry(W - 0.04, H - 0.04), new T.MeshBasicMaterial({ map })); m.position.z = 0.018; q.add(m);
      const pencil = new T.Group(); pencil.rotation.set(0.5, 0, -0.6); q.add(pencil); solid(new T.CylinderGeometry(0.045, 0.045, 0.6, 6), COLORS.yellow, { at: [0, 0.42, 0], to: pencil }); solid(new T.ConeGeometry(0.045, 0.12, 6).rotateX(Math.PI), COLORS.wood, { at: [0, 0.06, 0], to: pencil }); pencil.visible = false;
      l.kit.book = { q, c, map, pencil, W, H, name: '', text: '', mark: -1 }; const first = l.page || Object.entries(l.files || {})[0]; if (first) Object.assign(l.kit.book, { name: first[0], text: first[1] }); this.page(l.kit.book);
      for (const a of [-1, 1]) l.box.expandByPoint(new T.Vector3(X + a * W * big * 0.5, 1.75 * big, Z - 0.3 * big));
    }
    // Draws the page and says where the last letter stands
    page(k) {
      const g = k.c.getContext('2d'), W = k.c.width, H = k.c.height, row = 54, all = k.text.split('\n'); if (all[all.length - 1] === '') all.pop();
      const from = Math.max(0, Math.min(k.mark >= 0 ? k.mark - 3 : Infinity, all.length - 7)), lines = all.slice(from, from + 7), last = Math.max(1, lines.length);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#cfe0f6'; g.lineWidth = 3; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(0, 20 + i * row); g.lineTo(W, 20 + i * row); g.stroke(); } g.strokeStyle = '#d42c38'; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, H); g.stroke();
      g.font = '800 38px "Shantell Sans", sans-serif'; g.fillStyle = '#2541c4'; g.fillText(k.name || 'Logbook', 82, 60); g.font = '600 38px "Shantell Sans", sans-serif';
      lines.forEach((t, i) => { const y = 60 + (i + 1) * row; if (from + i === k.mark) { g.fillStyle = '#ffe04a'; g.fillRect(74, y - 38, W - 90, 50); } g.fillStyle = '#1d2558'; g.fillText(t, 82, y, W - 96); });
      k.map.needsUpdate = true; const x = 82 + Math.min(W - 96, g.measureText(lines[last - 1] || '').width); return [(x / W - 0.5) * k.W, (0.5 - (60 + last * row) / H) * k.H];
    }
    async book(e) {
      const k = this.here?.kit.book, era = this.era, r = this.robot, how = e.book; if (!k) return; const old = k.name === e.name ? k.text : '';
      r.look = 0.7; k.name = e.name; k.mark = -1;
      if (how === 'write') {
        k.text = old + e.text; k.pencil.visible = true; this.sound('write', e.text.trim().length); const n = e.text.length;
        await this.tween(170 + Math.min(700, n * 42), q => { const [x, y] = this.page({ ...k, text: old + e.text.slice(0, Math.round(n * q)) }); k.pencil.position.set(x, y, 0.03 + Math.abs(Math.sin(q * 40)) * 0.02); }, q => q); if (era === this.era) await this.wait(90); return;
      }
      k.pencil.visible = false; k.text = e.text;
      if (how === 'read') { k.text = this.whole ?? e.text; k.mark = e.n; this.page(k); this.sound('look'); await this.wait(330); return; }
      this.whole = how === 'reset' ? e.text : undefined; this.page(k); this.sound(how === 'close' ? 'shut' : 'page'); r.look = 0;
      const y = k.q.position.y; await this.tween(how === 'close' ? 260 : 380, (q, t) => { k.q.position.y = y + Math.sin(t * Math.PI) * 0.12; k.q.rotation.x = -0.42 - Math.sin(t * Math.PI) * 0.1; });
    }
    // The big screen: 12 dots in a row, 8 rows. A ring waits for its light
    bigScreen(l, X, Z, big = 1, high = 0) { // high: it stands on legs behind a desk, so that nothing hides it
      const P = 0.25, [cols, rows] = Pascal.SCREEN, pad = 0.3, W = cols * P + pad + 0.12, H = rows * P + pad + 0.12, q = new T.Group(); q.position.set(X + W * big / 2, high + 0.16 + H * big / 2, Z); q.scale.setScalar(big); q.rotation.set(-0.05, 0, 0); this.world.add(q);
      solid(box(W + 0.16, H + 0.16, 0.14, 0.08), COLORS.frame, { at: [0, 0, -0.08], to: q }); for (const s of [-1, 1]) solid(box(0.16, 0.2, 0.5, 0.03), COLORS.frame, { at: [s * W * 0.36, -H / 2 - 0.16 - high / big, 0], to: q });
      if (high) for (const s of [-1, 1]) solid(new T.CylinderGeometry(0.05, 0.05, high / big + 0.1, 14), COLORS.steel, { at: [s * W * 0.36, -H / 2 - 0.1 - high / big / 2, -0.08], to: q });
      const S = 1100 / W, map = words((c, w, h) => {
        c.fillStyle = COLORS.dark; c.fillRect(0, 0, w, h); c.font = '800 50px "Shantell Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const want = l.picture ? dotsOf(l.picture) : new Map();
        for (let x = 1; x <= cols; x++) { c.fillStyle = '#c9d4ff'; c.fillText(x, (pad + (x - 0.5) * P) * S, pad * 0.52 * S); for (let y = 1; y <= rows; y++) { if (x === 1) { c.fillStyle = '#c9d4ff'; c.fillText(y, pad * 0.5 * S, (pad + (y - 0.5) * P) * S + 3); } const ink = want.get(`${x},${y}`); c.beginPath(); c.arc((pad + (x - 0.5) * P) * S, (pad + (y - 0.5) * P) * S, P * 0.36 * S, 0, 7); c.fillStyle = '#273070'; c.fill(); if (ink) { c.lineWidth = 9; c.strokeStyle = Pascal.COLORS[ink]; c.stroke(); } } }
      }, 1100, Math.round(H * S)); const face = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map })); face.position.z = 0.002; q.add(face);
      l.kit.screen = { q, dots: new Map(), at: (x, y) => [-W / 2 + pad + (x - 0.5) * P, H / 2 - pad - (y - 0.5) * P, 0.02], r: P * 0.4 }; l.eye = { az: 0.1, el: 0.12 };
      for (const [a, b] of [[X - 0.1, 0.1], [X + W * big + 0.1, high + H * big + 0.3]]) l.box.expandByPoint(new T.Vector3(a, b, Z));
    }
    async clear() { const k = this.here?.kit.screen; if (!k) return; k.before = new Map(); for (const [id, m] of k.dots) if (m.visible) { k.before.set(id, m.material); m.visible = false; } }
    async dot({ x, y, c }) {
      const k = this.here?.kit.screen; if (!k) { await this.wait(40); return; } const id = `${x},${y}`, ink = Pascal.COLORS[c]; let m = k.dots.get(id);
      if (!ink) { if (m) m.visible = false; } else { if (!m) { m = new T.Mesh(once('dot', () => new T.SphereGeometry(1, 20, 12)), flat(ink)); m.position.set(...k.at(x, y)); k.q.add(m); k.dots.set(id, m); } const same = m.visible ? m.material === flat(ink) : k.before?.get(id) === flat(ink); m.material = flat(ink); m.visible = true; const grow = q => { const s = k.r * boing(q); m.scale.set(s, s, s * 0.45); }; if (same && this.here.quick) grow(1); else this.tween(260, (e, q) => grow(q)); }
      this.robot.look = 0.9; if (this.calmly(90)) this.sound('dot', x + y); await this.pace(k.dots.size <= 14);
    }
    async pen(c) {
      const p = this.robot.root.position, k = this.here.kit; if (this.here.desk) { if (k.pen === c) return; k.pen = c; if (!this.here.screen) return; if (this.calmly(500)) { this.sound('pen'); this.robot.kick(0.8); this.sparks(p.x, 1.55, p.z, 5, 0.9, Pascal.COLORS[c] || '#1d2558'); } return; }
      this.robot.kick(1.1); this.sound('pen'); this.sparks(p.x, 1.55, p.z, 5, 0.9, Pascal.COLORS[c] || '#1d2558'); await this.wait(230);
    }
    // The open window and the round start place
    window(l, X, Z) {
      const g = this.world, z = Z - 1.9, W = 4.4, H = 3, y = 0.42 + H / 2, wx = X - 0.9; solid(new T.CylinderGeometry(0.4, 0.43, 0.07, 36), '#ffffff', { at: [X, 0.075, Z], to: g }); solid(new T.TorusGeometry(0.29, 0.035, 8, 40).rotateX(Math.PI / 2), COLORS.red, { at: [X, 0.11, Z], fat: 0, shadow: false, to: g });
      const sky = words((c, w, h) => { const a = c.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#4fb4ff'); a.addColorStop(1, '#d6f1ff'); c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe04a'; c.beginPath(); c.arc(w * 0.82, h * 0.2, 46, 0, 7); c.fill(); c.fillStyle = '#ffffff'; for (const [x, yy, r] of [[0.2, 0.34, 34], [0.27, 0.3, 46], [0.35, 0.35, 32], [0.58, 0.62, 30], [0.65, 0.58, 42], [0.73, 0.63, 28]]) { c.beginPath(); c.arc(w * x, h * yy, r, 0, 7); c.fill(); } }, 720, 490);
      const m = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: sky, fog: false })); m.position.set(wx, y, z); g.add(m); const bar = (w, h, x, yy) => solid(box(w, h, 0.2, 0.04), '#ffffff', { at: [wx + x, y + yy, z + 0.04], to: g });
      bar(W + 0.36, 0.2, 0, H / 2 + 0.06); bar(W + 0.36, 0.2, 0, -H / 2 - 0.06); bar(0.2, H + 0.3, -W / 2 - 0.06, 0); bar(0.2, H + 0.3, W / 2 + 0.06, 0); solid(box(W + 0.8, 0.12, 0.8, 0.03), COLORS.wood, { at: [wx, 0.3, z + 0.3], to: g });
      for (const s of [-1, 1]) { const q = new T.Group(); q.position.set(wx + s * (W / 2 + 0.14), y, z + 0.1); q.rotation.y = -s * 1.05; g.add(q); solid(box(1.5, H, 0.07, 0.03), '#ffffff', { at: [s * 0.78, 0, 0], to: q }); const p = new T.Mesh(new T.PlaneGeometry(1.24, H - 0.28), flat('#cdeeff')); p.position.set(s * 0.78, 0, 0.042); q.add(p); }
      l.kit.window = { x: wx, y, z }; for (const s of [-1, 1]) l.box.expandByPoint(new T.Vector3(wx + s * 2.6, y + H / 2, z)); l.box.expandByPoint(new T.Vector3(X + 2, 0, Z));
    }
    ruler(X, Z, n) {
      solid(box(1.0, 0.07, 0.74, 0.012), COLORS.wood, { at: [X, 0.07, Z], fat: 0.008, to: this.world });
      const map = once('ruler' + n, () => words((c, W, H) => { c.strokeStyle = '#1d2558'; c.lineWidth = 5; for (let i = 0; i <= 10; i++) { c.beginPath(); c.moveTo(6 + i * (W - 12) / 10, H); c.lineTo(6 + i * (W - 12) / 10, H - (i % 5 ? 34 : 62)); c.stroke(); } c.fillStyle = '#1d2558'; c.font = '700 96px "Shantell Sans", sans-serif'; c.textAlign = 'center'; c.fillText(n, W / 2, H * 0.52); }));
      const m = new T.Mesh(new T.PlaneGeometry(0.98, 0.72).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(X, 0.108, Z); this.world.add(m);
    }
    river(l) {
      const row = l.map[l.start.z], runs = [...row.matchAll(/=+/g)];
      runs.forEach((m, k) => {
        const a = l.offset.x + m.index - 0.5, b = a + m[0].length, z0 = l.offset.z + l.start.z, s = new T.Shape(), wob = (z, q) => Math.sin(z * 1.7 + q * 2 + k) * 0.09;
        const mid = (a + b) / 2, half = (b - a) / 2 - 0.03, pts = [], N = 34, zAt = i => -3.1 + i * 0.3, w = i => half * Math.min(1, Math.sqrt(Math.min(1, i / 6)) * 0.98 + 0.02);
        for (let i = 0; i <= N; i++) pts.push([mid - w(i) + (i > 3 ? wob(zAt(i), 0) : 0), zAt(i)]); for (let i = N; i >= 0; i--) pts.push([mid + w(i) + (i > 3 ? wob(zAt(i), 1) : 0), zAt(i)]);
        s.setFromPoints(pts.map(p => new T.Vector2(p[0], -p[1])));
        const ink = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), flat('#2b41cf')); ink.position.set(0, 0.012, z0); this.world.add(ink);
        for (let i = 0; i < 7; i++) { const w = new T.Mesh(box(0.22 + (i % 3) * 0.1, 0.028, 0.004, 0.002).rotateX(-Math.PI / 2), flat('#6f86ff')); w.position.set((a + b) / 2 + Math.sin(i * 5 + k) * 0.25 * m[0].length / 2, 0.02, z0 - 1.9 + i * 1.05); this.world.add(w); this.moving.push(t => { w.position.y = 0.02 + Math.sin(t * 2 + i) * 0.004; }); }
      });
      const last = runs[runs.length - 1], bx = l.offset.x + last.index + last[0].length / 2 - 0.5, bz = l.offset.z + l.start.z - 3.6, q = new T.Group(); q.position.set(bx, 0.42, bz); q.rotation.set(Math.PI / 2 - 0.12, 0, 0.15); this.world.add(q);
      solid(new T.CylinderGeometry(0.42, 0.42, 0.75, 32), '#3f57e8', { at: [0, -0.2, 0], to: q }); solid(new T.CylinderGeometry(0.43, 0.43, 0.34, 32), '#ffffff', { at: [0, -0.2, 0], fat: 0.004, to: q }); solid(new T.CylinderGeometry(0.2, 0.3, 0.16, 28), '#3f57e8', { at: [0, 0.26, 0], to: q }); solid(new T.CylinderGeometry(0.17, 0.17, 0.1, 24), '#1d2558', { at: [0, 0.36, 0], fat: 0.006, to: q });
    }
    gate(X, Z) {
      for (const s of [-1, 1]) { solid(new T.CylinderGeometry(0.075, 0.075, 0.62, 6), s < 0 ? COLORS.purple : COLORS.green, { at: [X, 0.34, Z + s * 0.6], to: this.world }); solid(new T.ConeGeometry(0.075, 0.16, 6), COLORS.wood, { at: [X, 0.73, Z + s * 0.6], to: this.world }); }
      const arm = new T.Group(); arm.position.set(X, 0.5, Z - 0.6); this.world.add(arm);
      const y = v => v * 0.15, p = [[0, y(1), 0.1], [0, y(1), 0.95], [0, y(0.6), 1.12], [0, 0, 1.18], [0, y(-0.6), 1.12], [0, y(-1), 0.95], [0, y(-1), 0.22], [0, y(-0.7), 0.1], [0, y(-0.05), 0.06], [0, y(0.45), 0.12], [0, y(0.55), 0.3], [0, y(0.55), 0.8], [0, y(0.3), 0.94], [0, y(-0.15), 0.96], [0, y(-0.5), 0.84], [0, y(-0.5), 0.35]];
      solid(tube(p, 0.026, 120), COLORS.red, { to: arm }); this.gates.push({ x: X, z: Z, arm });
    }
    pencilCase(X, Z) {
      const q = new T.Group(); q.position.set(X - 0.28, 0, Z); this.world.add(q); const W = 0.82, H = 1.12, s = new T.Shape();
      s.moveTo(-W, 0); s.lineTo(-W, H); s.absarc(0, H, W, Math.PI, 0, true); s.lineTo(W, 0); s.lineTo(W - 0.1, 0); s.lineTo(W - 0.1, H); s.absarc(0, H, W - 0.1, 0, Math.PI, false); s.lineTo(-W + 0.1, 0); s.lineTo(-W, 0);
      solid(slab(s, 1.3, 0.02).rotateY(Math.PI / 2), COLORS.purple, { at: [-0.62, 0, 0], to: q });
      for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; solid(box(0.05, 0.05, 0.07, 0.01), COLORS.yellow, { at: [0.045, H + Math.sin(a) * (W - 0.05), Math.cos(a) * (W - 0.05)], rot: [a, 0, 0], fat: 0.005, to: q }); }
      for (const [z, c, h] of [[-0.45, COLORS.green, 1.05], [0.5, COLORS.red, 0.9]]) this.stick(q, -1.05, z, c, h);
    }
    stick(q, x, z, color, h) { solid(new T.CylinderGeometry(0.07, 0.07, h, 6), color, { at: [x, h / 2, z], to: q }); solid(new T.ConeGeometry(0.07, 0.16, 6), COLORS.wood, { at: [x, h + 0.08, z], to: q }); }
    pencil(x, z, rot, color, len) {
      const q = new T.Group(); q.position.set(x, 0.105, z); q.rotation.y = rot; this.world.add(q); const c = (r1, r2, h) => new T.CylinderGeometry(r1, r2, h, 6).rotateZ(-Math.PI / 2);
      solid(c(0.115, 0.115, len), color, { to: q }); solid(c(0.03, 0.115, 0.26), COLORS.wood, { at: [len / 2 + 0.13, 0, 0], to: q }); solid(c(0.002, 0.032, 0.08), color, { at: [len / 2 + 0.3, 0, 0], fat: 0.006, to: q }); solid(c(0.118, 0.118, 0.1), COLORS.steel, { at: [-len / 2 - 0.04, 0, 0], to: q }); solid(c(0.1, 0.11, 0.16), COLORS.rubber, { at: [-len / 2 - 0.16, 0, 0], to: q });
    }
    sharpener(x, z) { const q = new T.Group(); q.position.set(x, 0.17, z); q.rotation.y = 0.5; this.world.add(q); solid(box(0.42, 0.32, 0.3, 0.04), COLORS.blue, { to: q }); solid(new T.CylinderGeometry(0.095, 0.095, 0.02, 20).rotateZ(Math.PI / 2), '#1d2558', { at: [0.215, -0.01, 0], fat: 0, to: q }); solid(box(0.3, 0.02, 0.12, 0.008), '#dfe6ff', { at: [0, 0.17, 0], rot: [0, 0.1, 0], fat: 0.006, to: q }); }
    clip(x, z, rot) { const q = new T.Group(); q.position.set(x, 0.03, z); q.rotation.y = rot; this.world.add(q); solid(tube([[-0.3, 0, 0.1], [0.25, 0, 0.1], [0.36, 0, 0], [0.25, 0, -0.1], [-0.25, 0, -0.1], [-0.33, 0, -0.02], [-0.25, 0, 0.05], [0.15, 0, 0.05], [0.22, 0, 0], [0.15, 0, -0.05], [-0.15, 0, -0.05]], 0.014, 90), COLORS.steel, { fat: 0.006, to: q }); }
    note([top, name], x, z) {
      const map = words((c, W, H) => { c.fillStyle = '#ffe97a'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d2558'; c.textAlign = 'center'; c.font = '600 46px "Shantell Sans", sans-serif'; c.fillText(top, W / 2, 86); c.font = '800 62px "Shantell Sans", sans-serif'; name.split(' ').forEach((w, i, a) => c.fillText(w, W / 2, 178 + i * 72 - (a.length - 2) * 30)); }, 360, 320);
      const q = new T.Group(); q.position.set(x, 0, z); q.rotation.y = 0.28; this.world.add(q);
      solid(new T.CylinderGeometry(0.035, 0.035, 1.05, 6), COLORS.wood, { at: [0, 0.5, -0.05], to: q }); solid(box(1.0, 0.89, 0.02, 0.008), '#ffe97a', { at: [0, 0.98, 0], fat: 0.009, to: q });
      const m = new T.Mesh(new T.PlaneGeometry(0.98, 0.87), new T.MeshBasicMaterial({ map })); m.position.set(0, 0.98, 0.012); q.add(m); solid(new T.SphereGeometry(0.045, 14, 10), COLORS.red, { at: [0, 1.36, 0.03], fat: 0.007, to: q });
    }

    // ----- camera -----
    frameOn(what, at = 0, now = false) {
      this.framing = [what, at]; const b = new T.Box3();
      const desk = what === 'build' && this.levels[at]; // all squares from above
      if (desk) b.set(new T.Vector3(desk.offset.x - 0.55, 0, desk.offset.z - 0.75), new T.Vector3(desk.offset.x + desk.w - 0.45, 0.1, desk.offset.z + desk.map.length - 0.45)); else if (what === 'level') b.copy(this.levels[at].box); else { const p = this.robot.root.position; b.setFromCenterAndSize(new T.Vector3(p.x, 0.72, p.z), what === 'robot' ? new T.Vector3(1.15, 1.55, 1.15) : what === 'home' ? new T.Vector3(1.9, 1.75, 1.7) : new T.Vector3(3.4, 1.9, 2.6)); if (what === 'home') b.translate(new T.Vector3(0.35, 0.08, 0)); }
      const v = this.view, close = what === 'robot' || what === 'home', eye = desk ? { az: 0, el: 1.16 } : !close && this.levels[at]?.eye, el = what === 'home' ? 0.33 : close ? 0.2 : eye ? eye.el : v.el, az = what === 'robot' ? 0.95 : what === 'home' ? 1.05 : eye ? eye.az : v.az, c = b.getCenter(new T.Vector3()), half = Math.tan(this.cam.fov * Math.PI / 360) * (desk ? 0.98 : what === 'level' && this.levels[at].desk ? 0.95 : 0.9), th = half * this.cam.aspect, tv = half * (1 - this.pad / (this.el.clientHeight || 1));
      const f = new T.Vector3(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)), r = new T.Vector3(Math.cos(az), 0, -Math.sin(az)), u = new T.Vector3().crossVectors(r, f);
      let d = 2.4; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const q = new T.Vector3(x, y, z).sub(c), z1 = q.dot(f); d = Math.max(d, Math.abs(q.dot(r)) / th - z1, Math.abs(q.dot(u)) / tv - z1); }
      this.want = { dist: d, target: c, el, az }; if (now) { v.dist = d; v.target.copy(c); v.cel = el; v.caz = az; }
    }
    headOnScreen() { const p = this.robot.root.position.clone(), q = p.clone(), H = this.el.clientHeight; p.y += 1.5; p.project(this.cam); q.project(this.cam); return { x: (p.x + 1) / 2 * this.el.clientWidth, y: (1 - p.y) / 2 * H, tall: (p.y - q.y) / 2 * H }; }

    // ----- what the robot does -----
    enter(i) { const l = this.here = this.levels[i]; this.offset = l.offset; this.noMarks = !!(l.river || l.maze); this.streak = 0; this.picked = 0; this.seen = null; this.whole = undefined; this.put(l.start.x, l.start.z, l.dirIndex); }
    put(x, z, dir) { const r = this.robot; r.root.position.set(x + this.offset.x, 0.05, z + this.offset.z); r.turnTo(HEADING[dir]); r.still(); this.listening = false; }
    spot() { const p = this.robot.root.position; return { x: p.x, z: p.z }; }
    moveTo(x, z) { const p = this.robot.root.position; p.x = x; p.z = z; this.dust(); }
    clearMarks() { for (const m of [...this.marks.children]) this.marks.remove(m); for (const g of this.gates) g.arm.rotation.x = 0; }
    mark(n, x, z) {
      if (this.noMarks) return; const old = this.marks.children.find(m => m.userData.at === `${x},${z}`); if (old) this.marks.remove(old); // one number on a square
      const map = once('mark' + n, () => words((c, W, H) => { c.fillStyle = '#1d2558'; c.font = '800 150px "Shantell Sans", sans-serif'; c.textAlign = 'center'; c.fillText(n, W / 2, H * 0.7); }));
      const m = new T.Mesh(new T.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(x + 0.25, 0.062, z + 0.26); m.userData.at = `${x},${z}`; this.marks.add(m);
      this.tween(420, (e, k) => m.scale.setScalar(Math.max(0.01, boing(k))));
    }

    // ----- small things that fly for a moment: confetti, dust, sparks, drops of ink -----
    bit(m, x, y, z, vx, vy, vz, { fall = 6, spin = 0, life = 4, slow = 0, size = null, face = false } = {}) { m.position.set(x, y, z); m.userData.bit = { v: new T.Vector3(vx, vy, vz), fall, spin, life, slow, size, face, age: 0 }; this.bits.add(m); if (size) m.scale.setScalar(Math.max(0.01, size(0))); return m; }
    flyBits(dt) {
      for (const m of [...this.bits.children]) {
        const u = m.userData.bit; u.age += dt; u.v.y -= u.fall * dt; if (u.slow) u.v.multiplyScalar(Math.max(0, 1 - u.slow * dt)); m.position.addScaledVector(u.v, dt);
        if (u.spin) { m.rotation.x += u.spin * dt; m.rotation.z += u.spin * 0.7 * dt; } if (u.face) m.quaternion.copy(this.cam.quaternion); if (u.size) m.scale.setScalar(Math.max(0.01, u.size(u.age / u.life)));
        if (u.age > u.life || (u.fall > 0 && m.position.y < 0.02 && u.v.y < 0)) this.bits.remove(m);
      }
    }
    puff(x, y, z, vx, vy, vz, r, life = 0.5) { this.bit(solid(once('puff', () => new T.SphereGeometry(1, 12, 9)), '#ffffff', { fat: 0.16, shadow: false }), x, y, z, vx, vy, vz, { fall: -0.5, life, slow: 3, size: k => r * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) }); }
    // a trail of dust behind the wheels
    dust() {
      const r = this.robot; if (this.quiet || this.noMarks || r.way < (this.nextPuff || 0) && r.way > (this.nextPuff || 0) - 1) return; this.nextPuff = r.way + 0.24;
      const p = r.root.position, h = r.heading, side = this.leftPuff = !this.leftPuff, bx = -Math.sin(h), bz = -Math.cos(h), s = side ? 0.24 : -0.24;
      this.puff(p.x + bx * 0.26 + bz * s, 0.1, p.z + bz * 0.26 - bx * s, bx * 0.5 + (Math.random() - 0.5) * 0.3, 0.35, bz * 0.5 + (Math.random() - 0.5) * 0.3, 0.075 + Math.random() * 0.04);
    }
    ringOfDust(n = 9, r = 0.1) { const p = this.robot.root.position; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.puff(p.x + Math.cos(a) * 0.3, 0.08, p.z + Math.sin(a) * 0.3, Math.cos(a) * 1.5, 0.25, Math.sin(a) * 1.5, r * (0.8 + Math.random() * 0.4), 0.55); } }
    sparks(x, y, z, n, power, color) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * 0.5, up = Math.random() * 1.6 - 0.5, m = solid(once('spark', () => slab(star(4, 0.085, 0.024), 0.012, 0.002)), i % 3 ? color : '#ffffff', { fat: 0.008, shadow: false }); this.bit(m, x, y, z, Math.cos(a) * power, up * power, Math.sin(a) * power, { fall: 1.2, life: 0.7 + Math.random() * 0.4, slow: 2.4, face: true, size: k => 1.1 * (1 - k) }); } }
    confetti() {
      const p = this.robot.root.position, cs = [COLORS.red, COLORS.yellow, COLORS.teal, COLORS.pink, COLORS.purple, COLORS.blue];
      for (let i = 0; i < (this.calm ? 14 : 46); i++) this.bit(new T.Mesh(once('bit', () => new T.PlaneGeometry(0.09, 0.06)), once('bit' + i % 6, () => new T.MeshBasicMaterial({ color: cs[i % 6], side: T.DoubleSide }))), p.x, 1.3, p.z, (Math.random() - 0.5) * 3.4, 2 + Math.random() * 2.2, (Math.random() - 0.5) * 3.4, { spin: Math.random() * 8 + 3 });
    }
    drops(x, z, n) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 0.4 + Math.random() * 1.1; this.bit(solid(once('drop', () => new T.SphereGeometry(1, 12, 9)), '#2b41cf', { fat: 0.14, shadow: false }), x + Math.cos(a) * 0.2, 0.05, z + Math.sin(a) * 0.2, Math.cos(a) * v, 2.4 + Math.random() * 2.2, Math.sin(a) * v, { size: () => 0.03 + (i % 4) * 0.014 }); }
      for (let i = 0; i < 3; i++) this.wait(i * 190).then(() => { if (this.robot.root.position.y < 0) this.ripple(x, z); });
    }
    ripple(x, z) { const m = new T.Mesh(once('ripple', () => new T.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2)), flat('#a9b8ff')); this.bit(m, x, 0.02, z, 0, 0, 0, { fall: 0, life: 1, size: k => 0.16 + 0.42 * Math.sqrt(k) }); }

    // ----- how he moves -----
    nod() { this.robot.kick(this.robot.afloat ? 0 : 0.9); }
    async openGate(x, z) { const g = this.gates.find(q => q.x === x && q.z === z); if (!g || g.arm.rotation.x) return; this.sound('gate'); await this.tween(620, (e, k) => { g.arm.rotation.x = -1.35 * (k < 0.6 ? 1.1 * Math.sin(k / 0.6 * Math.PI / 2) : 1 + 0.1 * Math.cos((k - 0.6) / 0.4 * Math.PI / 2)); }); }
    // First the head, then the body; at the end he turns a bit too far and comes back
    async turn(res) {
      const r = this.robot, a = r.heading, d = -res.turn * Math.PI / 2, era = this.era; r.look = Math.sign(d) * 1.3; this.sound('turn', res.turn); await this.wait(90); if (era !== this.era) return;
      await this.tween(430, (e, k) => { r.root.rotation.y = a + d * (e - Math.sin(k * Math.PI * 2) * 0.045); if (k > 0.45) r.look = 0; }); if (era === this.era) r.turnTo(HEADING[res.dir]);
    }
    async crash(why, rolling) {
      if (why === 'ink') return this.splash();
      const r = this.robot, t = r.tilt, p = r.root.position, era = this.era, far = { eraser: 0.34, brick: 0.26, gate: 0.52, edge: 0.22, red: 0.16 }[why], dx = Math.sin(r.heading), dz = Math.cos(r.heading);
      await this.tween(rolling ? far * 400 : 270, k => { t.position.z = far * k; }, rolling ? k => k : k => k * k); if (era !== this.era) return;
      if (why === 'edge') { // stops at the very edge, tips over, waves his arms and sits back
        this.sound('edge'); r.hands = 1; r.squint = 0; r.look = 0; const foot = 0.24, tip = a => { t.rotation.x = a; t.position.y = Math.sin(a) * foot; t.position.z = far + foot * (1 - Math.cos(a)); };
        await this.tween(1300, (e, k) => tip((0.27 * Math.sin(Math.min(1, k * 5) * Math.PI / 2) + 0.11 * Math.sin(k * 21)) * (k > 0.8 ? Math.pow((1 - k) / 0.2, 1.6) : 1))); if (era !== this.era) return;
        r.hands = 0; r.kick(-2); this.ringOfDust(6, 0.075); await this.tween(300, k => { t.position.z = far * (1 - k); }); return;
      }
      if (why === 'red') { this.sound('horn'); this.quake = 0.3; r.kick(-2.2); r.squint = 0.5; r.hands = 1; await this.tween(420, (e, k) => { t.rotation.x = 0.16 * Math.sin(k * Math.PI); t.position.z = far * (1 - e * 0.6); }); if (era !== this.era) return; r.hands = 0; await this.wait(260); return; }
      const hit = why === 'eraser' || why === 'brick'; this.sound(hit ? 'bump' : 'rattle'); this.quake = hit ? 1 : 0.4; r.kick(hit ? -3.4 : -1.4);
      if (hit) { r.ouch(); r.hands = 1; this.sparks(p.x + dx * (far + 0.32), 0.62, p.z + dz * (far + 0.32), 7, 1.5, COLORS.yellow); }
      const e = this.erasers.find(q => Math.abs(q.x - p.x - dx) < 0.1 && Math.abs(q.z - p.z - dz) < 0.1), g = this.gates.find(q => Math.abs(q.x - p.x - dx) < 0.1 && Math.abs(q.z - p.z - dz) < 0.1), rot = e?.q.rotation.y;
      if (hit && e) this.tween(620, (_, k) => { const a = (1 - Math.pow(1 - k, 3)) * 0.12, w = Math.sin(k * 20) * Math.pow(1 - k, 2); e.q.position.set(e.x + dx * a, 0.24 + Math.abs(w) * 0.05, e.z + dz * a); e.q.rotation.set(0, rot + w * 0.12, 0); });
      if (!hit && g) this.tween(700, (_, k) => { g.arm.rotation.x = -Math.abs(Math.sin(k * 22)) * 0.2 * Math.pow(1 - k, 2); });
      // hops back
      await this.tween(hit ? 460 : 340, (_, k) => { const o = 1 - Math.pow(1 - k, 2); t.position.z = far * (1 - o); t.position.y = Math.sin(k * Math.PI) * (hit ? 0.15 : 0.05); t.rotation.x = -Math.sin(k * Math.PI) * (hit ? 0.24 : 0.1); }); if (era !== this.era) return;
      r.kick(-2); if (hit) this.ringOfDust(7, 0.08); await this.wait(hit ? 520 : 200); r.hands = 0;
    }
    // Off the bridge: nose down, splash, and then he swims like a duck
    async splash() {
      const r = this.robot, t = r.tilt, p = r.root.position, era = this.era, x = p.x, z = p.z, dx = Math.sin(r.heading) * 0.55, dz = Math.cos(r.heading) * 0.55; r.hands = 1;
      await this.tween(340, k => { p.x = x + dx * k; p.z = z + dz * k; p.y = 0.05 - 0.75 * k * k; t.rotation.x = 0.65 * k; }, k => k); if (era !== this.era) return;
      this.sound('splash'); this.quake = 0.6; this.drops(p.x, p.z, this.calm ? 10 : 30);
      await this.tween(420, (e, k) => { p.y = -0.7 - 0.95 * k; t.rotation.x = 0.65 * (1 - k); }); if (era !== this.era) return;
      await this.wait(420); if (era !== this.era) return; this.drops(p.x, p.z, 6); r.squint = 0.7;
      await this.tween(900, (e, k) => { p.y = -1.65 + 1.17 * boing(Math.min(1, k)); }); if (era !== this.era) return;
      r.afloat = true; r.hands = 0.55;
    }
    // Looks around: at the light, the arrow, the road, a thing; or listens to the radio tower
    async peek(name, value, at) {
      const r = this.robot, era = this.era, again = this.seen === name; this.seen = name;
      if (name === 'cango') { await this.wait(50); return; }
      if (name === 'signal') return this.radio(value);
      if (name === 'look') { const q = at && this.here.kit.things.get(`${at.x + this.offset.x},${at.z + this.offset.z}`); r.look = 0; if (!q) { this.sound('empty'); r.look = 0.9; await this.wait(260); r.look = 0; return; } const h = r.heading, d = Math.atan2(q.position.x - r.root.position.x, q.position.z - r.root.position.z) - h; r.look = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(d), Math.cos(d)))); this.sound('look'); await this.tween(420, (e, k) => { q.position.y = Math.sin(k * Math.PI) * 0.22; q.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12); }); if (era === this.era) r.look = 0; return; }
      r.look = name === 'light' ? 0.9 : 0; if (!again) this.sound('look'); await this.wait(again ? 110 : 330); if (era === this.era) r.look = 0;
    }
    async radio(word) {
      const k = this.here?.kit.tower, r = this.robot, era = this.era, p = r.root.position; this.sound('radio', word); if (!k || !word) { await this.wait(300); return; }
      k.hot = 0.9; r.look = 0.9; const m = this.sign(word, 0.42), w = m.scale.x / m.scale.y, a = new T.Vector3(k.x, k.y, k.z), b = new T.Vector3(p.x + 0.2, 1.75, p.z); this.s.add(m);
      await this.tween(760, (e, q) => { m.position.lerpVectors(a, b, e); m.position.y += Math.sin(q * Math.PI) * 0.4; const h = 0.42 * Math.min(1, q * 6, (1 - q) * 5 + 0.05); m.scale.set(h * w, h, 1); if (q === 1) this.s.remove(m); }); if (era !== this.era) return; r.look = 0; r.kick(1.4); await this.wait(80);
    }
    async stand(sec) { const r = this.robot, era = this.era; if (this.here.desk && sec < 1) return this.wait(sec * 760); for (let left = sec, k = 0; left > 0.01; left--, k++) { this.sound('tick', k); r.look = k % 2 ? -0.9 : 0.9; await this.wait(Math.min(1, left) * 760); if (era !== this.era) return; } r.look = 0; }
    async grab(a) {
      const r = this.robot, p = r.root.position, era = this.era, q = a.grab && this.here.kit.pins.get(`${a.x + this.offset.x},${a.z + this.offset.z}`); r.kick(-1.8);
      if (!q) { this.sound('empty'); r.look = 0.8; await this.wait(170); r.look = -0.8; await this.wait(170); r.look = 0; return; }
      const n = ++this.picked, f = q.position.clone(); r.hands = 1; this.sound('grab', n);
      await this.tween(340, (e, k) => { q.position.set(f.x + (p.x - f.x) * e, f.y + Math.sin(k * Math.PI * 0.74) * 1.9, f.z + (p.z - f.z) * e); q.rotation.y = k * 8; q.scale.setScalar(0.92 - 0.5 * k); }); q.visible = false;
      this.sparks(p.x, 1.6, p.z, 5, 1, COLORS.yellow); this.pop(n, p.x, 1.75, p.z); if (era !== this.era) return; r.hands = 0; r.kick(1.3); await this.wait(90);
    }
    async press(a) {
      const r = this.robot, t = r.tilt, era = this.era, k = a.press && this.here.kit.lamps.get(`${a.x + this.offset.x},${a.z + this.offset.z}`); r.hands = 1;
      await this.tween(150, e => { t.position.z = 0.26 * e; }); if (era !== this.era) return; r.kick(-1.3); this.sound(k ? 'lamp' : 'click', a.on ? a.lit : 0);
      if (k) { k.button.position.z = 0.055; this.shine(k, a.on); if (a.on) { this.sparks(k.q.position.x, 1.1, k.q.position.z, 6, 1.1, COLORS.yellow); this.tween(380, (e, q) => { const on = q < 0.2 || (q > 0.36 && q < 0.5) || q > 0.62; k.glow.visible = on; k.glow.scale.setScalar(1.35 + 0.5 * Math.sin(q * Math.PI)); }); } }
      await this.tween(190, e => { t.position.z = 0.26 * (1 - e); }); if (era !== this.era) return; if (k) k.button.position.z = 0.075; r.hands = 0;
    }
    // The first flight: up, a round in the air, and back
    async fly() {
      if (this.leaving) return this.flyAway(); const r = this.robot, p = r.root.position, era = this.era; let n = 0; r.kick(-3); this.sound('fly'); await this.wait(300); if (era !== this.era) return; r.flying = true; r.hands = 1;
      await this.tween(2300, (e, k) => { p.y = 0.05 + 1.5 * Math.sin(Math.min(1, k * 1.7) * Math.PI / 2) * (k > 0.72 ? 1 - Math.pow((k - 0.72) / 0.28, 2) : 1) + Math.sin(k * 14) * 0.05; r.tilt.rotation.z = Math.sin(k * 11) * 0.1 * (1 - k); if (!this.quiet && k * 15 > n) { n++; this.puff(p.x + (Math.random() - 0.5) * 0.3, p.y + 0.1, p.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.2, -1.2, (Math.random() - 0.5) * 1.2, 0.1, 0.6); } }, k => k);
      p.y = 0.05; r.tilt.rotation.z = 0; r.flying = false; r.hands = 0; if (era !== this.era) return; r.kick(-3); this.ringOfDust();
    }
    async cheer() {
      const r = this.robot, t = r.tilt, era = this.era; if (r.afloat || r.flying) return;
      r.kick(-2.4); r.hands = 1; await this.wait(120); if (era !== this.era) return;
      this.sound('cheer'); this.confetti(); r.kick(3);
      await this.tween(560, (e, k) => { t.position.y = 1.7 * k * (1 - k); t.rotation.y = e * Math.PI * 2; }); t.rotation.y = 0; if (era !== this.era) return;
      r.kick(-3.4); this.ringOfDust(); await this.wait(90); if (era !== this.era) return;
      await this.tween(300, (e, k) => { t.position.y = 0.55 * k * (1 - k); }); if (era !== this.era) return; r.kick(-1.8); r.hands = 0;
    }
    // A tap on the robot
    async hop(mute) { const r = this.robot, t = r.tilt, era = this.era; if (r.afloat) return; if (!mute) this.sound('hop'); r.kick(-1.8); r.squint = 0.4; await this.wait(80); if (era !== this.era) return; r.kick(2.4); await this.tween(360, (e, k) => { t.position.y = 0.95 * k * (1 - k); }); if (era !== this.era) return; r.kick(-2.4); this.ringOfDust(6, 0.075); }
    // "No": shakes his head
    async no() { const r = this.robot; this.sound('no'); r.squint = 0.7; await this.tween(760, (e, k) => { r.shake = Math.sin(k * Math.PI * 5) * 0.34 * (1 - k); }); }
    async face() { const r = this.robot.root, a = r.rotation.y, b = this.want.az + this.view.daz - 0.45; let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; await this.tween(500, k => { r.rotation.y = a + d * k; }); this.robot.heading = b; }
    // A part stops being a drawing
    async reveal(id) {
      const era = this.era, r = this.robot, over = () => era !== this.era; this.hush(); this.frameOn('robot'); await this.wait(650); if (over()) return; await this.face(); if (over()) return;
      const q = r.parts[id], w = new T.Box3().setFromObject(q).getCenter(new T.Vector3()), c = q.parent.worldToLocal(w.clone()), base = q.position.clone();
      const size = (s, jump = 0) => { q.scale.setScalar(s); q.position.copy(base).add(c.clone().multiplyScalar(1 - s)); q.position.y += jump; };
      this.sound('charge'); await this.tween(760, (e, k) => size(1 - 0.94 * k * k * k, Math.sin(k * 60) * 0.012 * k), k => k); if (over()) return; this.setParts([...this.got, id]);
      this.sound('part'); this.sparks(w.x, w.y, w.z, this.calm ? 8 : 20, 2.2, COLORS.yellow); r.kick(-2.6); r.hands = 1;
      await this.tween(760, (e, k) => size(0.06 + 0.94 * boing(k))); q.scale.setScalar(1); q.position.copy(base); if (over()) return; await this.wait(260); if (over()) return;
      await this.cheer();
    }
    async flyAway() {
      const r = this.robot, p = r.root.position, era = this.era, w = this.here?.kit.window; let n = 0; r.kick(-3); this.sound('fly'); await this.wait(260); if (era !== this.era) return; r.flying = true; r.hands = 1;
      const smoke = k => { if (!this.quiet && k * 30 > n) { n++; const s = r.root.scale.x; this.puff(p.x + (Math.random() - 0.5) * 0.3 * s, p.y + 0.15 * s, p.z + (Math.random() - 0.5) * 0.3 * s, (Math.random() - 0.5) * s, -s, (Math.random() - 0.5) * s, 0.13 * s, 0.9); } };
      if (!w) { await this.tween(2600, (e, k) => { p.y = 0.05 + k * k * 6; smoke(k); }); return; }
      this.frameOn('level', this.levels.indexOf(this.here)); // the whole window, please
      await this.tween(1300, (e, k) => { p.y = 0.05 + 1.25 * e; r.tilt.rotation.z = Math.sin(k * 9) * 0.06; smoke(k * 0.4); }); if (era !== this.era) return;
      const a = p.clone(), h = r.root.rotation.y; await this.tween(520, k => { r.root.rotation.y = h + (Math.PI * (h > Math.PI ? 2 : 1) - 0.35 - h) * k; }); if (era !== this.era) return; const b = new T.Vector3(w.x + 0.55, w.y + 0.75, w.z + 0.16); this.sound('hop');
      await this.tween(2600, (e, k) => { const q = k * k * (3 - 2 * k); p.set(a.x + (b.x - a.x) * q + Math.sin(k * 7) * 0.35 * (1 - k), a.y + (b.y - a.y) * q + Math.sin(k * Math.PI) * 0.3, a.z + (b.z - a.z) * Math.min(1, q * 1.15)); r.root.scale.setScalar(1 - 0.9 * q); smoke(0.4 + k * 0.6); }, k => k);
    }

    frame(dt, t) {
      const v = this.view, w = this.want, s = 1 - Math.pow(0.002, dt);
      if (this.framing?.[0] === 'follow') { const p = this.robot.root.position; w.target.set(p.x + 0.7, 0.62, p.z); }
      if (w) { v.dist += (w.dist - v.dist) * s; v.target.lerp(w.target, s); v.cel += (w.el - v.cel) * s; v.caz += (w.az - v.caz) * s; }
      const W = this.el.clientWidth, H = this.el.clientHeight, up = Math.abs(this.pad - (v.up || 0)) < 0.5 ? this.pad : (v.up || 0) + (this.pad - (v.up || 0)) * s; if (up !== v.up && H) { v.up = up; this.cam.setViewOffset(W, H, 0, up / 2, W, H); }
      const az = v.caz + v.daz, el = Math.max(0.08, Math.min(1.35, v.cel + v.del));
      this.cam.position.set(v.target.x + Math.sin(az) * Math.cos(el) * v.dist, v.target.y + Math.sin(el) * v.dist, v.target.z + Math.cos(az) * Math.cos(el) * v.dist); this.cam.lookAt(v.target);
      if (this.quake > 0) { this.quake = Math.max(0, this.quake - dt * 3); if (!this.calm) { const a = this.quake * this.quake * v.dist * 0.006; this.cam.position.x += Math.sin(t * 71) * a; this.cam.position.y += Math.sin(t * 83 + 1) * a; } }
      this.s.fog.near = v.dist + 7; this.s.fog.far = v.dist + 26;
      const span = Math.max(5, v.dist * 0.75), sc = this.sun.shadow.camera; this.sun.target.position.copy(v.target); this.sun.position.set(v.target.x + 2.2, 9, v.target.z + 6);
      if (Math.abs(sc.right - span) > 0.5) { sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = 30; sc.updateProjectionMatrix(); }
      this.robot.live(dt, t, { talking: this.talking, listening: this.listening, idle: !this.calm && this.rest > 1.5 });
      for (const f of this.moving) f(t, dt);
      this.flyBits(dt);
      if (!this.away) this.r.render(this.s, this.cam);
    }
  }
  return Stage3D;
}
