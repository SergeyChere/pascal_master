// The same programs in our Pascal and in the real Free Pascal must print the same
import { createRequire } from 'module'; import { execFileSync, spawnSync } from 'child_process'; import fs from 'fs'; import os from 'os';
const Pascal = createRequire(import.meta.url)('../src/pascal.js');
const P = [
[`begin
  writeln('Hello, robot!');
end.`],
[`var a, b: integer; s: string; c: char;
begin
  a := 17; b := 5;
  writeln(a div b, ' ', a mod b, ' ', -a div b, ' ', -a mod b);
  writeln(a + b * 2 - (a - b), ' ', a * b);
  s := 'robot'; writeln('Name: ', s + '!');
  c := 'x'; writeln(c, ord(c), chr(65));
  writeln(a / 4:0:2, ' ', 3.14159:8:3, '|', a:6, '|', 'ab':5, '|');
  writeln(a > b, ' ', (a < b) or (b = 5));
end.`],
[`var name: string; age: integer;
begin
  write('Name? '); readln(name);
  readln(age);
  writeln('Hi, ', name, '! In 10 years: ', age + 10);
end.`, 'Max\n9\n'],
[`var i, j, s: integer;
begin
  s := 0;
  for i := 1 to 10 do s := s + i;
  writeln(s);
  for i := 5 downto 1 do write(i, ' ');
  writeln;
  for i := 1 to 3 do
  begin
    for j := 1 to i do write('*');
    writeln;
  end;
  i := 0;
  while i < 5 do begin inc(i); if i = 2 then continue; if i = 4 then break; writeln('i=', i); end;
  repeat dec(i); write(i); until i <= 0;
  writeln;
end.`],
[`var x: integer;
begin
  for x := 1 to 6 do
    case x of
      1: writeln('one');
      2, 3: writeln('two or three');
      4..5: begin write('four'); writeln(' or five'); end;
    else writeln('something else');
    end;
  if x > 3 then writeln('yes') else writeln('no');
end.`],
[`function fact(n: integer): integer;
begin
  if n <= 1 then fact := 1 else fact := n * fact(n - 1);
end;
procedure swap(var a, b: integer);
var t: integer;
begin t := a; a := b; b := t; end;
procedure hello(name: string; times: integer);
var i: integer;
begin for i := 1 to times do write(name, ' '); writeln; end;
var p, q: integer;
begin
  p := 3; q := 7; swap(p, q); writeln(p, q);
  writeln(fact(10));
  hello('beep', 3);
end.`],
[`const n = 5;
var a: array[1..n] of integer; m: array[1..2, 1..3] of integer; i, j, t: integer; s: string;
begin
  for i := 1 to n do a[i] := (i * 7) mod 5;
  for i := 1 to n - 1 do for j := i + 1 to n do if a[j] < a[i] then begin t := a[i]; a[i] := a[j]; a[j] := t; end;
  for i := 1 to n do write(a[i], ' '); writeln;
  for i := 1 to 2 do for j := 1 to 3 do m[i, j] := i * 10 + j;
  writeln(m[2][3], ' ', m[1, 2]);
  s := 'robot'; writeln(length(s), copy(s, 2, 3), pos('b', s), s[1], upcase(s[1]));
  s[1] := 'R'; insert('XX', s, 3); delete(s, 1, 1); writeln(s);
  for i := length(s) downto 1 do write(s[i]); writeln;
  writeln(sqr(7), ' ', abs(-4), ' ', round(2.5), round(3.5), round(-2.5), trunc(-2.7), ' ', odd(3));
end.`],
[`program t; { a comment } (* one
more *) // and one more
var a: integer; r: real;
begin
  a := 7; r := a / 2;
  writeln('It''s ', r:0:1);
  if not (a = 5) and (a > 1) then writeln('ok');
  if a = 7 then
    if a = 8 then writeln('no')
    else writeln('the inner else');
  writeln(2 + 3 * 4 - 10 div 3, ' ', (2 + 3) * 4, ' ', -3 + 5, ' ', 7 - -2);
end.`],
[`var a, b: integer; s: string;
begin
  read(a); read(b); readln(s);
  writeln(a + b, '[', s, ']');
  readln(a, b); writeln(a * b);
end.`, '3 4 tail\n5\n6\n'],
];
if (spawnSync('fpc', ['-iV']).error) { console.log('Free Pascal is not installed here, nothing to compare with.'); process.exit(0); }
let bad = 0;
P.forEach(([src, inp = ''], i) => {
  const T = fs.mkdtempSync(os.tmpdir() + '/fpc-');
  fs.writeFileSync(T + '/p.pas', src);
  const c = spawnSync('fpc', ['-Mobjfpc', '-Sh', '-o' + T + '/p', T + '/p.pas'], { encoding: 'utf8' });
  if (c.status) { console.log(i, 'Free Pascal did not compile it', c.stdout.slice(-400)); bad++; return; }
  const real = execFileSync(T + '/p', { input: inp, encoding: 'utf8' });
  const mine = Pascal.test(src, { inputs: inp.split('\n').slice(0, -1) });
  const norm = s => s.replace(/TRUE/g, 'True').replace(/FALSE/g, 'False');
  const ok = !mine.error && norm(real) === mine.out;
  if (!ok) { bad++; console.log('✗', i, mine.error && `${mine.error.line}: ${mine.error.message}`, '\n--fpc--\n' + real, '\n--mine--\n' + mine.out); }
});
console.log(bad ? `Different: ${bad}` : `Same output as Free Pascal for all ${P.length} programs`);
process.exitCode = bad ? 1 : 0;
