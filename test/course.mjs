import { createRequire } from 'module'; import { spawnSync, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os';
const require = createRequire(import.meta.url);
const Pascal = require('../src/pascal.js'), { World, simulate } = require('../src/world.js'), { CHAPTERS, CARDS, levelOf, programOf, checkContext, judge } = require('../src/course.js');
let bad = 0; const fail = (...a) => { bad++; console.log('✗', ...a); };
export function attempt(r, src, v = r.vary ? r.vary[0] : undefined, inputs = r.answers ? r.answers(v) : []) {
  if (r.unit) { try { if (!Pascal.compile(src).unit) return { err: 'not a toolbox' }; } catch (x) { return { err: `${x.line}: ${x.message}` }; } }
  const sim = simulate(Pascal, ...programOf(r, src, levelOf(r, v)), inputs);
  if (sim.error) return { err: `${sim.error.line}: ${sim.error.message}` };
  if (sim.starved) return { err: 'waits for more answers' };
  const c = checkContext(Pascal, simulate, r, src, sim.world, v);
  if (r.goals) { const g = r.check(c); return { pass: g.goals.every(Boolean) && !sim.world.stop, goals: g.goals, tip: g.tip, stop: sim.world.stop, robot: g.robot }; }
  if (sim.world.stop) return { pass: false, stop: sim.world.stop, line: sim.line };
  const t = judge(r, c); return { pass: t === null, tip: t, out: sim.world.out };
}
if (process.argv[1].endsWith('course.mjs')) {
  const FPC = !spawnSync('fpc', ['-iV']).error; // is Free Pascal installed here?
  const TMP = fs.mkdtempSync(os.tmpdir() + '/fpc-');
  // The robot for Free Pascal: he writes down what he does, and what he sees comes from a file
  fs.writeFileSync(TMP + '/robot.pas', `unit robot;
interface
procedure go(n: longint); procedure turnLeft; procedure turnRight; procedure grab; procedure press; procedure fly;
procedure wait(n: longint); procedure pixel(x, y: longint); procedure color(c: string);
function light: string; function arrow: string; function signal: string; function look: string; function canGo: boolean; function readKey: char;
implementation
var acts, eyes: text;
function sees: string; var s: string; begin readln(eyes, s); sees := s; end;
procedure go(n: longint); begin writeln(acts, 'go ', n); end;
procedure turnLeft; begin writeln(acts, 'turnleft'); end;
procedure turnRight; begin writeln(acts, 'turnright'); end;
procedure grab; begin writeln(acts, 'grab'); end;
procedure press; begin writeln(acts, 'press'); end;
procedure fly; begin writeln(acts, 'fly'); end;
procedure wait(n: longint); begin writeln(acts, 'wait ', n); end;
procedure pixel(x, y: longint); begin writeln(acts, 'pixel ', x, ' ', y); end;
procedure color(c: string); begin writeln(acts, 'color ', c); end;
function light: string; begin light := sees; end;
function arrow: string; begin arrow := sees; end;
function signal: string; begin signal := sees; end;
function look: string; begin look := sees; end;
function canGo: boolean; begin canGo := sees = 'true'; end;
function readKey: char; begin readKey := sees[1]; end;
initialization
  assign(acts, 'acts.txt'); rewrite(acts); assign(eyes, 'eyes.txt'); reset(eyes);
finalization
  close(acts); close(eyes);
end.`);
  const forReal = src => /^\s*unit/i.test(src) ? src.replace(/interface/i, 'interface\nuses robot;') : /\buses\b/i.test(src) ? src.replace(/uses/i, 'uses robot,') : /^\s*program/i.test(src) ? src.replace(';', ';\nuses robot;') : 'uses robot;\n' + src;
  let programs = 0;
  const real = (id, r, src, inputs) => { // the sample answer must also compile and behave the same in Free Pascal
    if (!FPC) return;
    const v = r.vary ? r.vary[0] : undefined, [prog, level] = programOf(r, src, levelOf(r, v)), acts = [], eyes = [], typed = [], dir = fs.mkdtempSync(TMP + '/run-');
    const sim = simulate(Pascal, prog, level, inputs, undefined, (e, a) => { if (e.sense || e.need === 'key') eyes.push(String(a)); else if (e.need) typed.push(a); else if (e.act) acts.push([e.act, ...['n', 'x', 'y', 'c'].filter(k => k in e).map(k => e[k])].join(' ')); });
    for (const [n, t] of Object.entries(level.units || {})) fs.writeFileSync(`${dir}/${n}.pas`, forReal(t));
    fs.writeFileSync(dir + '/a.pas', forReal(prog)); fs.writeFileSync(dir + '/eyes.txt', eyes.map(x => x + '\n').join(''));
    for (const [n, t] of Object.entries(level.files || {})) fs.writeFileSync(`${dir}/${n}`, t);
    const c = spawnSync('fpc', ['-Mobjfpc', '-Sh', '-Fu' + TMP, '-Fu' + dir, '-FU' + dir, '-o' + dir + '/a', dir + '/a.pas'], { encoding: 'utf8' });
    if (c.status) return fail(id, 'Free Pascal:', c.stdout.slice(-400));
    programs++;
    if (/random/.test(src)) return;
    const theirs = execFileSync(dir + '/a', { input: typed.map(x => x + '\n').join(''), encoding: 'utf8', cwd: dir }), did = fs.readFileSync(dir + '/acts.txt', 'utf8').trim();
    if (sim.world.out !== theirs) fail(id, 'talks differently in Free Pascal', JSON.stringify(theirs), JSON.stringify(sim.world.out));
    if (did !== acts.join('\n')) fail(id, 'drives differently in Free Pascal', JSON.stringify(did), JSON.stringify(acts.join('\n')));
    for (const [n, t] of Object.entries(sim.world.files)) if (fs.readFileSync(`${dir}/${n}`, 'utf8') !== t) fail(id, 'writes another file in Free Pascal', n);
  };
  for (const ch of CHAPTERS) {
    for (const l of ch.lessons || []) l.rounds.forEach((r, i) => {
      const id = `${l.id} ${r.kind}`, sample = r.sample || l.sample;
      for (const v of r.vary || [undefined]) { const a = attempt(r, r.answer, v); if (!a.pass) fail(id, v, 'answer does not pass', a); }
      if (i > 0) { const s = attempt(r, sample); if (s.pass) fail(id, 'the old sample already passes'); else console.log(id.padEnd(12), 'sample →', s.err || s.stop || s.tip); }
      const empty = attempt(r, r.unit ? `unit ${r.unit};\ninterface\nimplementation\nend.` : 'begin\nend.'); if (empty.pass) fail(id, 'an empty program passes');
      real(id, r, r.answer, (r.answers ? r.answers(r.vary ? r.vary[0] : undefined) : []).map(String));
    });
    const p = ch.project; if (!p) continue;
    for (const v of p.vary || [undefined]) { const a = attempt(p, p.answer, v); if (!a.pass) fail(p.id, v, 'answer does not pass', a); }
    console.log(p.id.padEnd(12), 'empty →', JSON.stringify(attempt(p, 'begin\nend.')));
    real(p.id, p, p.answer, (p.answers ? p.answers(p.vary ? p.vary[0] : undefined) : []).map(String));
    for (const l of ch.lessons) for (const c of l.cards) if (!CARDS[c]) fail('no card', c);
  }
  const L = id => CHAPTERS.flatMap(c => c.lessons || []).find(l => l.id === id), P = n => CHAPTERS[n - 1].project;
  const T = [
    ['1-1', 1, "begin\n writeln('good morning');\nend.", true], ['1-2', 1, "begin\n writeln('I am here!');\n go(5);\nend.", false], ['1-2', 0, 'begin\n go(2);\nend.', false], ['1-2', 0, 'begin\n go(4);\nend.', false], ['1-2', 0, 'begin\n go(1); go(1); go(1);\nend.', true],
    ['1-3', 1, 'begin\n go(3);\n turnRight;\n go(2);\nend.', false], ['2-1', 1, "var pet: string;\nbegin\n pet := 'cat';\n writeln('I like my ', pet);\n writeln('My ', pet, ' is nice');\nend.", false], ['2-1', 1, "var pet: string;\nbegin\n writeln('I like my dog');\n writeln('My dog is nice');\nend.", false],
    ['2-2', 1, 'begin\n go(4);\n turnRight;\n go(4);\nend.', false], ['2-3', 1, "var steps: integer;\nbegin\n readln(steps);\n go(2);\nend.", false], ['3-1', 2, 'begin\n go(7);\nend.', false], ['3-1', 1, "begin\n writeln('24 * 60');\nend.", false], ['3-1', 1, 'begin\n writeln(1440);\nend.', false],
    ['3-3', 1, "var steps: integer;\nbegin\n readln(steps);\n go(steps);\n go(steps);\nend.", false], ['3-3', 1, "var steps: integer;\nbegin\n readln(steps);\n go(steps + steps);\nend.", true], ['3-4', 0, "var dice: integer;\nbegin\n dice := random(6);\n writeln(dice);\n go(dice);\nend.", false],
  ];
  // chapters 4 to 10: typical mistakes, and other right ways to do it. One line is one program
  const more = (id, i, want, src, v) => T.push([id, i, src, want, v]);
  more('4-1', 0, false, "var age: integer; begin readln(age); if age > 7 then begin writeln('You can drive me!'); writeln('Bye!'); end; end.");
  more('4-1', 1, false, "var pins: integer; begin readln(pins); if pins > 9 then writeln('Wow!'); writeln('Thank you!'); end.");
  more('4-1', 1, true, "var pins: integer; begin readln(pins); if pins >= 11 then writeln('Wow!'); writeln('Thank you!'); end.");
  more('4-1', 2, false, "var s: string; begin readln(s); if s = 'Robot' then writeln('Come in!'); end.");
  more('4-1', 2, false, "begin writeln('Come in!'); end.");
  more('4-2', 0, true, "begin if light = 'green' then go(4) else writeln('I wait'); end.");
  more('4-2', 0, false, "begin if light = 'Green' then go(4) else writeln('I wait'); end.", 'green');
  more('4-2', 0, false, "begin go(4); end.", 'green');
  more('4-2', 0, false, "begin go(4); end.", 'red');
  more('4-2', 1, false, "begin go(3); turnLeft; go(2); end.", 'left');
  more('4-2', 1, true, "begin go(3); if arrow = 'right' then turnRight else turnLeft; go(2); end.", 'left');
  more('4-3', 0, false, "begin if light = 'red' then writeln('I wait'); wait(2); go(4); end.", 'red');
  more('4-3', 0, false, "begin if light = 'red' then begin writeln('I wait'); wait(1); end; go(4); end.", 'red');
  more('4-3', 0, true, "begin while light = 'red' do begin writeln('I wait'); wait(1); end; go(4); end.", 'red');
  more('4-3', 2, false, "begin if light = 'red' then begin writeln('I wait'); wait(3); end; writeln('Thank you!'); go(6); end.", 'green');
  more('4-4', 0, false, "var age: integer; begin readln(age); if (age > 5) or (age < 12) then writeln('You go to school!') else writeln('Nice to meet you!'); end.");
  more('4-4', 2, false, "var n: integer; begin readln(n); if (n > 1) and (n < 6) then writeln('Yes!') else writeln('No!'); end.");
  more('4-4', 2, true, "var n: integer; begin readln(n); if (n >= 1) and (n <= 6) then writeln('Yes!') else writeln('No!'); end.");
  more('5-1', 0, false, "var i: integer; begin for i := 1 to 4 do writeln('Beep!'); writeln('Done'); end.");
  more('5-1', 1, false, "var i: integer; begin for i := 1 to 8 do writeln('I love pins!'); end.");
  more('5-1', 1, false, "begin " + "writeln('I love pins!'); ".repeat(7) + "end.");
  more('5-1', 2, false, "begin go(8); end.");
  more('5-1', 2, false, "var i: integer; begin for i := 1 to 7 do go(1); end.");
  more('5-1', 2, false, "var i: integer; begin for i := 1 to 9 do go(1); end.");
  more('5-2', 1, false, "var i: integer; begin for i := 1 to 10 do writeln(i + 7); end.");
  more('5-2', 1, false, "var i: integer; begin for i := 1 to 11 do writeln(i * 7); end.");
  more('5-2', 1, false, "var i: integer; begin for i := 1 to 10 do writeln('i * 7'); end.");
  more('5-3', 0, false, "var i: integer; begin for i := 1 to 5 do go(1); grab; end.");
  more('5-3', 1, false, "var i: integer; begin for i := 1 to 4 do begin grab; go(2); end; end.");
  more('5-4', 0, false, "begin go(4); writeln('The end!'); end.", 4);
  more('5-4', 1, false, "begin wait(3); go(4); end.", 3);
  more('5-4', 1, true, "begin while light = 'red' do; go(4); end.", 3);
  more('5-4', 1, false, "begin if light = 'red' then wait(1); go(4); end.", 1);
  more('6-1', 0, false, "begin go(2); grab; turnLeft; turnLeft; go(4); end.");
  more('6-1', 1, false, "procedure turnBack; begin turnLeft; end; begin go(3); grab; turnBack; go(6); end.");
  more('6-2', 2, false, "procedure hello(name: string); begin writeln('Hello, name'); end; begin hello('Max'); hello('Ann'); end.");
  more('6-3', 0, false, "procedure fixLamp; begin press; end; begin go(2); fixLamp; go(2); fixLamp; end.");
  more('6-3', 1, false, L('6-3').sample.replace(/end\.$/, 'go(2);\n  fixLamp;\nend.'));
  more('6-4', 0, false, "begin writeln(8); go(6); end.");
  more('6-4', 1, false, "function bigger(a, b: integer): integer; begin if a < b then bigger := a else bigger := b; end; begin writeln(bigger(3, 8)); writeln(bigger(20, 5)); end.");
  more('7-1', 1, false, "var name: string; begin readln(name); writeln('Last letter: ', name[5]); end.");
  more('7-2', 1, false, "var s: string; i: integer; begin s := 'STOP'; for i := length(s) downto 1 do writeln(s[i]); end.");
  more('7-2', 2, false, "var s: string; i: integer; begin readln(s); for i := 1 to length(s) do write(s[i]); end.");
  more('7-3', 0, false, "begin go(4); turnRight; go(2); turnRight; go(4); end.");
  more('7-4', 1, false, "var i, sum: integer; begin for i := 1 to 100 do sum := i; writeln(sum); end.");
  more('7-4', 1, true, "var i, sum: integer; begin sum := 0; for i := 1 to 100 do begin sum := sum + i; writeln(sum); end; end.");
  more('7-4', 2, false, "var line: string; i: integer; begin for i := 1 to 7 do line := line + '*'; writeln(line); end.");
  more('8-2', 0, false, "var f: text; begin assign(f, 'trip.txt'); rewrite(f); writeln('Day 1'); writeln('I saw a gate.'); close(f); end.");
  more('8-2', 0, false, "var f: text; begin assign(f, 'trip.txt'); rewrite(f); write(f, 'Day 1'); write(f, 'I saw a gate.'); close(f); end.");
  more('8-2', 2, false, "var f: text; name: string; begin readln(name); assign(f, 'pilot.txt'); rewrite(f); writeln(f, 'name'); close(f); end.");
  more('8-3', 0, false, "var f: text; line: string; begin assign(f, 'trip.txt'); reset(f); readln(f, line); writeln(line); readln(f, line); writeln(line); close(f); end.");
  more('8-3', 0, false, "var f: text; line: string; begin assign(f, 'trip.txt'); reset(f); while not eof(f) do readln(f, line); writeln(line); close(f); end.");
  more('8-3', 2, false, "begin go(4); turnRight; go(2); turnRight; go(4); end.", '4 2 4');
  more('8-4', 0, false, "var f: text; begin assign(f, 'trip.txt'); rewrite(f); writeln(f, 'Day 2'); close(f); end.");
  more('8-4', 1, false, "var f: text; s: string; begin readln(s); assign(f, 'trip.txt'); rewrite(f); writeln(f, s); close(f); end.");
  more('9-1', 0, false, "begin color('yellow'); pixel(3, 5); end.");
  more('9-1', 0, false, L('9-1').sample.replace("'red'", "'blue'"));
  more('9-2', 0, false, "var x, y: integer; begin color('blue'); for y := 3 to 6 do for x := 1 to 8 do pixel(x, y); end.");
  more('9-3', 0, false, "var k: char; begin repeat k := readKey; if k = 'w' then go(1); until k = 'q'; end.");
  more('9-3', 0, false, "var k: char; begin repeat k := readKey; if k = 'w' then go(1); if k = 'd' then turnRight; until k = 'x'; end.");
  more('9-3', 0, false, "begin go(3); turnRight; go(2); end.");
  more('9-4', 1, false, L('9-4').sample);
  more('10-1', 1, false, "program Fence; begin writeln('############'); end.");
  more('10-3', 1, false, L('10-3').rounds[1].answer.replace('coins - n', 'coins + n'));
  more('10-4', 0, false, "unit Tools; interface procedure turnBack; implementation procedure turnBack; begin turnLeft; end; end.");
  more('10-4', 0, false, "unit Tools; interface procedure back; implementation procedure back; begin turnLeft; turnLeft; end; end.");
  for (const [id, i, src, want, v] of T) { const a = attempt(L(id).rounds[i], src, v); if (!!a.pass !== want) fail(id, i, JSON.stringify(src), a); else if (!want) console.log('   ', id, i, '→', a.err || a.stop || a.tip); }
  const PT = [
    [1, "begin\n go(3);\nend.", false], [1, P(1).answer.replace("writeln('I am Beep!');", "writeln('My name is Robo-7.');"), true], [1, P(1).answer.replace("writeln('I am Beep!');", ''), false],
    [2, P(2).answer.replace("  writeln('Age: ', age);\n", ''), false], [2, P(2).answer.replace("'Pilot: ', name", "name, ' is my pilot'"), true],
    [3, "var a: integer; b: integer;\nbegin\n readln(a); readln(b);\n writeln(a + b);\n go(a); go(1); go(b); go(1);\nend.", true], [3, "var a: integer; b: integer;\nbegin\n readln(a); readln(b);\n writeln(a + b);\n go(5);\nend.", false],
  ];
  PT.push([4, "begin if light = 'red' then begin writeln('I wait'); wait(3); end; go(5); turnLeft; go(2); end.", false, 'red-left']);
  PT.push([4, "begin writeln('I wait'); wait(3); go(5); if arrow = 'left' then turnLeft else turnRight; go(2); end.", false, 'green-left']);
  PT.push([4, "begin go(5); end.", false, 'red-left']);
  PT.push([5, "begin " + "go(1); grab; ".repeat(5) + "turnRight; " + "go(1); grab; ".repeat(5) + "turnLeft; go(2); writeln('10 pins!'); end.", false]);
  PT.push([5, "begin while canGo do begin go(1); grab; end; turnRight; while canGo do begin go(1); grab; end; turnLeft; while canGo do go(1); writeln('10 pins!'); end.", true]);
  PT.push([5, P(5).answer.replace("writeln('10 pins!');", ''), false]);
  PT.push([6, P(6).answer.replace('  turnRight;\n  turnRight;\n  press;\n  turnLeft;', '  turnRight;'), false]);
  PT.push([7, "var s: string; i: integer; begin for i := 1 to 4 do begin s := signal; write(s, ' '); end; writeln; go(6); end.", false]);
  PT.push([7, "var a, b, c, d: string; begin a := signal; b := signal; c := signal; d := signal; writeln(d, ' ', c, ' ', b, ' ', a); go(6); end.", true]);
  PT.push([7, P(7).answer.replace("write(words[i], ' ')", 'writeln(words[i])'), true]);
  PT.push([8, P(8).answer.replace('writeln(f, look)', 'writeln(f, line)'), false]);
  PT.push([8, "var i: integer; begin for i := 1 to 3 do begin go(2); writeln(look); end; go(1); end.", false]);
  PT.push([9, P(9).answer.replace("if canGo then", "if true then"), false, 1]);
  PT.push([9, L('9-4').sample, false, 1]);
  PT.push([10, P(10).answer.replace('< 100', '< 50'), false]);
  PT.push([10, P(10).answer.replace('10 downto 1', '5 downto 1'), false]);
  PT.push([10, "begin go(4); fly; end.", false]);
  for (const [n, src, want, v] of PT) { const a = attempt(P(n), src, v); if (!!a.pass !== want) fail('project', n, JSON.stringify(src), a); else if (!want) console.log('    project', n, '→', a.stop || a.tip || JSON.stringify(a.goals)); }
  console.log(bad ? `Problems: ${bad}` : `All good. ${FPC ? `${programs} sample answers also work in Free Pascal.` : 'Free Pascal is not installed here, so nothing was compared with it.'}`);
  process.exitCode = bad ? 1 : 0;
}
