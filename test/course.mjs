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
  for (const [id, i, src, want] of T) { const a = attempt(L(id).rounds[i], src); if (!!a.pass !== want) fail(id, i, JSON.stringify(src), a); else if (!want) console.log('   ', id, i, '→', a.err || a.stop || a.tip); }
  const PT = [
    [1, "begin\n go(3);\nend.", false], [1, P(1).answer.replace("writeln('I am Beep!');", "writeln('My name is Robo-7.');"), true], [1, P(1).answer.replace("writeln('I am Beep!');", ''), false],
    [2, P(2).answer.replace("  writeln('Age: ', age);\n", ''), false], [2, P(2).answer.replace("'Pilot: ', name", "name, ' is my pilot'"), true],
    [3, "var a: integer; b: integer;\nbegin\n readln(a); readln(b);\n writeln(a + b);\n go(a); go(1); go(b); go(1);\nend.", true], [3, "var a: integer; b: integer;\nbegin\n readln(a); readln(b);\n writeln(a + b);\n go(5);\nend.", false],
  ];
  for (const [n, src, want] of PT) { const a = attempt(P(n), src); if (!!a.pass !== want) fail('project', n, JSON.stringify(src), a); else if (!want) console.log('    project', n, '→', a.stop || a.tip || JSON.stringify(a.goals)); }
  console.log(bad ? `Problems: ${bad}` : `All good. ${FPC ? `${programs} sample answers also work in Free Pascal.` : 'Free Pascal is not installed here, so nothing was compared with it.'}`);
  process.exitCode = bad ? 1 : 0;
}
