// ===== 3D: the robot and the desk he drives on =====
// Parts the child has not won yet look like a pen drawing: blue, hatched on the shaded side. Won parts are solid and bright.
// Everything has a dark outline that does not get thinner when the camera is far away.
const COLORS = { orange: '#ff8a2a', teal: '#19b6ad', mint: '#8fe6df', pink: '#ff7fa8', steel: '#a9b8de', tyre: '#3b4686', yellow: '#ffc83a', red: '#ee4650', white: '#ffffff', frame: '#4a57b8', dark: '#141b4d', blue: '#2f9df4', green: '#42c26b', purple: '#7b5ce0', wood: '#f3c68a', rubber: '#ff9db4' };

function makeStage3D(T) {
  const U = 1 / 300, px = x => (x - 211) * U, py = y => (450 - y) * U; // the flat drawing -> 3D units
  const ramp = new T.DataTexture(new Uint8Array([165, 222, 255]), 3, 1, T.RedFormat); ramp.needsUpdate = true;
  const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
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
    hulls.set(geo, g); return g;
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
      this.view = { az: 0.62, el: 0.52, dist: 8, target: new T.Vector3(), daz: 0, del: 0 }; this.want = null; this.gates = []; this.erasers = []; this.quake = 0;
      this.theme(); this.drag();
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
      c.addEventListener('pointerdown', e => { on = { x: e.clientX, y: e.clientY, a: this.view.daz, l: this.view.del }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; });
      c.addEventListener('pointermove', e => { if (!on) return; this.view.daz = on.a - (e.clientX - on.x) * 0.008; this.view.del = Math.max(-0.3, Math.min(0.75, on.l + (e.clientY - on.y) * 0.004)); });
      const off = e => { if (on && e.type === 'pointerup' && Math.hypot(e.clientX - on.x, e.clientY - on.y) < 6) this.onTap?.(); on = null; c.style.cursor = 'grab'; }; c.addEventListener('pointerup', off); c.addEventListener('pointercancel', off);
    }
    resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.view.up = null; this.cam.updateProjectionMatrix(); if (this.framing) this.frameOn(...this.framing, true); }
    setParts(got) { this.got = new Set(got); this.robot.dress(this.got, this.colors); }

    // ----- building the road from maps -----
    load(levels, { mode = 'road', at = 0, notes = true } = {}) {
      this.settle(); this.hush(); this.levels = levels; this.notes = notes; this.view.daz = this.view.del = 0;
      this.build(); this.clearMarks();
      this.enter(at);
      if (mode === 'road') this.frameOn('level', at, true); else this.frameOn(mode, at, true);
    }
    build() {
      const old = [...this.world.children]; this.world.clear(); old.forEach(o => o.traverse(m => { if (m.isMesh) m.geometry.dispose(); })); this.gates = []; this.erasers = [];
      this.layout(); this.levels.forEach((l, i) => { if (i) { const q = this.levels[i - 1]; this.tile(q.offset.x + q.end.x + 1, q.offset.z + q.end.z); } this.level(l); });
      this.robot.dress(this.got, this.colors);
    }
    tile(x, z, color = this.colors.road) { return solid(once('tile', () => slab(roundRect(0.9, 0.9, 0.13), 0.05, 0.012).rotateX(-Math.PI / 2)).clone(), color, { at: [x, 0.026, z], fat: 0.007, shadow: false, to: this.world }); }
    level(l) {
      const g = this.world, { x: ox, z: oz } = l.offset, box3 = l.box = new T.Box3();
      l.map.forEach((row, z) => [...row].forEach((c, x) => {
        if (c === ' ') return;
        const X = x + ox, Z = z + oz; box3.expandByPoint(new T.Vector3(X - 0.5, 0, Z - 0.5)); box3.expandByPoint(new T.Vector3(X + 0.5, 1.5, Z + 0.5));
        if (c === '=') { let n = 1; while (row[x - n] === '=') n++; this.ruler(X, Z, n); return; }
        this.tile(X, Z);
        if (c === 'S') solid(new T.TorusGeometry(0.3, 0.016, 8, 40).rotateX(Math.PI / 2), this.colors.pen, { at: [X, 0.055, Z], fat: 0, shadow: false, to: g });
        if (c === 'F' || c === 'E') this.flag(X, Z);
        if (c === '#') this.eraser(X, Z);
        if (c === 'p') this.pin(X, Z - 0.62);
        if (c === 'G') this.gate(X, Z);
      }));
      const lo = { x: box3.min.x, z: box3.min.z }, hi = { x: box3.max.x, z: box3.max.z }, mid = (lo.x + hi.x) / 2;
      if (l.river) this.river(l);
      if (l.props === 'case') this.pencilCase(l.start.x + ox, l.start.z + oz);
      if (l.name && this.notes) this.note(l.name, lo.x + 0.9, lo.z - 0.75);
      this.pencil(mid + 0.5, lo.z - (l.river ? 4.2 : 1.9), 0.1, COLORS.red, 3); this.pencil(hi.x + (l.next ? 0.2 : 1.1), hi.z + 1.5, -0.45, COLORS.green, 2.4); if (!l.river) this.sharpener(lo.x - 0.4, hi.z + 1.1);
      this.clip(mid - 0.6, hi.z + 0.95, 0.5);
    }
    flag(X, Z) {
      const g = this.world, x = X + 0.33, z = Z - 0.33;
      solid(new T.CylinderGeometry(0.018, 0.018, 0.95, 10), '#8f9fce', { at: [x, 0.5, z], fat: 0.007, to: g });
      const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.42, 0.13); s.lineTo(0, 0.27); s.lineTo(0, 0); const f = solid(slab(s, 0.02, 0.004), COLORS.red, { at: [x + 0.01, 0.68, z], rot: [0, -0.25, 0], fat: 0.008, to: g }); f.userData.wave = 1;
      solid(new T.SphereGeometry(0.038, 14, 10), COLORS.yellow, { at: [x, 0.99, z], fat: 0.007, to: g });
    }
    eraser(X, Z) {
      const q = new T.Group(); q.position.set(X, 0.24, Z); q.rotation.y = ((X * 7 + Z * 13) % 5 - 2) * 0.14; this.world.add(q);
      solid(box(0.66, 0.36, 0.44, 0.06), COLORS.rubber, { to: q }); solid(box(0.4, 0.385, 0.465, 0.03), '#4a7df0', { at: [0.1, 0, 0], to: q }); solid(box(0.05, 0.392, 0.472, 0.02), '#ffffff', { at: [-0.02, 0, 0], fat: 0, to: q });
      this.erasers.push({ x: X, z: Z, q });
    }
    pin(x, z) { const g = this.world; solid(new T.CylinderGeometry(0.012, 0.004, 0.3, 8), '#8f9fce', { at: [x, 0.15, z], fat: 0.005, to: g }); solid(new T.CylinderGeometry(0.075, 0.1, 0.16, 18), COLORS.red, { at: [x, 0.38, z], to: g }); solid(new T.CylinderGeometry(0.12, 0.12, 0.035, 20), COLORS.red, { at: [x, 0.47, z], to: g }); }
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
        for (let i = 0; i < 7; i++) { const w = new T.Mesh(box(0.22 + (i % 3) * 0.1, 0.028, 0.004, 0.002).rotateX(-Math.PI / 2), flat('#6f86ff')); w.position.set((a + b) / 2 + Math.sin(i * 5 + k) * 0.25 * m[0].length / 2, 0.02, z0 - 1.9 + i * 1.05); w.userData.ripple = i; this.world.add(w); }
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
      if (what === 'level') b.copy(this.levels[at].box); else { const p = this.robot.root.position; b.setFromCenterAndSize(new T.Vector3(p.x, 0.72, p.z), what === 'robot' ? new T.Vector3(1.15, 1.55, 1.15) : what === 'home' ? new T.Vector3(1.9, 1.75, 1.7) : new T.Vector3(3.4, 1.9, 2.6)); if (what === 'home') b.translate(new T.Vector3(0.35, 0.08, 0)); }
      const v = this.view, close = what === 'robot' || what === 'home', el = what === 'home' ? 0.33 : close ? 0.2 : v.el, az = what === 'robot' ? 0.95 : what === 'home' ? 1.05 : v.az, c = b.getCenter(new T.Vector3()), half = Math.tan(this.cam.fov * Math.PI / 360) * 0.9, th = half * this.cam.aspect, tv = half * (1 - this.pad / (this.el.clientHeight || 1));
      const f = new T.Vector3(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)), r = new T.Vector3(Math.cos(az), 0, -Math.sin(az)), u = new T.Vector3().crossVectors(r, f);
      let d = 2.4; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const q = new T.Vector3(x, y, z).sub(c), z1 = q.dot(f); d = Math.max(d, Math.abs(q.dot(r)) / th - z1, Math.abs(q.dot(u)) / tv - z1); }
      this.want = { dist: d, target: c, el, az }; if (now) { v.dist = d; v.target.copy(c); v.cel = el; v.caz = az; }
    }
    headOnScreen() { const p = this.robot.root.position.clone(), q = p.clone(), H = this.el.clientHeight; p.y += 1.5; p.project(this.cam); q.project(this.cam); return { x: (p.x + 1) / 2 * this.el.clientWidth, y: (1 - p.y) / 2 * H, tall: (p.y - q.y) / 2 * H }; }

    // ----- what the robot does -----
    enter(i) { const l = this.levels[i]; this.offset = l.offset; this.noMarks = !!l.river; this.put(l.start.x, l.start.z, l.dirIndex); }
    put(x, z, dir) { const r = this.robot; r.root.position.set(x + this.offset.x, 0.05, z + this.offset.z); r.turnTo(HEADING[dir]); r.still(); this.listening = false; }
    spot() { const p = this.robot.root.position; return { x: p.x, z: p.z }; }
    moveTo(x, z) { const p = this.robot.root.position; p.x = x; p.z = z; this.dust(); }
    clearMarks() { for (const m of [...this.marks.children]) this.marks.remove(m); for (const g of this.gates) g.arm.rotation.x = 0; }
    mark(n, x, z) {
      if (this.noMarks) return;
      const map = once('mark' + n, () => words((c, W, H) => { c.fillStyle = '#1d2558'; c.font = '800 150px "Shantell Sans", sans-serif'; c.textAlign = 'center'; c.fillText(n, W / 2, H * 0.7); }));
      const m = new T.Mesh(new T.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(x + 0.25, 0.06, z + 0.26); this.marks.add(m);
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
      const r = this.robot, t = r.tilt, p = r.root.position, era = this.era, far = { eraser: 0.34, gate: 0.52, edge: 0.22 }[why], dx = Math.sin(r.heading), dz = Math.cos(r.heading);
      await this.tween(rolling ? far * 400 : 270, k => { t.position.z = far * k; }, rolling ? k => k : k => k * k); if (era !== this.era) return;
      if (why === 'edge') { // stops at the very edge, tips over, waves his arms and sits back
        this.sound('edge'); r.hands = 1; r.squint = 0; r.look = 0; const foot = 0.24, tip = a => { t.rotation.x = a; t.position.y = Math.sin(a) * foot; t.position.z = far + foot * (1 - Math.cos(a)); };
        await this.tween(1300, (e, k) => tip((0.27 * Math.sin(Math.min(1, k * 5) * Math.PI / 2) + 0.11 * Math.sin(k * 21)) * (k > 0.8 ? Math.pow((1 - k) / 0.2, 1.6) : 1))); if (era !== this.era) return;
        r.hands = 0; r.kick(-2); this.ringOfDust(6, 0.075); await this.tween(300, k => { t.position.z = far * (1 - k); }); return;
      }
      const hit = why === 'eraser'; this.sound(hit ? 'bump' : 'rattle'); this.quake = hit ? 1 : 0.4; r.kick(hit ? -3.4 : -1.4);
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
    async cheer() {
      const r = this.robot, t = r.tilt, era = this.era; if (r.afloat) return;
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
    async flyAway() { const r = this.robot, p = r.root.position, era = this.era; let n = 0; r.kick(-3); this.sound('fly'); await this.wait(260); if (era !== this.era) return; r.flying = true; r.hands = 1; await this.tween(2600, (e, k) => { p.y = 0.05 + k * k * 6; if (!this.quiet && k * 26 > n) { n++; this.puff(p.x + (Math.random() - 0.5) * 0.3, p.y + 0.2, p.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.2, -1, (Math.random() - 0.5) * 1.2, 0.12, 0.8); } }); }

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
      this.world.traverse(m => { if (m.userData.wave) m.rotation.y = -0.25 + Math.sin(t * 3) * 0.14; else if (m.userData.ripple !== undefined) m.position.y = 0.02 + Math.sin(t * 2 + m.userData.ripple) * 0.004; });
      this.flyBits(dt);
      if (!this.away) this.r.render(this.s, this.cam);
    }
  }
  return Stage3D;
}
