import { createRequire } from 'module'; import { spawnSync, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os';
const require = createRequire(import.meta.url);
const Pascal = require('../src/pascal.js'), { World, simulate } = require('../src/world.js'), { CHAPTERS, CARDS, levelOf, checkContext, judge } = require('../src/course.js');
let bad = 0; const fail = (...a) => { bad++; console.log('✗', ...a); };
export function attempt(r, src, v = r.vary ? r.vary[0] : undefined, inputs = r.answers ? r.answers(v) : []) {
  const sim = simulate(Pascal, src, levelOf(r, v), inputs);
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
  fs.writeFileSync(TMP + '/robot.pas', "unit robot;\ninterface\nprocedure go(n: longint);\nprocedure turnLeft;\nprocedure turnRight;\nimplementation\nprocedure go(n: longint); begin writeln('#go', n); end;\nprocedure turnLeft; begin writeln('#left'); end;\nprocedure turnRight; begin writeln('#right'); end;\nend.\n");
  let programs = 0;
  const real = (id, src, inputs) => { // the sample answer must also compile and behave the same in Free Pascal
    if (!FPC) return;
    fs.writeFileSync(TMP + '/a.pas', 'uses robot;\n' + src);
    const c = spawnSync('fpc', ['-Fu' + TMP, '-o' + TMP + '/a', TMP + '/a.pas'], { encoding: 'utf8' });
    if (c.status) return fail(id, 'Free Pascal:', c.stdout.slice(-300));
    programs++;
    if (/random/.test(src)) return;
    const o = execFileSync(TMP + '/a', { ...(inputs?.length ? { input: inputs.join('\n') + '\n' } : {}), encoding: 'utf8' });
    const t = Pascal.test(src, { inputs }), mine = t.out, theirs = o.split('\n').filter(l => !/^#/.test(l)).join('\n');
    if (mine !== theirs) fail(id, 'differs from Free Pascal', JSON.stringify(theirs), JSON.stringify(mine));
  };
  for (const ch of CHAPTERS) {
    for (const l of ch.lessons || []) l.rounds.forEach((r, i) => {
      const id = `${l.id} ${r.kind}`, sample = r.sample || l.sample;
      for (const v of r.vary || [undefined]) { const a = attempt(r, r.answer, v); if (!a.pass) fail(id, v, 'answer does not pass', a); }
      if (i > 0) { const s = attempt(r, sample); if (s.pass) fail(id, 'the old sample already passes'); else console.log(id.padEnd(12), 'sample →', s.err || s.stop || s.tip); }
      const empty = attempt(r, 'begin\nend.'); if (empty.pass) fail(id, 'an empty program passes');
      real(id, r.answer, (r.answers ? r.answers(r.vary ? r.vary[0] : undefined) : []).map(String));
    });
    const p = ch.project; if (!p) continue;
    for (const v of p.vary || [undefined]) { const a = attempt(p, p.answer, v); if (!a.pass) fail(p.id, v, 'answer does not pass', a); }
    console.log(p.id.padEnd(12), 'empty →', JSON.stringify(attempt(p, 'begin\nend.')));
    real(p.id, p.answer, (p.answers ? p.answers(p.vary ? p.vary[0] : undefined) : []).map(String));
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
