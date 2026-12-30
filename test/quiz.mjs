// The questions of the sandbox: every one is made 200 times, the right answer is checked, and one of each also runs in the real Free Pascal
import { createRequire } from 'module'; import { FPC, compare } from './robot.mjs';
const require = createRequire(import.meta.url), Pascal = require('../src/pascal.js'), W = require('../src/world.js'); Object.assign(globalThis, W, { Pascal });
const { CHAPTERS } = require('../src/course.js'), { QUESTIONS, makeQuestion, nextQuestion, isRight } = require('../src/quiz.js'), { simulate } = W;
const lessons = CHAPTERS.flatMap(ch => ch.lessons.map(l => l.id)); let bad = 0; const seen = new Set(), check = (ok, ...a) => { if (!ok && !seen.has(String(a[0]))) { bad++; seen.add(String(a[0])); console.log('✗', ...a); } };
const value = (cond, n) => { const r = simulate(Pascal, `var n: integer;\nbegin\n  n := ${n};\n  if ${cond} then write('yes') else write('no');\nend.`, { map: ['S'], dir: 'E' }, []); return r.error ? r.error.message : r.world.out; };
const show = process.argv.includes('show');

QUESTIONS.forEach(([lesson], i) => {
  const id = `${lesson} #${i}`; check(lessons.includes(lesson), id, 'no such lesson');
  for (let k = 0; k < 200; k++) {
    let q; try { q = makeQuestion(i); } catch (e) { check(false, id, e.message); return; }
    const lines = (q.code || '').split('\n'), text = [q.ask, q.why, ...(q.options || [])].join(' ');
    check(q.ask && q.why && /[.?…]$/.test(q.ask) && /[.?!)\d`]$/.test(q.why), id, 'text', q.ask, q.why); check((q.ask.match(/`/g) || []).length % 2 === 0 && (q.why.match(/`/g) || []).length % 2 === 0, id, 'marks', q.ask, q.why);
    check(!/undefined|NaN|null/.test(text + q.right + (q.code || '')), id, 'a hole', JSON.stringify(q)); check(q.ask.length < 100 && q.why.length < 105, id, 'too long', q.ask, q.why); check(lines.length <= 11 && lines.every(x => x.length <= 36), id, 'the program is too big', lines.length, Math.max(...lines.map(x => x.length)));
    if (q.options) {
      check(q.options.length >= 3 && q.options.length <= 4 && new Set(q.options).size === q.options.length && q.options.filter(o => o === q.right).length === 1, id, 'choices', q.options, q.right); check(q.options.every(o => o.length <= 32), id, 'a long choice', q.options);
      if (q.n) for (const o of q.options) check(value(o, q.n) === (o === q.right ? 'yes' : 'no'), id, 'true or not', q.n, o, value(o, q.n));
      if (q.check) check(q.right === simulate(Pascal, q.code, { map: ['S'], dir: 'E' }, []).world.out.trim(), id, 'what he says', q.code);
      if (q.from !== undefined) { const w = simulate(Pascal, `begin\n${q.code}\nend.`, { map: ['S'], dir: 'ESWN'[q.from] }, []).world; check(w.dir === q.to, id, 'where he looks', q.code); }
      if (q.keep && q.numbers) { let line = 0; try { Pascal.compile(q.code); } catch (e) { line = e.line; } check(`line ${line}` === q.right, id, 'the line with the bug', line, q.right, q.code); }
    } else {
      check(/^[\w ,:+-]{1,20}$/.test(q.right), id, 'hard to type', q.right); check(isRight(q, q.right).ok === true && isRight(q, ` ${q.right.toUpperCase()}. `).ok === true && !isRight(q, q.right + '1').ok && isRight(q, '  ').tip, id, 'the answer', q.right);
      check(/\d/.test(q.right) ? !isRight(q, 'abc').ok : isRight(q, 'привет').tip, id, 'another answer');
    }
    if (k === 0) { if (show) console.log(`\n[${id}] ${q.ask}\n${(q.code || '').replace(/^/gm, '    ')}\n  ${q.options ? q.options.map(o => o === q.right ? `>${o}<` : o).join(' | ') : '= ' + q.right}\n  ${q.why}`); const src = q.run || (/^\s*(var|begin|procedure|function|const|type)/.test(q.code || '') && /end\.$/.test(q.code) ? q.code : ''); if (src && !/bug|missing/.test(q.ask)) { const t = compare(src, { map: ['.'.repeat(50) + 'S' + '.'.repeat(50)].concat(Array(60).fill('.'.repeat(101))), dir: 'E', files: { ...q.files } }, q.say || []); check(!t, id, ...(t || [])); } }
  }
});
for (const l of lessons) check(QUESTIONS.some(q => q[0] === l), l, 'has no question');
// choosing: only passed lessons, no quick repeats, the last lessons more often
{ const passed = lessons.slice(0, 12), asked = [], from = {}; for (let k = 0; k < 4000; k++) { const q = nextQuestion(passed, asked.slice(-12)); check(passed.includes(q.lesson), 'choice', 'a question about a lesson he has not passed', q.lesson); check(!asked.slice(-12).includes(q.i), 'repeat', 'the same question again', q.i); asked.push(q.i); from[q.lesson] = (from[q.lesson] || 0) + 1; }
  check(passed.every(l => from[l]), 'all', 'some lessons are never asked', from); const per = l => from[l] / QUESTIONS.filter(q => q[0] === l).length; check(per(passed[11]) > per(passed[0]) * 1.3, 'new', 'new lessons do not come more often', from); }
check(nextQuestion([]) === null && nextQuestion(['1-1'], QUESTIONS.map((_, i) => i)).lesson === '1-1', 'edge', 'nothing passed, or everything asked');
console.log(bad ? `${bad} problems` : `Questions: all good. ${QUESTIONS.length} kinds for ${lessons.length} lessons${FPC ? ', also checked in Free Pascal' : ''}.`); process.exit(bad ? 1 : 0);
