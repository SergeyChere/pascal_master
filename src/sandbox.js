// ===== The sandbox: the child builds a desk for the robot and writes any program =====
// A desk: { m: seven rows of nine letters, d: where the robot looks, c: the program, s: 1 if the big screen always stands there }
// world.js explains the letters.
const DESK = [9, 7];
// The tools: c is the letter, word is the Pascal that belongs to it
const TOOLS = [
  { id: 'robot', name: 'Robot', c: 'S', tip: 'Tap a square, and he stands there. Tap him, and he turns.' },
  { id: 'road', name: 'Road', c: '.', word: 'go', tip: 'Draw a road. He drives only on it.' },
  { id: 'flag', name: 'Flag', c: 'F', tip: 'The end of the road. Here he is happy.' },
  { id: 'pin', name: 'Pin', c: 'o', word: 'grab', tip: 'It lies on the road. On this square he can `grab;` it.' },
  { id: 'lamp', name: 'Lamp', c: 'l', word: 'press', tip: 'It stands beside the road. He turns to it, then `press;`' },
  { id: 'light', name: 'Light', c: 'L', word: 'light', tip: "`light` is 'red' or 'green'. It changes while he waits." },
  { id: 'arrow', name: 'Arrow', c: '<', word: 'arrow', tip: "On this square `arrow` is 'left' or 'right'. Tap again to change it." },
  { id: 'thing', name: 'Thing', c: '1', word: 'look', tip: "Beside the road. `look` tells its name. Tap again for the next one." },
  { id: 'eraser', name: 'Eraser', c: '#', word: 'canGo', tip: 'It is in his way: here `canGo` is false.' },
  { id: 'brick', name: 'Brick', c: 'X', word: 'canGo', tip: 'Walls for a maze: here `canGo` is false.' },
  { id: 'ink', name: 'Ink', c: '~', word: 'canGo', tip: 'He can fall in! Here `canGo` is false.' },
  { id: 'away', name: 'Empty', c: ' ', tip: 'Tap or draw, and the squares are empty again.' },
];

// What a tap makes of a square: the same tool once more changes the thing or takes it away
function afterTap(c, tool) {
  if (tool === '<') return c === '<' ? '>' : c === '>' ? '.' : '<';
  if (tool === '1') return THINGS[c - 1] ? (+c < THINGS.length ? String(+c + 1) : ' ') : '1';
  return c !== tool ? tool : 'oFL#'.includes(c) ? '.' : ' ';
}
// What the child reads after the tap: the exact word for his program
function wordHere(c) {
  return THINGS[c - 1] ? `On the road beside it \`look\` is '${THINGS[c - 1]}'. Tap again for the next one.` : c === '<' || c === '>' ? `Here \`arrow\` is '${c === '<' ? 'left' : 'right'}'. Tap again to change it.` : '';
}
// The rows with one new square. There is only one robot, and he stays; there is only one flag
function putOn(rows, x, z, c) {
  if (rows[z][x] === c || rows[z][x] === 'S') return rows;
  if (c === 'S' || c === 'F') rows = rows.map(r => r.replace(c, '.'));
  return rows.map((r, i) => i === z ? r.slice(0, x) + c + r.slice(x + 1) : r);
}
// A desk from the memory of the browser may be broken: only a good one is used
function goodDesk(k) {
  return !!k && Array.isArray(k.m) && k.m.length === DESK[1] && k.m.every(r => typeof r === 'string' && r.length === DESK[0] && /^[ .SFoLl<>#X~1-6]+$/.test(r)) && k.m.join('').split('S').length === 2 && k.d in DIRS && typeof k.c === 'string';
}

// ---------- new desks ----------
// Another maze every time: the way is dug from the first corner, the flag stands as far away as possible
function newMaze(random = Math.random) {
  const [W, H] = DESK, m = Array.from({ length: H }, () => Array(W).fill('X')), way = [[0, 0, 0]]; let far = way[0]; m[0][0] = 'S';
  while (way.length) {
    const [x, z, n] = way[way.length - 1], free = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => m[z + b] && m[z + b][x + a] === 'X');
    if (!free.length) { way.pop(); continue; }
    const [a, b] = free[Math.floor(random() * free.length)], q = [x + a, z + b, n + 1]; m[z + b / 2][x + a / 2] = m[z + b][x + a] = '.'; way.push(q); if (q[2] > far[2]) far = q;
  }
  m[far[1]][far[0]] = 'F'; return m.map(r => r.join(''));
}
const NEW_DESKS = [
  { id: 'road', name: 'Road', make: () => ({ m: ['         ', '   l     ', ' S..o... ', '       . ', '      1. ', '       F ', '         '], d: 'E' }) },
  { id: 'field', name: 'Field', make: () => ({ m: ['........F', '..o......', '......o..', '.........', '...o.....', '.......o.', 'S........'], d: 'E' }) },
  { id: 'maze', name: 'Maze', make: random => { const m = newMaze(random); return { m, d: m[0][1] === 'X' ? 'S' : 'E' }; } },
  { id: 'screen', name: 'Screen', make: () => ({ m: ['         ', '         ', '         ', '    S    ', '         ', '         ', '         '], d: 'S', s: 1 }) },
  { id: 'empty', name: 'Empty', make: () => ({ m: ['         ', '         ', '         ', '    S    ', '         ', '         ', '         '], d: 'E' }) },
];
const deskName = (k, n) => (k.c.replace(/\{[^}]*\}|\/\/.*/g, ' ').match(/^\s*(?:program|unit)\s+([a-z_]\w*)/i) || [])[1] || `Desk ${n}`;

// ---------- from a desk to a level ----------
const WORDS_OF_THE_TOWER = 'sun moon star cat dog fish robot rocket pizza banana hello music snow rain green red blue ninja dragon banjo'.split(' ');
const wordsIn = src => new Set(src.replace(/'[^'\n]*'?|\{[^}]*\}?|\/\/.*/g, ' ').toLowerCase().match(/[a-z_]\w*/g) || []);
// What the program needs stands behind the desk: the big screen, the logbook, the radio tower
function deskNeeds(k, src) { const w = wordsIn(src), any = (...n) => n.some(x => w.has(x)); return { screen: !!k.s || any('pixel', 'color', 'clrscr'), book: any('assign', 'assignfile'), signal: any('signal') }; }
// src: the program with its toolboxes. whole: all squares, to build on them; otherwise only the part of the desk that is used
function deskLevel(k, { src = '', files = {}, whole = false, random = Math.random } = {}) {
  const [W, H] = DESK, need = whole ? {} : deskNeeds(k, src), used = []; k.m.forEach((r, z) => [...r].forEach((c, x) => { if (whole || c !== ' ') used.push([x, z]); }));
  const xs = used.map(u => u[0]), zs = used.map(u => u[1]), x = Math.min(...xs), z = Math.min(...zs), from = { x, z }, map = k.m.slice(z, Math.max(...zs) + 1).map(r => r.slice(x, Math.max(...xs) + 1));
  const l = { desk: true, map, dir: k.d, from, whole: { x: 0, z: 0, w: W, h: H }, maze: whole }, sec = Math.floor(random() * 6), first = (src.match(/assign(?:file)?\s*\([^,)]*,\s*'([^'\n]+)'/i) || [])[1];
  if (whole) l.grid = true;
  if (/L/.test(map.join(''))) { l.lights = Array.from({ length: 6 }, (_, i) => (i + sec) % 6 < 3 ? 'red' : 'green'); l.round = true; }
  if (need.screen) l.screen = true;
  l.quick = ['delay', 'wait', 'readkey', 'keypressed', 'clrscr'].some(x => wordsIn(src).has(x)); // a game or a cartoon: its dots do not take time
  if (need.signal) l.signal = Array.from({ length: 3 + Math.floor(random() * 3) }, () => WORDS_OF_THE_TOWER[Math.floor(random() * WORDS_OF_THE_TOWER.length)]);
  if (need.book) { l.book = 'road'; l.files = { ...files }; if (first) l.page = [first, files[first] || '']; } // the logbook is open at the file of this program
  return l;
}

// ---------- the dictionary: the robot's words. The Pascal of every chapter comes from the warm-up cards ----------
const ROBOT_WORDS = [
  ['go(3);', 'Drive 3 steps.'], ['turnLeft;', 'Turn left.'], ['turnRight;', 'Turn right.'], ['grab;', 'Pick up the pin on his square.'], ['press;', 'Push the button of the lamp in front of him.'], ['wait(2);', 'Stand still for 2 seconds.'], ['delay(300);', 'A short wait. 1000 is one second.'], ['fly;', 'Fly up and come back.'],
  ["light = 'red'", 'Is the light red? The other color is green.'], ["arrow = 'left'", 'Is there an arrow to the left on his square? The other one is right.'], ["look = 'coin'", 'Is there a coin beside him? Also flower, dice, leaf, candy and button.'], ['canGo', 'True if there is a road in front of him.'], ['s := signal;', 'The next word from the radio tower. After the last one the word is empty.'],
  ["color('red');", 'Take a color: red, orange, yellow, green, blue, purple, pink, white, brown, grey. Black makes a dot dark.'], ['pixel(5, 3);', 'Light up dot 5 in row 3 of the big screen. It has 12 dots in a row and 8 rows.'], ['clrScr;', 'Make the whole screen dark.'],
  ['k := readKey;', 'Wait for a key and put it into the box k: char.'], ['keyPressed', 'True if somebody has pressed a key. The program does not stop and wait.'],
];

// ---------- ideas: [chapter, what to do] ----------
const IDEAS = [
  [1, 'Draw a long road with corners. Can he drive to the flag without a mistake?'],
  [1, 'Let him tell a joke: one line, a short drive, and then the end of the joke.'],
  [2, 'He asks for your name and your favorite animal. Then he tells a story with both.'],
  [3, 'A calculator: he asks for two numbers and says the sum.'],
  [3, 'Two dice: he throws both and says each number and the sum.'],
  [4, 'A quiz: he asks a question. Is the answer right? Then he drives one step.'],
  [4, 'Put a traffic light on the road. He must never drive on red.'],
  [5, 'Put pins on every square of a long road. Grab them all with one loop.'],
  [5, 'Take the Field. Let him drive a square, and then a bigger one.'],
  [6, 'Teach him a dance with your own command. He dances after every pin.'],
  [6, 'Put lamps on both sides of the road and light them all.'],
  [7, 'He asks for a word and says it back to front. Try your name!'],
  [7, 'Put five jokes into an array. He says one of them by luck.'],
  [8, 'He thinks of a number, and you guess it. Save your best game in a file.'],
  [8, 'Put things beside the road. He writes their names into a file.'],
  [9, 'Draw a flag or a house on the big screen with loops.'],
  [9, 'Move a dot over the screen with the keys w a s d. It leaves a line.'],
  [9, 'Build a maze and a game with keys. Then let your dad play it!'],
  [10, 'A ball flies over the screen and jumps back from the walls. Use clrScr and delay.'],
  [10, 'Write a toolbox with your best commands and use it in a new program.'],
];
if (typeof module !== 'undefined') module.exports = { DESK, TOOLS, afterTap, wordHere, putOn, goodDesk, newMaze, NEW_DESKS, deskName, deskNeeds, deskLevel, wordsIn, ROBOT_WORDS, IDEAS };
