// The same program in our Pascal and in the real Free Pascal, with the robot. There he is a unit: he writes down what he does, and what he sees comes from a file
import { createRequire } from 'module'; import { spawnSync, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os';
const require = createRequire(import.meta.url), Pascal = require('../src/pascal.js'), { simulate } = require('../src/world.js');
export const FPC = !spawnSync('fpc', ['-iV']).error; // is Free Pascal installed here?
const TMP = FPC ? fs.mkdtempSync(os.tmpdir() + '/fpc-') : '';
if (FPC) fs.writeFileSync(TMP + '/robot.pas', `unit robot;
interface
procedure go(n: longint); procedure turnLeft; procedure turnRight; procedure grab; procedure press; procedure fly; procedure clrScr;
procedure wait(n: longint); procedure delay(n: longint); procedure pixel(x, y: longint); procedure color(c: string);
function light: string; function arrow: string; function signal: string; function look: string; function canGo: boolean; function readKey: char; function keyPressed: boolean;
implementation
var acts, eyes: text;
function sees: string; var s: string; begin readln(eyes, s); sees := s; end;
procedure go(n: longint); begin writeln(acts, 'go ', n); end;
procedure turnLeft; begin writeln(acts, 'turnleft'); end;
procedure turnRight; begin writeln(acts, 'turnright'); end;
procedure grab; begin writeln(acts, 'grab'); end;
procedure press; begin writeln(acts, 'press'); end;
procedure fly; begin writeln(acts, 'fly'); end;
procedure clrScr; begin writeln(acts, 'clrscr'); end;
procedure wait(n: longint); begin writeln(acts, 'wait ', n * 1000); end;
procedure delay(n: longint); begin writeln(acts, 'wait ', n); end;
procedure pixel(x, y: longint); begin writeln(acts, 'pixel ', x, ' ', y); end;
procedure color(c: string); begin writeln(acts, 'color ', c); end;
function light: string; begin light := sees; end;
function arrow: string; begin arrow := sees; end;
function signal: string; begin signal := sees; end;
function look: string; begin look := sees; end;
function canGo: boolean; begin canGo := sees = 'true'; end;
function keyPressed: boolean; begin keyPressed := sees = 'true'; end;
function readKey: char; begin readKey := sees[1]; end;
initialization
  assign(acts, 'acts.txt'); rewrite(acts); assign(eyes, 'eyes.txt'); reset(eyes);
finalization
  close(acts); close(eyes);
end.`);
const forReal = src => { // the robot instead of the toolbox Crt
  src = src.replace(/\buses\s+crt\s*;/i, '').replace(/(\buses\b[^;]*?)\bcrt\s*,\s*/i, '$1');
  return /^\s*unit/i.test(src) ? src.replace(/interface/i, 'interface\nuses robot;') : /\buses\b/i.test(src) ? src.replace(/uses/i, 'uses robot,') : /^\s*program/i.test(src) ? src.replace(';', ';\nuses robot;') : 'uses robot;\n' + src;
};
// Returns what went wrong, or null. The files of the level may be changed by the program
export function compare(prog, level, inputs, watch) {
  if (!FPC) return null;
  const acts = [], eyes = [], typed = [], dir = fs.mkdtempSync(TMP + '/run-');
  const sim = simulate(Pascal, prog, level, inputs, undefined, (e, a) => { if (e.sense || e.need === 'key') eyes.push(String(a)); else if (e.need) typed.push(a); else if (e.act) acts.push([e.act, ...['n', 'x', 'y', 'c'].filter(k => k in e).map(k => e.act === 'wait' ? Math.round(e[k] * 1000) : e[k])].join(' ').trim()); watch?.(e, a); });
  for (const [n, t] of Object.entries(level.units || {})) fs.writeFileSync(`${dir}/${n}.pas`, forReal(t));
  fs.writeFileSync(dir + '/a.pas', forReal(prog)); fs.writeFileSync(dir + '/eyes.txt', eyes.map(x => x + '\n').join(''));
  for (const [n, t] of Object.entries(level.files || {})) fs.writeFileSync(`${dir}/${n}`, t);
  const c = spawnSync('fpc', ['-Mobjfpc', '-Sh', '-Fu' + TMP, '-Fu' + dir, '-FU' + dir, '-o' + dir + '/a', dir + '/a.pas'], { encoding: 'utf8' });
  if (c.status) return ['Free Pascal:', c.stdout.slice(-400)];
  if (/random/i.test(prog)) return null;
  const theirs = execFileSync(dir + '/a', { input: typed.map(x => x + '\n').join(''), encoding: 'utf8', cwd: dir }), did = fs.readFileSync(dir + '/acts.txt', 'utf8').trim();
  if (sim.world.out !== theirs) return ['talks differently in Free Pascal', JSON.stringify(theirs), JSON.stringify(sim.world.out)];
  if (did !== acts.join('\n')) return ['drives differently in Free Pascal', JSON.stringify(did), JSON.stringify(acts.join('\n'))];
  for (const [n, t] of Object.entries(sim.world.files)) if (fs.readFileSync(`${dir}/${n}`, 'utf8') !== t) return ['writes another file in Free Pascal', n];
  return null;
}
