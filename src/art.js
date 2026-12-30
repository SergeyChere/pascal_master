// ===== The flat robot: icons for the parts, and the robot for devices without 3D =====
// The picture is 420 x 470. ghost = the drawing, full = the real part, box = the frame for an icon.
const STEEL = '#a9b8de', TYRE = '#3b4686';
const rings = (d, w) => `<path d="${d}" fill="none" stroke="var(--ol)" stroke-width="${w + 8}"/><path d="${d}" fill="none" stroke="#cfd8f2" stroke-width="${w}"/><path d="${d}" fill="none" stroke="#8f9fce" stroke-width="${w}" stroke-dasharray="4 9" stroke-linecap="butt"/>`;
const hand = '<path d="M-19 3 L-30 -22 Q-33 -31 -25 -33 Q-18 -34 -15 -26 L-10 -14 L-9 -36 Q-8 -45 0 -45 Q8 -45 9 -36 L10 -14 L16 -25 Q20 -33 27 -31 Q34 -28 31 -20 L20 4 Q17 20 0 20 Q-17 20 -19 3Z"';
const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${TYRE}"/><circle cx="${x}" cy="${y}" r="${r - 7}" fill="none" stroke="#6573c0" stroke-width="4" stroke-dasharray="7 7"/><circle cx="${x}" cy="${y}" r="${r * 0.46}" fill="#ffc83a"/><circle cx="${x}" cy="${y}" r="3.5" fill="var(--ol)" stroke="none"/>`;
const booster = '<path d="M84 354 Q98 420 112 354Z" fill="#ffb224"/><path d="M91 354 Q98 392 105 354Z" fill="#fff0a8" stroke="none"/><path d="M84 332 H112 L121 354 H75Z" fill="' + STEEL + '"/><path d="M79 250 Q98 198 117 250 V332 H79Z" fill="#ee4650"/><path d="M104 226 Q113 236 117 250 V332 H102Z" fill="#b92533" opacity=".55" stroke="none"/><path d="M79 266 H117 V284 H79Z" fill="#fff"/><path d="M88 238 Q91 229 96 224" fill="none" stroke="#fff" opacity=".8"/>';
const boosterGhost = '<path d="M84 332 H112 L121 354 H75Z"/><path d="M79 250 Q98 198 117 250 V332 H79Z"/><path class="ln" d="M79 266 H117 M79 284 H117"/>';
const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].flatMap((r, y) => [...r].map((c, x) => c === '#' ? `M${163 + x * 7.2} ${250 + y * 7.2}h7.4v7.4h-7.4z` : '')).join('');

const ART = {
  head: {
    box: [106, 82, 210, 146],
    ghost: '<path d="M188 200 V222 H234 V200"/><rect x="110" y="128" width="22" height="36" rx="8"/><rect x="290" y="125" width="22" height="36" rx="8"/><path d="M146 92 L274 88 Q290 88 292 103 L298 184 Q299 200 283 201 L141 204 Q125 204 126 188 L130 107 Q131 93 146 92Z"/><rect x="166" y="163" width="90" height="26" rx="12"/>',
    full: `<path d="M187 198 V222 H235 V198Z" fill="${STEEL}"/><path d="M188 211 H234" fill="none"/><rect x="110" y="128" width="22" height="36" rx="8" fill="${STEEL}"/><rect x="290" y="125" width="22" height="36" rx="8" fill="${STEEL}"/>
      <path d="M146 92 L274 88 Q290 88 292 103 L298 184 Q299 200 283 201 L141 204 Q125 204 126 188 L130 107 Q131 93 146 92Z" fill="#ff8a2a"/><path d="M264 90 L274 90 Q288 90 290 103 L296 184 Q297 198 283 199 L226 200 Q292 168 264 90Z" fill="#dd6207" opacity=".5" stroke="none"/><path d="M144 122 L145 112 Q146 106 153 106 L176 105" fill="none" stroke="#fff" stroke-width="6" opacity=".8"/>
      <rect x="166" y="163" width="90" height="26" rx="12" fill="#26306b"/><path d="M182 170 V182 M196 170 V182 M210 170 V182 M224 170 V182 M239 170 V182" fill="none" stroke="#ffe2b8" stroke-width="5"/>`,
  },
  body: {
    box: [108, 208, 206, 170],
    ghost: '<path d="M134 220 L288 218 Q304 218 304 234 L299 354 Q298 370 283 370 L137 371 Q122 371 121 355 L117 236 Q117 220 134 220Z"/><rect x="135" y="322" width="46" height="34" rx="5"/><rect x="188" y="322" width="46" height="34" rx="5"/><rect x="241" y="322" width="46" height="34" rx="5"/>',
    full: `<path d="M134 220 L288 218 Q304 218 304 234 L299 354 Q298 370 283 370 L137 371 Q122 371 121 355 L117 236 Q117 220 134 220Z" fill="#19b6ad"/><path d="M280 220 L288 220 Q302 220 302 234 L297 354 Q296 368 283 368 L212 369 Q318 330 280 220Z" fill="#067f79" opacity=".45" stroke="none"/><path d="M130 262 L129 240 Q129 232 137 232 L146 232" fill="none" stroke="#fff" stroke-width="5" opacity=".75"/>
      ${[['x', 135], ['y', 188], ['z', 241]].map(([t, x]) => `<rect x="${x}" y="322" width="46" height="34" rx="5" fill="#8fe6df"/><circle cx="${x + 23}" cy="348" r="2.6" fill="var(--ol)" stroke="none"/><text x="${x + 23}" y="340" class="drawer">${t}</text>`).join('')}`,
  },
  brain: {
    box: [136, 18, 152, 84],
    ghost: '<path d="M150 88 C146 42 182 26 212 26 C242 26 278 40 274 85"/><path d="M174 84 C158 82 158 68 170 64 C168 50 186 44 196 50 C204 40 222 40 228 50 C242 44 256 52 253 64 C266 68 264 83 250 84Z"/><rect x="143" y="83" width="137" height="13" rx="6"/>',
    full: `<path d="M150 88 C146 42 182 26 212 26 C242 26 278 40 274 85Z" fill="#c9ecff"/><path d="M174 84 C158 82 158 68 170 64 C168 50 186 44 196 50 C204 40 222 40 228 50 C242 44 256 52 253 64 C266 68 264 83 250 84Z" fill="#ff7fa8"/><path d="M212 44 V82 M196 50 C190 58 198 66 205 62 M228 50 C236 58 226 68 219 63 M178 74 C186 68 194 74 192 83 M246 72 C238 66 230 73 232 83" fill="none" stroke-width="3"/><path d="M163 62 C167 46 180 38 192 36" fill="none" stroke="#fff" stroke-width="6"/><rect x="143" y="83" width="137" height="13" rx="6" fill="${STEEL}"/>`,
  },
  eyes: {
    box: [144, 92, 126, 72],
    ghost: '<circle cx="178" cy="133" r="24"/><circle cx="243" cy="130" r="18"/>',
    full: '<g class="blink"><circle cx="178" cy="133" r="24" fill="#fff"/><circle cx="182" cy="135" r="13" fill="#2f9df4" stroke-width="3"/><circle cx="183" cy="136" r="6" fill="#1d2558" stroke="none"/><circle cx="178" cy="130" r="4" fill="#fff" stroke="none"/><circle cx="243" cy="130" r="18" fill="#fff"/><circle cx="246" cy="132" r="9.5" fill="#2f9df4" stroke-width="3"/><circle cx="247" cy="133" r="4.5" fill="#1d2558" stroke="none"/><circle cx="243" cy="128" r="3" fill="#fff" stroke="none"/></g><path d="M229 105 Q244 97 258 106" fill="none" stroke-width="6"/>',
  },
  wheels: {
    box: [106, 366, 210, 90],
    ghost: '<path d="M146 370 H276 L292 394 H130Z"/><circle cx="148" cy="419" r="31"/><circle cx="274" cy="419" r="31"/><circle cx="211" cy="425" r="25"/>',
    full: `<path d="M146 370 H276 L292 394 H130Z" fill="${STEEL}"/>${wheel(148, 419, 31)}${wheel(274, 419, 31)}${wheel(211, 425, 25)}`,
  },
  arms: {
    box: [14, 140, 122, 130],
    ghost: `<path d="M122 240 C96 254 82 238 70 212 L52 222 C68 258 92 276 122 262"/><path d="M299 240 C338 250 362 274 361 312 L339 312 C340 288 326 270 299 262"/><g transform="translate(58 200) rotate(-12)">${hand}/></g><g transform="translate(350 330) rotate(184)">${hand}/></g>`,
    full: `${rings('M122 251 C92 264 74 246 62 216', 14)}${rings('M299 251 C332 260 351 282 350 312', 14)}<g transform="translate(58 200) rotate(-12)">${hand} fill="#ffc83a"/><path d="M-8 6 Q0 11 8 6" fill="none" stroke-width="3"/></g><g transform="translate(350 330) rotate(184)">${hand} fill="#ffc83a"/><path d="M-8 6 Q0 11 8 6" fill="none" stroke-width="3"/></g>`,
  },
  antenna: {
    box: [286, 10, 100, 126],
    ghost: '<path class="ln" d="M302 126 L316 104 L306 86 L322 70 L328 58"/><circle cx="330" cy="44" r="14"/><path class="ln" d="M350 28 Q362 44 350 60 M362 18 Q380 44 362 70"/>',
    full: '<path d="M302 126 L316 104 L306 86 L322 70 L328 58" fill="none" stroke-width="6"/><circle cx="330" cy="44" r="14" fill="#f0434b"/><path d="M323 41 Q325 35 331 35" fill="none" stroke="#fff"/><g class="waves"><path d="M350 28 Q362 44 350 60" fill="none" stroke="#7b5ce0" stroke-width="5"/><path d="M362 18 Q380 44 362 70" fill="none" stroke="#7b5ce0" stroke-width="5"/></g>',
  },
  battery: {
    box: [243, 228, 56, 90],
    ghost: '<rect x="262" y="236" width="16" height="10" rx="3"/><rect x="251" y="245" width="38" height="64" rx="8"/>',
    full: `<rect x="262" y="236" width="16" height="10" rx="3" fill="${STEEL}"/><rect x="251" y="245" width="38" height="64" rx="8" fill="#f4f6ff"/><path d="M257 292 h26 v11 h-26z M257 277 h26 v11 h-26z M257 262 h26 v11 h-26z" fill="#42c26b" stroke="none"/><path d="M275 252 L261 279 H270 L266 301 L281 273 H272Z" fill="#ffd83a" stroke-width="3"/>`,
  },
  screen: {
    box: [128, 228, 118, 90],
    ghost: '<rect x="136" y="236" width="104" height="74" rx="10"/><rect x="145" y="245" width="86" height="56" rx="5"/>',
    full: `<rect x="136" y="236" width="104" height="74" rx="10" fill="#4a57b8"/><rect x="145" y="245" width="86" height="56" rx="5" fill="#141b4d"/><path d="${heart}" fill="#ff6b9a" stroke="none"/>`,
  },
  jet: {
    box: [66, 206, 64, 200],
    ghost: `${boosterGhost}<g transform="matrix(-1 0 0 1 421 0)">${boosterGhost}</g>`,
    full: `<g class="fly">${booster}<g transform="matrix(-1 0 0 1 421 0)">${booster}</g></g>`,
  },
};
const ORDER = ['jet', 'antenna', 'wheels', 'body', 'screen', 'battery', 'arms', 'head', 'brain', 'eyes'];

// a part that is still a drawing is blue, like a pen
const ghost = id => `<g class="ghost">${ART[id].ghost}</g>`;
const full = id => `<g class="full">${ART[id].full}</g>`;
const robotSVG = got => `<svg viewBox="0 0 420 470" class="robot" aria-hidden="true">${ORDER.map(id => got.has(id) ? full(id) : ghost(id)).join('')}</svg>`;
const partSVG = (id, got) => `<svg viewBox="${ART[id].box.join(' ')}" class="part" aria-hidden="true">${got ? full(id) : ghost(id)}</svg>`;

// ===== The desk from above, one square is 60 x 60: for the flat stage, the tools of the sandbox and the small pictures of the desks =====
const EDGE = 'stroke="var(--ol)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const tileSVG = (x, y) => `<rect x="${x + 3}" y="${y + 3}" width="54" height="54" rx="9" fill="var(--road)" stroke="var(--ol)" stroke-width="2.5"/>`;
const THING_SVG = {
  flower: (x, y) => `<path d="M${x + 30} ${y + 30}V${y + 56}" stroke="#42c26b" stroke-width="5"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${(x + 30 + Math.cos(i * 1.257) * 11).toFixed(1)}" cy="${(y + 22 + Math.sin(i * 1.257) * 11).toFixed(1)}" r="8" fill="#ff7fa8" ${EDGE}/>`).join('')}<circle cx="${x + 30}" cy="${y + 22}" r="6" fill="#ffc83a"/>`,
  dice: (x, y) => `<rect x="${x + 14}" y="${y + 14}" width="32" height="32" rx="6" fill="#fff" ${EDGE}/><circle cx="${x + 22}" cy="${y + 22}" r="3.5"/><circle cx="${x + 30}" cy="${y + 30}" r="3.5"/><circle cx="${x + 38}" cy="${y + 38}" r="3.5"/>`,
  leaf: (x, y) => `<path d="M${x + 14} ${y + 48}Q${x + 10} ${y + 12} ${x + 48} ${y + 12}Q${x + 48} ${y + 48} ${x + 14} ${y + 48}Z" fill="#42c26b" ${EDGE}/><path d="M${x + 14} ${y + 48}L${x + 38} ${y + 22}" ${EDGE}/>`,
  coin: (x, y) => `<circle cx="${x + 30}" cy="${y + 30}" r="18" fill="#ffc83a" ${EDGE}/><circle cx="${x + 30}" cy="${y + 30}" r="10" fill="none" stroke="#e79a12" stroke-width="4"/>`,
  candy: (x, y) => `<path d="M${x + 18} ${y + 30}L${x + 5} ${y + 20}V${y + 40}ZM${x + 42} ${y + 30}L${x + 55} ${y + 20}V${y + 40}Z" fill="#ff7fa8" ${EDGE}/><circle cx="${x + 30}" cy="${y + 30}" r="14" fill="#ff8a2a" ${EDGE}/>`,
  button: (x, y) => `<circle cx="${x + 30}" cy="${y + 30}" r="18" fill="#19b6ad" ${EDGE}/>${[[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([a, b]) => `<circle cx="${x + 30 + a}" cy="${y + 30 + b}" r="2.6"/>`).join('')}`,
  stone: (x, y) => `<ellipse cx="${x + 30}" cy="${y + 38}" rx="18" ry="13" fill="#9aa3c7" ${EDGE}/>`,
};
// What stands on a square. c: the letter of the map; o: name (a thing), on (a lamp shines), now (the color of the traffic light), n (a number for the color), right and down (more ink there)
function squareSVG(c, x, y, o = {}) {
  if (c === 'X') { const k = ['#ee4650', '#ffc83a', '#2f9df4', '#42c26b', '#ff8a2a'][Math.abs(o.n || 0) % 5]; return `<rect x="${x + 1.5}" y="${y + 1.5}" width="57" height="57" rx="5" fill="${k}" stroke="var(--ol)" stroke-width="3"/><circle cx="${x + 30}" cy="${y + 30}" r="15" fill="${k}" stroke="var(--ol)" stroke-width="2.5"/>`; }
  if (c === 'l') return `${o.on ? `<circle cx="${x + 30}" cy="${y + 22}" r="27" fill="#ffe97a" opacity=".85"/>` : ''}<path d="M${x + 30} ${y + 54}V${y + 28}M${x + 19} ${y + 54}H${x + 41}" stroke="var(--ol)" stroke-width="5" stroke-linecap="round"/><circle cx="${x + 30}" cy="${y + 21}" r="11" fill="${o.on ? '#ffd21f' : '#8790bd'}" stroke="var(--ol)" stroke-width="3"/>`;
  if (c === 't' || c > '0' && c < '7') return (THING_SVG[o.name || THINGS[c - 1]] || THING_SVG.stone)(x, y);
  if (c === '#') return `<rect x="${x + 9}" y="${y + 14}" width="42" height="30" rx="7" fill="#ff9db4" ${EDGE}/><rect x="${x + 26}" y="${y + 13}" width="18" height="32" fill="#4a7df0" ${EDGE}/>`;
  if (c === 'F' || c === 'E') return `<path d="M${x + 46} ${y + 48}V${y + 4}l-24 9 24 9" fill="#ee4650" ${EDGE}/>`;
  if (c === 'o') return `<path d="M${x + 45} ${y + 40}V${y + 52}" stroke="var(--ol)" stroke-width="3"/><circle cx="${x + 45}" cy="${y + 36}" r="9" fill="${['#ee4650', '#2f9df4', '#42c26b'][Math.abs(o.n || 0) % 3]}" ${EDGE}/>`;
  if (c === '~') return `<rect x="${x - 1}" y="${y - 1}" width="62" height="62" rx="15" fill="#2b41cf"/>${o.right ? `<rect x="${x + 30}" y="${y - 1}" width="60" height="62" fill="#2b41cf"/>` : ''}${o.down ? `<rect x="${x - 1}" y="${y + 30}" width="62" height="60" fill="#2b41cf"/>` : ''}<path d="M${x + 12} ${y + 22}q6 -6 12 0t12 0M${x + 26} ${y + 42}q6 -6 12 0t12 0" fill="none" stroke="#7d92ff" stroke-width="4" stroke-linecap="round"/>`;
  if (c === '<' || c === '>') return `<g transform="translate(${x + 30} ${y + 30})${c === '>' ? ' scale(-1 1)' : ''}"><circle r="21" fill="#2f9df4" ${EDGE}/><path d="M8 13V2Q8 -5 1 -5H-10M-4 -12L-11 -5L-4 2" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  if (c === 'L') { // on a road of a lesson it stands behind the square, on a desk of the sandbox in its corner
    const red = o.now === 'red', [a, b, w, h, r] = o.small ? [x + 3, y - 9, 22, 38, 6.5] : [x + 15, y - 66, 30, 48, 8];
    return `${o.small ? '' : `<rect x="${x + 9}" y="${y + 6}" width="4" height="48" fill="#fff"/>`}<path d="M${a + w / 2} ${b + h}V${o.small ? y + 48 : y + 2}" stroke="var(--ol)" stroke-width="6" stroke-linecap="round"/><rect x="${a}" y="${b}" width="${w}" height="${h}" rx="7" fill="#36418f" stroke="var(--ol)" stroke-width="3"/><circle cx="${a + w / 2}" cy="${b + h * 0.27}" r="${r}" fill="${red ? '#ff3b4a' : '#6d3355'}"/><circle cx="${a + w / 2}" cy="${b + h * 0.72}" r="${r}" fill="${red ? '#2a5d62' : '#2ee67d'}"/>`;
  }
  return '';
}
// The robot from above, very small: his head, and a blue nose that shows where he looks
const headSVG = (x, y, dir = 0) => `<g transform="translate(${x + 30} ${y + 30})"><path d="M29 0L15 -10V10Z" fill="var(--pen)" transform="rotate(${dir * 90})"/><g ${EDGE}><path d="M2 -20V-26" fill="none"/><circle cx="2" cy="-27" r="3.5" fill="#ee4650"/><rect x="-20" y="-19" width="40" height="37" rx="8" fill="#ff8a2a"/><circle cx="-7" cy="-5" r="7" fill="#fff"/><circle cx="9" cy="-5" r="6" fill="#fff"/><path d="M-9 9H10" fill="none"/></g><circle cx="-6" cy="-4" r="3"/><circle cx="9" cy="-4" r="2.6"/></g>`;
// A whole desk as one small picture. screen: the big screen always stands there
function deskSVG(rows, dir, screen) {
  const under = [], ink = [], on = [], at = (x, z) => (rows[z] || '')[x];
  rows.forEach((r, z) => [...r].forEach((c, x) => {
    if (c === ' ') return; const X = x * 60, Z = z * 60;
    if (!/[Xl1-6~]/.test(c)) under.push(tileSVG(X, Z)); if (c === '~') ink.push(squareSVG(c, X, Z, { right: at(x + 1, z) === c, down: at(x, z + 1) === c })); else on.push(c === 'S' ? headSVG(X, Z, dir) : squareSVG(c, X, Z, { small: true, now: 'red', n: x * 3 + z * 7 }));
  }));
  const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].flatMap((r, y) => [...r].map((c, x) => c === '#' ? `<circle cx="${198 + x * 24}" cy="${28 + y * 24}" r="9.5"/>` : '')).join('');
  return `<svg viewBox="-8 -16 ${rows[0].length * 60 + 16} ${rows.length * 60 + 24}" aria-hidden="true">${screen ? `<rect x="130" y="-6" width="280" height="184" rx="16" fill="#141b4d" stroke="var(--ol)" stroke-width="8"/><g fill="#ff6b9a">${heart}</g>` : ''}${under.join('')}${ink.join('')}${on.join('')}</svg>`;
}
