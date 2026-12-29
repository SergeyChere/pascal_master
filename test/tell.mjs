import fs from 'fs'; import { createRequire } from 'module';
const Pascal = createRequire(import.meta.url)('../src/pascal.js');
const src = fs.readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const f = new Function('Pascal', `${src.match(/const esc = .*/)[0]}\n${src.slice(src.indexOf('  const known = '), src.indexOf('  const TICK = '))}\nreturn tell`)(Pascal);
const errs = fs.readFileSync(new URL('./errors.mjs', import.meta.url), 'utf8');
const E = new Function(errs.slice(errs.indexOf('const E = '), errs.indexOf('for (const [n, s]')) + '\nreturn E')();
const seen = new Set(); for (const s of Object.values(E)) { const r = Pascal.test(s); if (r.error) seen.add(r.error.message); }
for (const m of [...seen, "Now let him say his name: writeln('I am ...');", 'Use the sign * for times: 24 * 60', 'It works! Now do it with the box steps, as the task says.', 'The robot must drive as far as the dice says: go(dice);', 'Listen with readln first. Then use the box in the math, for example: steps * 2', 'The number in random( ) says how many different numbers there are. Then add 1.', "To show the pass, write: writeln('Pilot: ', name); and the same for the age.", 'Count one part of the road. Put this number into the box steps. Then write go(steps); for every part.', 'The whole way is a + 1 + b + 1 steps.', 'First begin, then writeln with brackets and quotes, then end with a dot.', 'div is for sharing, mod is for what is left. The big number stands first.']) console.log(f(m).replace(/&#39;/g, "'").replace(/<code>/g, '[').replace(/<\/code>/g, ']'));
