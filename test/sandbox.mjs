// The rules of the sandbox, and a sample program for every idea: it must work on a desk, and in the real Free Pascal too
import { createRequire } from 'module'; import { FPC, compare } from './robot.mjs';
const require = createRequire(import.meta.url), Pascal = require('../src/pascal.js'), W = require('../src/world.js'); Object.assign(globalThis, W); // the page has one common room for all files
const S = require('../src/sandbox.js'), { simulate, World } = W, { afterTap, putOn, goodDesk, newMaze, NEW_DESKS, deskLevel, deskNeeds, deskName, TOOLS, ROBOT_WORDS, IDEAS } = S;
let bad = 0; const check = (ok, ...a) => { if (!ok) { bad++; console.log('✗', ...a); } };
const fresh = id => ({ c: '', ...NEW_DESKS.find(d => d.id === id).make(Math.random) }), dice = () => { let a = 7; return () => (a = a * 16807 % 2147483647) / 2147483647; };

// ----- building -----
for (const d of NEW_DESKS) check(goodDesk(fresh(d.id)), d.id, 'is not a good desk');
for (let i = 0; i < 300; i++) { // every maze has a way to the flag, and every square of the road can be reached
  const m = newMaze(), seen = new Set(['0,0']), todo = [[0, 0]]; while (todo.length) { const [x, z] = todo.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${z + b}`, c = (m[z + b] || '')[x + a]; if (c && c !== 'X' && !seen.has(k)) { seen.add(k); todo.push([x + a, z + b]); } } }
  if (seen.size !== m.join('').replace(/X/g, '').length || m.join('').split('F').length !== 2) { check(false, 'a maze with a closed place', '\n' + m.join('\n')); break; }
}
{ let m = fresh('road').m; for (let i = 0; i < 6000; i++) { const t = TOOLS[Math.floor(Math.random() * TOOLS.length)], x = Math.floor(Math.random() * 9), z = Math.floor(Math.random() * 7); m = putOn(m, x, z, t.c === 'S' ? 'S' : afterTap(m[z][x], t.c)); if (!goodDesk({ m, d: 'N', c: '' }) || m.join('').split('F').length > 2) { check(false, 'a broken desk after the tool', t.name, m); break; } } }
check(afterTap('.', '.') === ' ' && afterTap(' ', 'L') === 'L' && afterTap('L', 'L') === '.' && afterTap('<', '<') === '>' && afterTap('>', '<') === '.' && afterTap('1', '1') === '2' && afterTap('6', '1') === ' ' && afterTap('X', '1') === '1' && afterTap('l', 'l') === ' ', 'a second tap');
check(!goodDesk(null) && !goodDesk({}) && !goodDesk({ ...fresh('road'), m: ['S'] }) && !goodDesk({ ...fresh('road'), d: 'Q' }) && !goodDesk({ ...fresh('road'), m: fresh('road').m.map(r => r.replace('S', '.')) }), 'a broken desk passes');
check(deskName({ c: 'program Party;' }, 3) === 'Party' && deskName({ c: '{ x } unit Moves;' }, 3) === 'Moves' && deskName({ c: "begin writeln('program A;') end." }, 3) === 'Desk 3', 'names of desks');

// ----- the world -----
const drive = (m, d, src, more) => simulate(Pascal, src, { ...deskLevel({ m, d, c: src }, { src, random: dice() }), ...more });
const row = r => ['         ', '         ', '         ', r.padEnd(9), '         ', '         ', '         '];
{ const l = deskLevel(fresh('road'), {}); check(l.map[1][0] === 'S' && l.from.x === 1 && l.from.z === 1 && l.map.length === 5 && l.map.every(r => r.length === 7), 'the used part of a desk', l); }
{ const r = drive(row('S<.>.'), 'E', "begin writeln(arrow); go(1); writeln(arrow); go(1); writeln(arrow); go(1); writeln(arrow); end."); check(r.world.lines.join() === 'none,left,none,right', 'arrows', r.world.lines, r.error); }
{ const r = drive(row('S.~.'), 'E', 'begin go(1); if canGo then writeln(1) else writeln(0); go(1); go(1); end.'); check(r.world.stop === 'ink' && r.world.out === '0\n' && r.world.x === 2, 'ink', r.world.stop, r.world.out); }
{ const m = row('S.....'); m[2] = '123456   '; const r = drive(m, 'E', 'var i: integer; begin for i := 1 to 6 do begin write(look); if i < 6 then go(1); end; end.'); check(r.world.out === THINGS.join(''), 'things', r.world.out, r.error); }
for (let i = 0; i < 40; i++) { const m = row('S.L..LF'), src = "begin while canGo do begin while light = 'red' do wait(1); go(1); end; end.", r = simulate(Pascal, src, deskLevel({ m, d: 'E', c: '' }, { src })); if (r.world.stop || !r.world.atGoal) { check(false, 'he waited for green, but', r.world.stop); break; } }
{ let red = 0, green = 0; for (let i = 0; i < 60; i++) { const w = new World(deskLevel({ m: row('SL'), d: 'E', c: '' })), a = []; for (let k = 0; k < 12; k++) { a.push(w.light); w.act({ act: 'wait', n: 1 }); } red += a.filter(c => c === 'red').length; green += a.filter(c => c === 'green').length; check(a.slice(0, 6).join() === a.slice(6).join(), 'the light goes round', a); } check(red === green, 'red', red, 'green', green); }
{ const n = src => { const k = deskNeeds({ c: src }, src); return Object.keys(k).filter(x => k[x]).join(); }; check(n('begin pixel(1, 1); end.') === 'screen' && n("begin writeln('pixel'); {signal} end.") === '' && n("begin assign(f, 'a.txt'); s := signal; end.") === 'book,signal' && deskNeeds({ s: 1 }, '').screen, 'what a program needs'); }

// ----- the dictionary -----
for (const [code, what] of ROBOT_WORDS) {
  const src = `var s: string; k: char; b: boolean;\nbegin\n  ${/;$/.test(code) ? code : `b := ${code};`}\nend.`; try { Pascal.compile(src); } catch (e) { check(false, code, '→', e.message); } check(/[.?!]$/.test(what), 'no dot at the end:', what);
}
for (const w of Object.keys(Pascal.ROBOT).concat(Object.keys(Pascal.SENSES))) check(ROBOT_WORDS.some(([c]) => new RegExp(`\\b${w}\\b`, 'i').test(c)), 'the dictionary has no', w);

// ----- a program for every idea: [the first words of the idea, desk, program, answers, what must come out] -----
const pins = row('Sooooooo'), lamps = row(' S....'); lamps[2] = '  llll   '; lamps[4] = '  llll   '; const beside = row('S....F'); beside[2] = ' 1 5 4   ';
const maze = ['S.X......', 'X.X.XXX.X', '..X.X...X', '.XX.X.X..', '....X.XX.', '.XXXX.X..', '......XF.'];
const SAMPLES = [
  ['Draw a long road', fresh('road'), 'begin\n  go(6);\n  turnRight;\n  go(3);\nend.', [], r => r.world.atGoal],
  ['Let him tell a joke', fresh('road'), "begin\n  writeln('Why does the robot like roads?');\n  go(2);\n  writeln('They have no stairs!');\nend.", [], r => r.world.lines.length === 2],
  ['He asks for your name', fresh('road'), "var name, animal: string;\nbegin\n  writeln('What is your name?');\n  readln(name);\n  writeln('Your favorite animal?');\n  readln(animal);\n  writeln('Once ', name, ' met a big ', animal, '.');\n  writeln('The ', animal, ' said: Hello, ', name, '!');\nend.", ['Max', 'cat'], r => /Once Max met a big cat/.test(r.world.out)],
  ['A calculator', fresh('road'), "var a, b: integer;\nbegin\n  writeln('Two numbers, please!');\n  readln(a);\n  readln(b);\n  writeln(a, ' + ', b, ' = ', a + b);\nend.", [12, 30], r => /= 42/.test(r.world.out)],
  ['Two dice', fresh('road'), "var a, b: integer;\nbegin\n  randomize;\n  a := random(6) + 1;\n  b := random(6) + 1;\n  writeln(a, ' and ', b);\n  writeln('Together: ', a + b);\nend.", [], r => { const [a, b, s] = r.world.out.match(/\d+/g).map(Number); return a + b === s; }],
  ['A quiz', fresh('road'), "var n: integer;\nbegin\n  writeln('How much is 7 * 8?');\n  readln(n);\n  if n = 56 then go(1) else writeln('No, it is 56.');\nend.", [56], r => r.world.steps === 1],
  ['Put a traffic light', { m: row('S...L..F'), d: 'E' }, "begin\n  go(3);\n  while light = 'red' do wait(1);\n  go(4);\nend.", [], r => r.world.atGoal],
  ['Put pins on every', { m: pins, d: 'E' }, 'var i: integer;\nbegin\n  for i := 1 to 7 do begin\n    go(1);\n    grab;\n  end;\nend.', [], r => !r.world.pins.size],
  ['Take the Field', fresh('field'), 'var i, n: integer;\nbegin\n  for n := 2 to 6 do\n    for i := 1 to 4 do begin\n      go(n);\n      turnLeft;\n    end;\nend.', [], r => r.world.steps === 80],
  ['Teach him a dance', { m: pins, d: 'E' }, 'var i: integer;\nprocedure dance;\nbegin\n  turnLeft;\n  turnRight;\n  turnRight;\n  turnLeft;\nend;\nbegin\n  for i := 1 to 7 do begin\n    go(1);\n    grab;\n    dance;\n  end;\nend.', [], r => !r.world.pins.size && r.world.dir === 0],
  ['Put lamps on both', { m: lamps, d: 'E' }, 'var i: integer;\nprocedure lights;\nbegin\n  turnLeft;\n  press;\n  turnRight;\n  turnRight;\n  press;\n  turnLeft;\nend;\nbegin\n  for i := 1 to 4 do begin\n    go(1);\n    lights;\n  end;\nend.', [], r => !r.world.dark && r.world.lamps.size === 8],
  ['He asks for a word', fresh('empty'), "var s: string; i: integer;\nbegin\n  writeln('A word, please!');\n  readln(s);\n  for i := length(s) downto 1 do write(s[i]);\n  writeln;\nend.", ['robot'], r => /tobor/.test(r.world.out)],
  ['Put five jokes', fresh('empty'), "var j: array[1..5] of string;\nbegin\n  randomize;\n  j[1] := 'I am so fast, my shadow is late.';\n  j[2] := 'My favorite food? Microchips!';\n  j[3] := 'I never sleep. I only have a break for loading.';\n  j[4] := 'Knock, knock! It is me, the robot.';\n  j[5] := 'I counted sheep. There were 1024.';\n  writeln(j[random(5) + 1]);\nend.", [], r => r.world.lines.length === 1],
  ['He thinks of a number', fresh('empty'), "var f: text; n, x, tries, best: integer;\nbegin\n  randomize;\n  n := random(100) + 1;\n  tries := 0;\n  repeat\n    writeln('Your number?');\n    readln(x);\n    tries := tries + 1;\n    if x < n then writeln('More!');\n    if x > n then writeln('Less!');\n  until (x = n) or (tries = 7);\n  assign(f, 'best.txt');\n  reset(f);\n  readln(f, best);\n  close(f);\n  if (x = n) and (tries < best) then begin\n    rewrite(f);\n    writeln(f, tries);\n    close(f);\n    writeln('A new record!');\n  end;\nend.", (n) => [50, 25, 12, 6, 3, 2, 1][n], r => 'best.txt' in r.world.files, { 'best.txt': '99\n' }],
  ['Put things beside', { m: beside, d: 'E' }, "var f: text; thing: string;\nbegin\n  assign(f, 'things.txt');\n  rewrite(f);\n  while canGo do begin\n    go(1);\n    thing := look;\n    if thing <> 'nothing' then writeln(f, thing);\n  end;\n  close(f);\nend.", [], r => r.world.files['things.txt'] === 'flower\ncandy\ncoin\n'],
  ['Draw a flag', fresh('screen'), "var x, y: integer;\nbegin\n  for y := 1 to 6 do\n    for x := 3 to 10 do begin\n      if y < 3 then color('white') else if y < 5 then color('blue') else color('red');\n      pixel(x, y);\n    end;\nend.", [], r => r.world.dots.size === 48 && r.world.dots.get('3,1') === 'white' && r.world.dots.get('10,6') === 'red'],
  ['Move a dot', fresh('screen'), "uses Crt;\nvar x, y: integer; k: char;\nbegin\n  x := 6;\n  y := 4;\n  color('green');\n  repeat\n    pixel(x, y);\n    k := readKey;\n    case k of\n      'w': if y > 1 then y := y - 1;\n      's': if y < 8 then y := y + 1;\n      'a': if x > 1 then x := x - 1;\n      'd': if x < 12 then x := x + 1;\n    end;\n  until k = 'q';\nend.", [...'dddsssaaq'], r => r.world.dots.size === 9 && r.world.dots.has('7,7')],
  ['Build a maze', { m: maze, d: 'E' }, "var k: char;\nbegin\n  repeat\n    k := readKey;\n    case k of\n      'w': if canGo then go(1);\n      'a': turnLeft;\n      'd': turnRight;\n    end;\n  until k = 'q';\n  writeln('Good game!');\nend.", [...'wdwwdwawwq'], r => r.world.steps === 6 && !r.world.stop],
  ['A ball flies', fresh('screen'), "uses Crt;\nvar x, y, dx, dy, i: integer;\nbegin\n  x := 2;\n  y := 2;\n  dx := 1;\n  dy := 1;\n  color('yellow');\n  for i := 1 to 100 do begin\n    clrScr;\n    pixel(x, y);\n    x := x + dx;\n    y := y + dy;\n    if (x = 1) or (x = 12) then dx := -dx;\n    if (y = 1) or (y = 8) then dy := -dy;\n    delay(100);\n  end;\nend.", [], r => r.world.dots.size === 1 && Math.round(r.world.clock) === 10],
  ['Write a toolbox', fresh('field'), 'program Trip;\nuses Moves;\nbegin\n  square(3);\n  square(5);\nend.', [], r => r.world.steps === 32, {}, { moves: 'unit Moves;\ninterface\nprocedure square(n: integer);\nimplementation\nprocedure square(n: integer);\nvar i: integer;\nbegin\n  for i := 1 to 4 do begin\n    go(n);\n    turnLeft;\n  end;\nend;\nend.' }],
];
IDEAS.forEach(([ch, text], i) => {
  check(ch >= (IDEAS[i - 1]?.[0] ?? 1) && ch <= 10, 'the ideas go from easy to hard:', text); const all = SAMPLES.filter(s => text.startsWith(s[0])); if (all.length !== 1) return check(false, 'no sample for the idea', text);
  const [, k, src, answers, ok, files = {}, units] = all[0], level = () => ({ ...deskLevel({ c: src, ...k }, { src, files }), units }), res = simulate(Pascal, src, level(), typeof answers === 'function' ? answers : answers.map(String));
  if (res.error || res.starved || res.world.stop) return check(false, text, res.error?.line, res.error?.message, res.world.stop); check(ok(res), text, JSON.stringify(res.world.out).slice(0, 200), res.world.steps, [...res.world.dots.keys()].length);
  const t = compare(src, level(), typeof answers === 'function' ? answers : answers.map(String)); check(!t, text, ...(t || []));
});
check(SAMPLES.length === IDEAS.length, 'samples:', SAMPLES.length, 'ideas:', IDEAS.length);
console.log(bad ? `${bad} problems` : `Sandbox: all good. ${IDEAS.length} ideas work on the desks${FPC ? ' and in Free Pascal' : ''}.`); process.exit(bad ? 1 : 0);
