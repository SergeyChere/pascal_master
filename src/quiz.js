// ===== Questions: in the sandbox the robot asks now and then about lessons the child has passed =====
// Every question has new numbers and words. The answer of a program is not written here: our own Pascal runs it and finds out.
const PETS = ['cat', 'dog', 'fish', 'bird', 'frog', 'horse'], PEOPLE = ['Max', 'Anna', 'Leo', 'Mia', 'Tom'], NOISES = ['Beep', 'Hi', 'Wow', 'Bye'];
const BACKWARDS = ['STAR', 'STEP', 'LIVE', 'TIP', 'NET', 'POT', 'BAT', 'GUM', 'PAN', 'NOW', 'BUS']; // both ways a word
const LOOKS = ['right →', 'down ↓', 'left ←', 'up ↑'];
const lucky = random => {
  const n = (a, b) => a + Math.floor(random() * (b - a + 1)), one = list => list[n(0, list.length - 1)];
  return { n, one, mix(list) { const all = [...list]; for (let i = all.length - 1; i > 0; i--) { const k = n(0, i); [all[i], all[k]] = [all[k], all[i]]; } return all; } };
};
// A short program: begin, the lines, end. And one with boxes above
const main = (...l) => ['begin', ...l.join('\n').split('\n').map(x => '  ' + x), 'end.'].join('\n'), boxed = (boxes, ...l) => `var ${boxes};\n${main(...l)}`;

// What we want to know about a program
const WANTED = {
  say: 'What does the robot say?', last: 'Which number does he say last?', lines: 'How many lines does he say?', steps: 'How many steps does he drive?',
  pins: 'A pin lies on every square. How many pins does he grab?', lamps: 'How many times does he push a button?', dots: 'How many dots light up?', page: 'How many lines are in the file at the end?',
};
// Four questions about the number n: one is true, three are not
function trueOnes(d, n, all) { const good = d.one(all.filter(x => x[1])), bad = d.mix(all.filter(x => !x[1])).slice(0, 3); return { ask: `The number ${n} is in the box \`n\`. What is true?`, right: good[0], wrong: bad.map(x => x[0]) }; }
// Healthy lines, and how each of them can get ill: [the line, what is missing]
const ILL = { "writeln('Hi!');": [["writln('Hi!');", 'a letter'], ["writeln('Hi!);", 'a quote'], ["writeln('Hi!';", 'a bracket']], "writeln('Bye!');": [["writeln(Bye!');", 'a quote'], ["writeln'Bye!');", 'a bracket'], ["riteln('Bye!');", 'a letter']], 'go(3);': [['go(3;', 'a bracket'], ['go3);', 'a bracket']], 'turnLeft;': [['turnLef;', 'a letter'], ['tunLeft;', 'a letter']] };

// [lesson, question]. what: something from WANTED; ask: other words. wrong: then the child chooses, without it he types.
// run: the whole program, if only a part of it is shown. say: what he answers or presses. files: what is in the file before
const QUESTIONS = [
  // ----- 1. First Commands -----
  ['1-1', d => ({ what: 'say', code: main(`writeln('${d.one(['Hi', 'Beep', 'Wow', 'Good day', 'I am here'])}');`), why: 'He says what stands between the quotes.' })],
  ['1-1', d => ({ what: 'lines', code: main(...d.mix(NOISES).slice(0, d.n(2, 4)).map(w => `writeln('${w}');`)), why: 'Every `writeln` makes one line.' })],
  ['1-1', () => ({ ask: 'Which line makes the robot talk?', right: "writeln('Hello');", wrong: ["go('Hello');", "begin('Hello');", 'Hello;'], why: '`writeln` makes him talk.' })],
  ['1-1', () => ({ ask: 'What stands at the very end of a program?', right: 'end.', wrong: ['end;', 'begin', 'end'], why: 'The last `end.` has a dot.' })],
  ['1-2', d => { const a = d.n(2, 9), b = d.n(2, 9); return { what: 'steps', code: main(`go(${a});`, `go(${b});`), why: `${a} + ${b} = ${a + b}` }; }],
  ['1-2', d => { const a = d.n(2, 6), b = d.n(2, 6); return { ask: `He must drive ${a + b} steps. Which number is missing in the second line?`, code: `go(${a});\ngo( ? );`, right: b, why: `${a} + ${b} = ${a + b}` }; }],
  ['1-2', () => ({ ask: 'What is missing in line 2?', code: 'begin\n  go(3)\n  go(2);\nend.', right: ';', wrong: ['.', "'", ':'], why: 'After a command stands a semicolon.' })],
  ['1-3', d => { const from = d.n(0, 3), way = Array.from({ length: d.n(1, 3) }, () => d.one(['turnLeft;', 'turnRight;'])), to = way.reduce((x, w) => (x + (w === 'turnLeft;' ? 3 : 1)) % 4, from); return { ask: `He looks ${LOOKS[from]}. Where does he look at the end?`, code: way.join('\n'), right: LOOKS[to], wrong: LOOKS.filter(x => x !== LOOKS[to]), why: 'Turn your hand like the robot, step by step.', from, to }; }],
  ['1-3', d => ({ ask: `He does \`${d.one(['turnLeft;', 'turnRight;'])}\` again and again. After how many turns does he look back?`, right: 2, why: 'One turn is a corner. Two turns, and he looks back.' })],
  ['1-3', d => { const [a, b] = d.mix(['turnLeft;', 'turnRight;']); return { ask: `\`${a}\` three times is the same as…`, right: `${b.slice(0, -1)} one time`, wrong: [`${a.slice(0, -1)} one time`, 'no turn at all'], why: 'Three corners to one side are one corner to the other side.' }; }],
  ['1-4', d => { const lines = d.mix(Object.keys(ILL)), i = d.n(0, 3), [bad, what] = d.one(ILL[lines[i]]); return { ask: 'Which line has the bug?', code: main(...lines.map((x, k) => k === i ? bad : x)), numbers: true, right: `line ${i + 2}`, wrong: [2, 3, 4, 5].filter(k => k !== i + 2).map(k => `line ${k}`), keep: true, why: `Line ${i + 2}: ${what} is missing.` }; }],
  ['1-4', d => { const [bad, what] = d.one([...Object.values(ILL).flat(), ["writeln('Hi!')", 'a semicolon'], ['turnRight', 'a semicolon'], ['go(2)', 'a semicolon']]); return { ask: 'What is missing here?', code: bad, right: what, wrong: ['a letter', 'a quote', 'a bracket', 'a semicolon'].filter(x => x !== what), keep: true, why: `It is ${what}. Look at every sign.` }; }],
  // ----- 2. Boxes -----
  ['2-1', d => ({ what: 'say', code: boxed('pet: string', `pet := '${d.one(PETS)}';`, "writeln('My ', pet);"), why: 'He looks into the box `pet`.' })],
  ['2-1', d => { const [a, b] = d.mix(PETS); return { what: 'say', code: boxed('pet: string', `pet := '${a}';`, `pet := '${b}';`, 'writeln(pet);'), why: 'The new word throws the old one out of the box.' }; }],
  ['2-1', () => ({ ask: 'Which line puts a word into the box `pet`?', right: "pet := 'cat';", wrong: ["pet = 'cat';", "'cat' := pet;", 'pet: string;'], why: '`:=` puts something into a box.' })],
  ['2-1', () => ({ ask: 'Which line makes a box for words?', right: 'name: string;', wrong: ['name: integer;', "name := 'Max';", 'string: name;'], why: 'A box for words is a `string`.' })],
  ['2-2', d => { const a = d.n(2, 9); return { what: 'steps', code: boxed('steps: integer', `steps := ${a};`, 'go(steps);', 'go(steps);'), why: `The box is ${a}, and he drives two times.` }; }],
  ['2-2', d => { const a = d.n(2, 9); return { what: 'say', code: boxed('n: integer', `n := ${a};`, `n := ${a + d.n(1, 9)};`, 'writeln(n);'), why: 'The box keeps only the last number.' }; }],
  ['2-2', () => ({ ask: 'The box `n` is for numbers. Which line is right?', right: 'n := 5;', wrong: ["n := '5';", 'n = 5;', '5 := n;'], why: 'Numbers have no quotes, and the box stands on the left.' })],
  ['2-3', d => { const p = d.one(PEOPLE); return { ask: `You type ${p}. What does the robot say?`, what: 'say', code: boxed('name: string', 'readln(name);', "writeln('Hi, ', name);"), say: [p], why: 'Your answer goes into the box `name`.' }; }],
  ['2-3', () => ({ ask: 'Which line waits for your answer?', right: 'readln(name);', wrong: ['writeln(name);', "name := 'Max';", 'go(name);'], why: '`readln` listens. `writeln` talks.' })],
  // ----- 3. Math -----
  ['3-1', d => { const a = d.n(3, 9), b = d.n(2, 9); return { what: 'say', code: main(`writeln(${a} * ${b});`), why: `${a} times ${b} is ${a * b}.` }; }],
  ['3-1', d => { const a = d.n(5, 20), b = d.n(2, 9), c = d.n(1, 6); return { what: 'say', code: main(`writeln(${a} + ${b} - ${c});`), why: `${a} + ${b} = ${a + b}. Then minus ${c}.` }; }],
  ['3-1', d => { const a = d.n(2, 9), b = d.n(2, 9); return { ask: WANTED.say, code: main(`writeln('${a} + ${b}');`), right: `${a} + ${b}`, wrong: [`${a + b}`, `${a}${b}`, 'nothing'], why: 'In quotes it is only text. He does not count it.', check: 'say' }; }],
  ['3-2', d => { const b = d.n(3, 6), a = b * d.n(2, 6) + d.n(1, b - 1); return { what: 'say', code: main(`writeln(${a} div ${b});`), why: `${a} candies for ${b} friends: everybody gets ${Math.floor(a / b)}.` }; }],
  ['3-2', d => { const b = d.n(3, 6), a = b * d.n(2, 6) + d.n(1, b - 1); return { what: 'say', code: main(`writeln(${a} mod ${b});`), why: `${b} times ${Math.floor(a / b)} is ${a - a % b}. So ${a % b} ${a % b === 1 ? 'is' : 'are'} left.` }; }],
  ['3-2', d => { const b = d.n(3, 6), a = b * d.n(2, 6) + d.n(1, b - 1), left = d.one([true, false]); return { ask: left ? `${a} candies for ${b} friends. How many are left?` : `${a} candies for ${b} friends. How many does everybody get?`, right: `${a} ${left ? 'mod' : 'div'} ${b}`, wrong: [`${a} ${left ? 'div' : 'mod'} ${b}`, `${a} - ${b}`, `${a} * ${b}`], why: '`div` is what everybody gets. `mod` is what is left.' }; }],
  ['3-3', d => { const a = d.n(7, 12), b = d.n(2, 9); return { what: 'say', code: boxed('age: integer', `age := ${a};`, `writeln(age + ${b});`), why: `${a} + ${b} = ${a + b}` }; }],
  ['3-3', d => { const a = d.n(2, 6); return { what: 'say', code: boxed('a, b: integer', `a := ${a};`, 'b := a * 2;', 'writeln(a + b);'), why: `\`b\` is ${a * 2}, and ${a} + ${a * 2} = ${a * 3}.` }; }],
  ['3-4', d => { const n = d.n(5, 10); return { ask: `Which number can \`random(${n})\` never give?`, right: `${n}`, wrong: ['0', `${n - 1}`, `${d.n(1, n - 2)}`], why: `It gives a number from 0 to ${n - 1}.` }; }],
  ['3-4', () => ({ ask: 'Which line throws a dice, from 1 to 6?', right: 'random(6) + 1', wrong: ['random(6)', 'random(1) + 6', 'random(5) + 1'], why: '`random(6)` gives 0 to 5, and we add 1.' })],
  // ----- 4. Choices -----
  ['4-1', d => { const n = d.n(4, 9); return { ...trueOnes(d, n, [[`n > ${n - 2}`, 1], [`n < ${n + 3}`, 1], [`n > ${n}`, 0], [`n < ${n}`, 0], [`n > ${n + 1}`, 0], [`n < ${n - 1}`, 0], [`n = ${n + 1}`, 0]]), n, why: '`>` means bigger, `<` means smaller.' }; }],
  ['4-1', d => { const a = d.one([5, 6, 7, 8, 9, 10]); return { what: 'lines', code: boxed('age: integer', `age := ${a};`, 'if age > 7 then', "  writeln('Hi!');", "writeln('Bye!');"), why: a > 7 ? `${a} is bigger than 7. So he says both lines.` : `${a} is not bigger than 7. So he skips the first line.` }; }],
  ['4-2', d => { const a = d.n(1, 10); return { what: 'say', code: boxed('n: integer', `n := ${a};`, 'if n > 5 then', "  writeln('big')", 'else', "  writeln('small');"), why: a > 5 ? `${a} is bigger than 5.` : `${a} is not bigger than 5.` }; }],
  ['4-2', d => { const red = d.one([true, false]); return { ask: `The light is ${red ? 'red' : 'green'}. What does he do?`, code: "if light = 'green' then\n  go(4)\nelse\n  turnLeft;", right: red ? 'He turns left' : 'He drives 4 steps', wrong: [red ? 'He drives 4 steps' : 'He turns left', 'Both', 'Nothing'], why: '`else` means: in the other case.' }; }],
  ['4-2', () => ({ ask: 'This program has a bug. What is wrong?', code: 'if canGo then\n  go(1);\nelse\n  turnLeft;', right: 'The ; before else', wrong: ['The ; after turnLeft', 'The word then', 'Nothing is wrong'], why: 'There is no semicolon before `else`.' })],
  ['4-3', d => { const a = d.n(3, 8), b = d.n(2, 4), c = d.n(2, 4); return { what: 'steps', code: boxed('n: integer', `n := ${a};`, 'if n > 5 then', 'begin', `  go(${b});`, `  go(${c});`, 'end;', 'go(1);'), why: a > 5 ? `${a} is bigger than 5. He does the packet, and then \`go(1);\`` : `${a} is not bigger than 5. He skips the whole packet.` }; }],
  ['4-3', () => ({ ask: 'After `then` you need two commands. How do you make a packet?', right: 'begin … end;', wrong: ['( … )', 'then … then', 'begin … end.'], why: 'A packet begins with `begin` and ends with `end;`' })],
  ['4-4', d => { const n = d.n(4, 7); return { ...trueOnes(d, n, [[`(n > 2) and (n < 9)`, 1], [`(n = 1) or (n = ${n})`, 1], [`(n > 3) or (n > 9)`, 1], [`(n > 2) and (n < ${n})`, 0], [`(n = ${n}) and (n > 8)`, 0], ['(n < 3) or (n > 8)', 0], [`(n = 1) or (n = ${n + 1})`, 0]]), n, why: '`and`: both must be true. `or`: one is enough.' }; }],
  // ----- 5. Loops -----
  ['5-1', d => { const k = d.n(3, 9); return { what: 'lines', code: boxed('i: integer', `for i := 1 to ${k} do`, "  writeln('Beep!');"), why: `The loop counts from 1 to ${k}.` }; }],
  ['5-1', d => { const k = d.n(2, 6), s = d.n(2, 4); return { what: 'steps', code: boxed('i: integer', `for i := 1 to ${k} do`, `  go(${s});`), why: `${k} times ${s} steps is ${k * s}.` }; }],
  ['5-2', d => { const a = d.n(1, 3), b = d.n(5, 9), up = d.one([true, false]); return { what: 'last', code: boxed('i: integer', up ? `for i := ${a} to ${b} do` : `for i := ${b} downto ${a} do`, '  writeln(i);'), why: up ? `\`to\` counts up to ${b}.` : `\`downto\` counts back to ${a}.` }; }],
  ['5-2', () => ({ ask: 'Which loop counts 3, 2, 1?', right: 'for i := 3 downto 1 do', wrong: ['for i := 3 to 1 do', 'for i := 1 to 3 do', 'for i := 1 downto 3 do'], why: '`downto` counts back.' })],
  ['5-3', d => { const k = d.n(3, 8); return { what: 'pins', code: boxed('i: integer', `for i := 1 to ${k} do`, 'begin', '  go(1);', '  grab;', 'end;', 'go(2);'), why: `He grabs in every round, and there are ${k} rounds.` }; }],
  ['5-3', d => { const k = d.n(2, 5), s = d.n(2, 5); return { what: 'steps', code: boxed('i: integer', `for i := 1 to ${k} do`, '  go(1);', `go(${s});`), why: `Without \`begin\` only one command is in the loop. ${k} + ${s} = ${k + s}` }; }],
  ['5-4', () => ({ ask: 'When does this loop stop?', code: 'while canGo do\n  go(1);', right: 'When the road ends', wrong: ['After one step', 'After ten steps', 'Never'], why: '`canGo` asks again and again: is there a road?' })],
  ['5-4', d => { const a = d.n(8, 14), s = d.n(2, 4); return { what: 'say', code: boxed('n: integer', `n := ${a};`, 'while n > 3 do', `  n := n - ${s};`, 'writeln(n);'), why: `He takes ${s} away, as long as the number is bigger than 3.` }; }],
  // ----- 6. Own Commands -----
  ['6-1', d => { const a = d.n(1, 4), b = d.n(1, 4), k = d.n(2, 3); return { what: 'steps', code: `procedure hop;\nbegin\n  go(${a});\n  go(${b});\nend;\n${main(...Array(k).fill('hop;'))}`, why: `One \`hop\` is ${a + b} steps, and he does it ${k} times.` }; }],
  ['6-1', () => ({ ask: 'Where do you write your own command?', right: 'Above the main begin', wrong: ['After end.', 'Inside writeln', 'In another program'], why: 'First the robot learns the word, then he uses it.' })],
  ['6-2', d => { const a = d.n(2, 6), b = d.n(2, 6); return { what: 'steps', code: `procedure side(n: integer);\nbegin\n  go(n);\n  turnRight;\nend;\n${main(`side(${a});`, `side(${b});`)}`, why: `The number in the brackets goes into the box \`n\`. ${a} + ${b} = ${a + b}` }; }],
  ['6-2', () => ({ ask: 'Your command is `side`. Which line uses it?', right: 'side(4);', wrong: ['procedure side(4);', 'go(side);', 'n := side;'], why: 'You just say its name, with a number in the brackets.' })],
  ['6-3', d => { const k = d.n(3, 8); return { what: 'lamps', code: `procedure fixLamp;\nbegin\n  turnLeft;\n  press;\n  turnRight;\nend;\n${boxed('i: integer', `for i := 1 to ${k} do`, '  fixLamp;')}`, why: `There is one \`press\` in \`fixLamp\`, and he does it ${k} times.` }; }],
  ['6-3', d => { const left = d.one([true, false]); return { ask: `The lamp stands on his ${left ? 'left' : 'right'}. What does he do first?`, right: left ? 'turnLeft;' : 'turnRight;', wrong: ['press;', left ? 'turnRight;' : 'turnLeft;', 'go(1);'], why: 'The button must be right in front of him.' }; }],
  ['6-4', d => { const a = d.n(3, 12); return { what: 'say', code: `function twice(n: integer): integer;\nbegin\n  twice := n * 2;\nend;\n${main(`writeln(twice(${a}));`)}`, why: `${a} * 2 = ${a * 2}` }; }],
  ['6-4', d => { const a = d.n(2, 6), b = d.n(3, 5); return { what: 'say', code: `function more(n: integer): integer;\nbegin\n  more := n + ${b};\nend;\n${main(`writeln(more(${a}) + 1);`)}`, why: `\`more(${a})\` gives ${a + b}. Then plus 1.` }; }],
  // ----- 7. Lists and Words -----
  ['7-1', d => { const s = d.one(['ROBOT', 'PASCAL', 'LAMP', 'ROCKET', 'MUSIC']), k = d.n(1, s.length); return { what: 'say', code: boxed('s: string', `s := '${s}';`, `writeln(s[${k}]);`), why: `Count the letters: number ${k} is ${s[k - 1]}.` }; }],
  ['7-1', d => ({ what: 'say', code: boxed('s: string', `s := '${d.one(['cat', 'robot', 'rocket', 'sun', 'banana', 'lamp'])}';`, 'writeln(length(s));'), why: '`length` counts the letters.' })],
  ['7-2', d => ({ what: 'say', code: boxed('s: string; i: integer', `s := '${d.one(BACKWARDS)}';`, 'for i := length(s) downto 1 do', '  write(s[i]);'), why: 'The loop goes from the last letter to the first one.' })],
  ['7-2', d => { const k = d.n(3, 6); return { what: 'say', code: boxed('i: integer', `for i := 1 to ${k} do`, '  write(i);'), why: '`write` stays on the same line.' }; }],
  ['7-3', d => ({ what: 'say', code: boxed('a: array[1..3] of integer', ...d.mix([2, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((x, i) => `a[${i + 1}] := ${x};`), `writeln(a[${d.n(1, 3)}]);`), why: 'The number in the brackets says which box he opens.' })],
  ['7-3', d => { const [x, y, z] = d.mix([1, 2, 3, 4, 5, 6, 7, 8]); return { what: 'say', code: boxed('a: array[1..3] of integer', `a[1] := ${x};`, `a[2] := ${y};`, `a[3] := ${z};`, 'writeln(a[1] + a[3]);'), why: `Box 1 is ${x}, and box 3 is ${z}.` }; }],
  ['7-4', d => { const k = d.n(3, 5); return { what: 'say', code: boxed('i, sum: integer', 'sum := 0;', `for i := 1 to ${k} do`, '  sum := sum + i;', 'writeln(sum);'), why: `${Array.from({ length: k }, (_, i) => i + 1).join(' + ')} = ${k * (k + 1) / 2}` }; }],
  ['7-4', d => { const k = d.n(2, 5); return { what: 'say', code: boxed('i, n: integer', 'n := 1;', `for i := 1 to ${k} do`, '  n := n * 2;', 'writeln(n);'), why: `He doubles the number ${k} times: ${Array.from({ length: k }, (_, i) => 2 ** (i + 1)).join(', ')}.` }; }],
  // ----- 8. Long Memory -----
  ['8-1', d => { const p = d.one(['Rex', 'Coco', 'Beep']), a = d.n(2, 9), code = `pal.name := '${p}';\npal.age := ${a};\nwriteln(pal.name, ' is ', pal.age);`; return { what: 'say', code, run: `type TPal = record name: string; age: integer; end;\nvar pal: TPal;\n${main(code)}`, why: 'Every drawer keeps its own thing.' }; }],
  ['8-1', () => ({ ask: 'How do you open the drawer `age` of the box `pal`?', right: 'pal.age', wrong: ['age.pal', 'pal(age)', 'pal[age]'], why: 'First the box, then a dot, then the drawer.' })],
  ['8-2', () => ({ ask: 'You want to write into a file. Which line comes first?', right: "assign(f, 'a.txt');", wrong: ['rewrite(f);', "writeln(f, 'Hi');", 'close(f);'], why: 'First the file gets its name.' })],
  ['8-2', d => { const code = ['rewrite(f);', ...d.mix(['Sun', 'Rain', 'Snow', 'Wind']).slice(0, d.n(1, 4)).map(w => `writeln(f, '${w}');`), 'close(f);'].join('\n'); return { what: 'page', code, run: `var f: text;\n${main("assign(f, 'a.txt');", code)}`, why: 'Every `writeln(f, …)` makes one line in the file.' }; }],
  ['8-3', () => ({ ask: 'Which line opens a file to read it?', right: 'reset(f);', wrong: ['rewrite(f);', 'append(f);', 'close(f);'], why: '`rewrite` makes a new page, `append` adds lines, `reset` reads.' })],
  ['8-3', () => ({ ask: 'What does `eof(f)` ask?', right: 'Is this the end of the file?', wrong: ['Is the file open?', 'What is the name of the file?', 'How big is the file?'], why: '`eof` means: end of file.' })],
  ['8-4', d => { const old = d.n(1, 4), add = d.n(1, 2), clean = d.one([true, false]), code = [clean ? 'rewrite(f);' : 'append(f);', ...['Rain', 'Snow'].slice(0, add).map(w => `writeln(f, '${w}');`), 'close(f);'].join('\n'); return { ask: `The file has ${old} ${old === 1 ? 'line' : 'lines'}. How many lines are there after this?`, what: 'page', code, run: `var f: text;\n${main("assign(f, 'a.txt');", code)}`, files: { 'a.txt': 'Day\n'.repeat(old) }, why: clean ? '`rewrite` throws the old lines away.' : `\`append\` keeps the old lines. ${old} + ${add} = ${old + add}` }; }],
  // ----- 9. Graphics and Keys -----
  ['9-1', d => { const x = d.n(2, 6), y = d.n(2, 6), all = [[x, y], [x + 1, y], [x + 2, y], [x, y + 1]].slice(0, d.n(2, 4)), twice = d.one([true, false]); if (twice) all.push(all[0]); const code = ["color('red');", ...all.map(p => `pixel(${p.join(', ')});`)].join('\n'); return { what: 'dots', code, run: main(code), why: twice ? 'The last line lights up a dot that is already on.' : 'Every `pixel` lights up one dot.' }; }],
  ['9-1', d => { const [a, b, c, e] = d.mix(['red', 'blue', 'green', 'yellow']); return { ask: 'Which color does the dot get?', code: `color('${a}');\ncolor('${b}');\npixel(4, 4);`, right: b, wrong: [a, c, e], why: 'He draws with the last color he took.' }; }],
  ['9-1', d => { const x = d.n(9, 12), y = d.n(1, 8); return { ask: `In which row is the dot \`pixel(${x}, ${y});\`?`, right: y, why: 'First the place in the row, then the row.' }; }],
  ['9-2', d => { const x = d.n(2, 6), y = d.n(2, 5), code = `for y := 1 to ${y} do\n  for x := 1 to ${x} do\n    pixel(x, y);`; return { what: 'dots', code, run: boxed('x, y: integer', "color('red');", code), why: `${y} rows with ${x} dots. ${y} * ${x} = ${x * y}` }; }],
  ['9-3', d => { const keys = [...d.mix([...'wwwdda'].slice(0, d.n(4, 6))), 'q'], code = "repeat\n  k := readKey;\n  if k = 'w' then go(1);\nuntil k = 'q';"; return { ask: `You press ${keys.join(' ')}. How many steps does he drive?`, what: 'steps', code, run: boxed('k: char', code), say: keys, why: 'Only the key w makes him drive.' }; }],
  ['9-3', () => ({ ask: 'When does this loop stop?', code: "repeat\n  k := readKey;\nuntil k = 'q';", right: 'When you press q', wrong: ['After one key', 'When the road ends', 'Never'], why: '`until` says when the loop is over.' })],
  ['9-4', d => { const code = `k := '${d.one(['a', 'b', 'c'])}';\ncase k of\n  'a': writeln('Ant');\n  'b': writeln('Bee');\n  'c': writeln('Cat');\nend;`; return { what: 'say', code, run: boxed('k: char', code), why: '`case` does only the line with the letter from the box.' }; }],
  // ----- 10. Grown-up Pascal -----
  ['10-1', d => { const a = d.n(3, 9), b = d.n(2, 5); return { what: 'say', code: `const size = ${a};\n${main(`writeln(size * ${b});`)}`, why: `\`size\` is always ${a}, and ${a} * ${b} = ${a * b}.` }; }],
  ['10-1', () => ({ ask: 'What does the computer do with this line?', code: '{ he is very fast }', right: 'Nothing', wrong: ['The robot says it', 'He drives fast', 'It is a bug'], why: 'It is a note for people.' })],
  ['10-2', () => ({ ask: 'Which line builds a dog from the plan `TDog`?', right: 'dog := TDog.Create;', wrong: ['dog.Bark;', 'dog: TDog;', 'TDog := dog;'], why: '`Create` builds an object.' })],
  ['10-2', () => ({ ask: 'What is a `class`?', right: 'A plan for objects', wrong: ['A row of boxes', 'A file', 'A loop'], why: 'First the plan, then the object.' })],
  ['10-3', d => { const all = Array.from({ length: d.n(2, 3) }, () => d.n(2, 12)); return { ask: 'The piggy bank `pig` was empty. How many coins are in it now?', code: all.map(n => `pig.Put(${n});`).join('\n'), right: all.reduce((a, b) => a + b, 0), why: `The object remembers its coins: ${all.join(' + ')}.` }; }],
  ['10-4', () => ({ ask: 'Which line takes the toolbox `Tools` into your program?', right: 'uses Tools;', wrong: ['unit Tools;', 'program Tools;', 'begin Tools;'], why: '`uses` takes a toolbox. `unit` makes one.' })],
  ['10-4', () => ({ ask: 'In a toolbox, what stands after `interface`?', right: 'Only the names of the commands', wrong: ['The whole commands', 'The main begin', 'Nothing'], why: 'The commands themselves stand after `implementation`.' })],
];

// Runs the program on a very big desk and looks at what has happened
const HALL = Array.from({ length: 81 }, (_, z) => '.'.repeat(40) + (z === 40 ? 'S' : '.') + '.'.repeat(40));
function findOut(q) {
  const acts = [], r = simulate(Pascal, q.run || q.code, { map: HALL, dir: 'E', files: { ...q.files } }, q.say || [], undefined, e => acts.push(e.act)), w = r.world, out = w.out.trim().split('\n'), times = name => acts.filter(a => a === name).length;
  if (r.error || r.starved || w.stop) throw new Error(`a broken question: ${r.error?.message || w.stop || 'he waits for an answer'}\n${q.code}`);
  return String({ say: out.join(' '), last: out[out.length - 1], lines: w.out.trim() ? out.length : 0, steps: w.steps, pins: times('grab'), lamps: times('press'), dots: w.dots.size, page: Object.values(w.files).join('').split('\n').length - 1 }[q.what || q.check]);
}
// Makes question number i with new numbers
function makeQuestion(i, random = Math.random) {
  const d = lucky(random), [lesson, make] = QUESTIONS[i], q = make(d), right = String(q.what ? findOut(q) : q.right);
  return { ...q, i, lesson, ask: q.ask || WANTED[q.what], right, options: q.wrong && (q.keep ? [right, ...q.wrong].sort() : d.mix([right, ...q.wrong])) };
}
// Chooses a question about the passed lessons. New lessons come more often; what was asked a short time ago does not come again
function nextQuestion(passed, asked = [], random = Math.random) {
  const all = QUESTIONS.map(([l], i) => ({ i, w: 1 + 2 * (passed.indexOf(l) + 1) / passed.length, ok: passed.includes(l) })).filter(x => x.ok), late = all.filter(x => !asked.includes(x.i)), from = late.length ? late : all;
  if (!from.length) return null; let r = random() * from.reduce((s, x) => s + x.w, 0); for (const x of from) if ((r -= x.w) <= 0) return makeQuestion(x.i, random); return makeQuestion(from[0].i, random);
}
// Is the typed answer right? Big letters, dots and commas do not matter. tip: this was no answer yet
const bare = s => String(s).replace(/[\u2018\u2019\u201C\u201D«»'"`.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
function isRight(q, text) {
  const t = bare(text); if (!t) return { tip: 'Type your answer.' };
  if (/^\d+$/.test(q.right)) { const n = t.match(/\d+/); return n ? { ok: n[0] === q.right } : { tip: 'Type a number.' }; }
  return /[а-яё]/i.test(t) ? { tip: 'Your keyboard is in Russian. Switch it to English.' } : { ok: t === bare(q.right) };
}
if (typeof module !== 'undefined') module.exports = { QUESTIONS, WANTED, makeQuestion, nextQuestion, isRight };
