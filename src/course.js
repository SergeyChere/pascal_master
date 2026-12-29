// ===== The course: chapters, lessons, projects and memory cards =====
// Never change ids: progress is saved under them.
// A lesson has three rounds: type (copy the sample), change (the sample is there, the task is new), memory (no sample).
// A round passes when the robot reaches the flag, grabs the pins, lights the lamps, draws the picture, writes the file and says what "says" asks for.
// check(c) can ask for more: it returns null when all is well, or a tip.
// vary: the round is new every time (map, lights, arrow, signal, files can depend on it), always: the tip if the program works only sometimes.
// answers(v): what a child would type or which keys he would press. disk: the files stay in the robot's logbook until the next lesson.
// unit + demo: the child writes a toolbox, and the demo program tries it out.
const plain = s => String(s).toLowerCase().replace(/[.,!?…:;"“”‘’'()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
const numbers = s => (String(s).match(/-?\d+/g) || []).map(Number);
const road = n => ['S' + '.'.repeat(n - 1) + 'F'];
const talkOnly = ['..S..'];
// Pascal inside this file: the first line break and the common indent go away
const pas = s => { const l = s.raw[0].replace(/^\n|\n *$/g, '').split('\n'), n = Math.min(...l.filter(x => x.trim()).map(x => x.search(/\S/))); return l.map(x => x.slice(n)).join('\n'); };
// The road of a robot who drives and turns right, again and again
function snail(steps) {
  const at = new Map([['0,0', 'S']]); let x = 0, z = 0, d = 0;
  for (const n of steps) { for (let i = 0; i < n; i++) { x += [1, 0, -1, 0][d]; z += [0, 1, 0, -1][d]; at.set(`${x},${z}`, '.'); } d = (d + 1) % 4; }
  at.set(`${x},${z}`, 'F'); const all = [...at.keys()].map(k => k.split(',').map(Number)), W = Math.max(...all.map(a => a[0])), H = Math.max(...all.map(a => a[1]));
  return Array.from({ length: H + 1 }, (_, r) => Array.from({ length: W + 1 }, (_, c) => at.get(`${c},${r}`) || ' ').join('').trimEnd());
}
// ---------- what checks have in common ----------
const said = (w, words) => ` ${plain(w.out)} `.includes(` ${plain(words)} `);
const pinsLeft = n => n === 1 ? 'One pin is still on the road.' : `${n} pins are still on the road.`;
// Every answer of the child has its own right words: [answer, he says it, he does not say it]
const table = rows => c => {
  if (!c.world.heard.length) return 'The robot must ask you and listen: `readln`';
  for (const [answer, yes, no] of rows) { const w = c.run([answer]).world; if (yes && !said(w, yes)) return `The answer is ${answer}. Then he must say: **${yes}**`; if (no && said(w, no)) return `The answer is ${answer}. Then he must not say: **${no}**`; }
  return null;
};
// Red light: he says the words and waits. Green light: he just drives
const redGreen = (...words) => c => {
  const [R, G] = ['red', 'green'].map(v => c.runOn(v).world), miss = words.find(t => !said(R, t));
  return R.stop === 'red' ? 'The light is red, and he does not wait long enough.' : miss ? `The light is red: he says **${miss}**` : !R.log.includes('wait') ? 'The light is red: he must wait.' : G.log.includes('wait') || words.some(t => said(G, t)) ? 'The light is green, but he waits. All the commands for red must stand in one packet: `begin … end;`' : null;
};
// Does he read aloud what stands in the file, whatever it is?
function reads(c, lines) {
  const got = c.run([], undefined, { files: { 'trip.txt': lines.join('\n') + '\n' } }).world.lines.map(plain);
  return got.length === lines.length && lines.every((s, i) => got[i] === plain(s)) ? null : 'He must read every line of the file aloud, from the first to the last.';
}
const stillThere = (c, name, first) => plain(c.world.files[name] || '').startsWith(plain(first)) ? null : 'The old lines are gone! Open the file with `append`, not with `rewrite`.';
// Do the keys do what they should? { w: 'go', d: 1 (turns right), a: -1, g: 'grab' }
function steers(c, keys) {
  if (!c.world.keys.length) return 'The robot does not listen to the keys yet: `k := readKey;`';
  if (c.run(['q']).starved) return "The key q must stop the program: `until k = 'q';`";
  for (const [k, want] of Object.entries(keys)) { const w = c.run([k, 'q']).world; if (want === 1 || want === -1 ? w.dir !== (want + 4) % 4 : !w.log.includes(want)) return `The key **${k}** does not work yet. It must be: \`${{ go: 'go(1);', 1: 'turnRight;', '-1': 'turnLeft;', grab: 'grab;' }[want]}\``; }
  return null;
}

const CHAPTERS = [
  {
    n: 1, level: 'Beginner', title: 'First Commands', about: 'Talk, drive, turn, find bugs', stop: 'Pencil Case', part: 'wheels', partName: 'Wheels',
    gift: 'The wheels are real now. The robot can roll out of the notebook!',
    lessons: [
      {
        id: '1-1', title: 'Hello, Robot!',
        text: ['A program is a list of commands. The robot reads it from top to bottom.', '`begin` opens the program. `end.` closes it. Do not forget the dot!', '`writeln` makes the robot talk. The words go in brackets and quotes.'],
        sample: "begin\n  writeln('Hello!');\nend.",
        rounds: [
          { kind: 'type', task: 'Type this program with your own hands. Then press **Run**.', map: talkOnly, says: ['Hello!'], answer: "begin\n  writeln('Hello!');\nend." },
          { kind: 'change', task: 'Type it again. Now the robot says: **Good morning!**', map: talkOnly, says: ['Good morning!'], answer: "begin\n  writeln('Good morning!');\nend." },
          { kind: 'memory', task: 'The robot says: **I am ready!**', map: talkOnly, says: ['I am ready!'], answer: "begin\n  writeln('I am ready!');\nend." },
        ],
        hint: 'First begin, then writeln with brackets and quotes, then end with a dot.',
        cards: ['begin', 'end', 'say'],
      },
      {
        id: '1-2', title: 'Go!',
        text: ['`go(3);` moves the robot 3 steps forward. One step is one yellow square.', 'After every command we put a semicolon `;`. It means: this command is finished.'],
        sample: 'begin\n  go(3);\nend.',
        rounds: [
          { kind: 'type', task: 'Type the program and run it. The robot drives to the flag.', map: road(3), answer: 'begin\n  go(3);\nend.' },
          { kind: 'change', task: 'The flag is farther away now. Count the squares! At the flag the robot says: **I am here!**', map: road(5), says: ['I am here!'], last: 'say', answer: "begin\n  go(5);\n  writeln('I am here!');\nend." },
          { kind: 'memory', task: 'First the robot says: **Let us go!** Then he drives to the flag.', map: road(4), says: ['Let us go!'], first: 'say', answer: "begin\n  writeln('Let us go!');\n  go(4);\nend." },
        ],
        hint: 'Count the yellow squares from the robot to the flag. Do not count the square where he stands.',
        cards: ['go'],
      },
      {
        id: '1-3', title: 'Turn Around the Corner',
        text: ['`turnLeft;` and `turnRight;` turn the robot. He stays on the same square.', 'Think like the robot: which way is he looking? His right hand can be your left!'],
        sample: 'begin\n  go(2);\n  turnRight;\n  go(2);\nend.',
        rounds: [
          { kind: 'type', task: 'Type the program. Watch how the robot turns the corner.', map: ['S..', '  .', '  F'], answer: 'begin\n  go(2);\n  turnRight;\n  go(2);\nend.' },
          { kind: 'change', task: 'This road goes the other way. Get the robot to the flag.', map: ['   F', '   .', 'S...'], answer: 'begin\n  go(3);\n  turnLeft;\n  go(2);\nend.' },
          { kind: 'memory', task: 'Two corners! Get the robot to the flag.', map: ['S..', '  .', '  ...F'], answer: 'begin\n  go(2);\n  turnRight;\n  go(2);\n  turnLeft;\n  go(3);\nend.' },
        ],
        hint: 'Drive to the corner first. Then turn. Then count the squares again.',
        cards: ['left', 'right'],
      },
      {
        id: '1-4', title: 'Bug Hunt',
        text: ['A mistake in a program is called a bug. Every programmer makes bugs, even the best ones.', 'The computer shows the line with the bug and tells you what to check. Read it and fix it.'],
        sample: "begin\n  go(2)\n  turnLeft;\n  go(1);\n  writln('I did it!);\nend.", buggy: true,
        rounds: [
          { kind: 'type', task: 'This program has **3 bugs**. Type it without the bugs.', map: ['  F', 'S..'], says: ['I did it!'], answer: "begin\n  go(2);\n  turnLeft;\n  go(1);\n  writeln('I did it!');\nend." },
          { kind: 'change', task: 'Here every word is right, but the robot gets lost. **One command** is wrong. Type the program so that he finds the flag.', sample: 'begin\n  go(2);\n  turnRight;\n  go(3);\nend.', map: ['  F', '  .', '  .', 'S..'], answer: 'begin\n  go(2);\n  turnLeft;\n  go(3);\nend.' },
          { kind: 'memory', task: 'Get the robot to the flag. There he says: **No bugs!**', map: ['S.', ' .', ' ..F'], says: ['No bugs!'], last: 'say', answer: "begin\n  go(1);\n  turnRight;\n  go(2);\n  turnLeft;\n  go(2);\n  writeln('No bugs!');\nend." },
        ],
        hint: 'Look at three things: a semicolon after every command, a quote on both sides of the text, every letter in writeln.',
        cards: [],
      },
    ],
    project: {
      id: '1-p', title: 'Roll Out',
      text: ['The robot wakes up in the pencil case. Help him roll out!', 'Drive around the erasers to the end of the road. There he says his name. You choose it!'],
      goals: ['He gets to the end of the road', 'He says: I am … and his name'],
      map: ['S..#..', '##...#', '..##..'], exit: [5, 2], props: 'case',
      answer: "begin\n  go(2);\n  turnRight;\n  go(1);\n  turnLeft;\n  go(2);\n  turnRight;\n  go(1);\n  turnLeft;\n  go(1);\n  writeln('I am Beep!');\nend.",
      hints: ['Go in small pieces: drive to the corner, turn, count again. Run your program after every new line.', 'The road goes: 2 steps, right, 1 step, left, 2 steps, right, 1 step, left, 1 step.'],
      check(c) {
        const m = c.out.match(/\b(?:i\s*am|i'm|my\s+name\s+is)\s+([^\n]+)/i), name = m ? m[1].replace(/[\s.!?…,]+$/, '').slice(0, 20) : '';
        const ok = /[\p{L}\p{N}]/u.test(name);
        return { goals: [c.world.atGoal, ok], tip: !c.world.atGoal ? null : !ok ? "Now let him say his name: writeln('I am ...');" : null, robot: { name } };
      },
    },
  },
  {
    n: 2, level: 'Beginner', title: 'Boxes', about: 'Remember words and numbers, ask and listen', stop: 'Paperclip Gate', part: 'head', partName: 'Head',
    gift: 'The head is real now. The robot can talk to you and listen to you.',
    lessons: [
      {
        id: '2-1', title: 'A Box with a Name',
        text: ['A box keeps something for later. Every box has a name. Programmers call it a variable.', 'We make the box above `begin`, after the word `var`. `string` means: words live in this box.', '`:=` puts words into the box.'],
        sample: "var\n  pet: string;\nbegin\n  pet := 'cat';\n  writeln('I like my ', pet);\nend.",
        rounds: [
          { kind: 'type', task: 'Type the program. The robot looks into the box and finds the word.', map: talkOnly, says: ['I like my cat'], uses: { pet: 3 }, answer: "var\n  pet: string;\nbegin\n  pet := 'cat';\n  writeln('I like my ', pet);\nend." },
          {
            kind: 'change', task: 'Put **another animal** into the box. The robot says two lines: **I like my …** and **My … is nice**', map: talkOnly, uses: { pet: 4 },
            answer: "var\n  pet: string;\nbegin\n  pet := 'dog';\n  writeln('I like my ', pet);\n  writeln('My ', pet, ' is nice');\nend.",
            check(c) {
              const a = c.lines.map(plain), x = (a[0] || '').match(/^i like my (.+)$/);
              if (!x) return 'The first line is: I like my … and the animal from the box.';
              if (x[1] === 'cat') return 'Put another animal into the box, not a cat.';
              return a.includes(`my ${x[1]} is nice`) ? null : 'Now the second line: My … is nice. The animal comes from the same box.';
            },
          },
          {
            kind: 'memory', task: 'Make a box `name` and put **your name** into it. The robot says: **Hi, …**', map: talkOnly, uses: { name: 3 },
            answer: "var\n  name: string;\nbegin\n  name := 'Max';\n  writeln('Hi, ', name);\nend.",
            check: c => /^hi \S/.test(plain(c.out)) ? null : 'The robot says Hi and then the name from the box.',
          },
        ],
        hint: 'First make the box in the var part. After begin put something into it. Then use its name in writeln, without quotes.',
        cards: ['boxWords', 'fillWords', 'sayBox'],
      },
      {
        id: '2-2', title: 'A Box for Numbers',
        text: ['Numbers live in another kind of box: `integer`.', 'We write numbers without quotes: `steps := 3;`', '`go(steps);` looks into the box and drives that far.'],
        sample: 'var\n  steps: integer;\nbegin\n  steps := 3;\n  go(steps);\nend.',
        rounds: [
          { kind: 'type', task: 'Type the program. The robot takes the number out of the box.', map: road(3), uses: { steps: 3 }, answer: 'var\n  steps: integer;\nbegin\n  steps := 3;\n  go(steps);\nend.' },
          { kind: 'change', task: 'Both parts of the road are **the same**. Fill the box **once** and use it **two times**.', map: ['S....', '    .', '    .', '    .', '    F'], uses: { steps: 4 }, answer: 'var\n  steps: integer;\nbegin\n  steps := 4;\n  go(steps);\n  turnRight;\n  go(steps);\nend.' },
          { kind: 'memory', task: 'Three parts, all the same. Use one box `steps`.', map: ['S..', '  .', '  ..F'], uses: { steps: 5 }, answer: 'var\n  steps: integer;\nbegin\n  steps := 2;\n  go(steps);\n  turnRight;\n  go(steps);\n  turnLeft;\n  go(steps);\nend.' },
        ],
        hint: 'Count one part of the road. Put this number into the box steps. Then write go(steps); for every part.',
        cards: ['boxNumber', 'fillNumber', 'goBox'],
      },
      {
        id: '2-3', title: 'Ask and Listen',
        text: ['`readln(food);` waits for your answer and puts it into the box `food`.', 'First the robot asks with `writeln`. Then he listens with `readln`.'],
        sample: "var\n  food: string;\nbegin\n  writeln('What do you like?');\n  readln(food);\n  writeln('I like ', food, ' too!');\nend.",
        rounds: [
          {
            kind: 'type', task: 'Type the program. Then answer the robot.', map: talkOnly, answers: () => ['pizza'], answer: "var\n  food: string;\nbegin\n  writeln('What do you like?');\n  readln(food);\n  writeln('I like ', food, ' too!');\nend.",
            check: c => c.run(['pears']).world.out.includes('pears') && c.run(['soup']).world.out.includes('soup') ? null : 'The robot listens, but he does not use your answer. Put the box food into the last writeln.',
          },
          {
            kind: 'change', task: 'The flag is in a new place every time! The robot asks **How far?**, listens and drives. Use a number box `steps`.', vary: [2, 3, 4, 5, 6], map: v => road(v), answers: v => [v], answer: "var\n  steps: integer;\nbegin\n  writeln('How far?');\n  readln(steps);\n  go(steps);\nend.",
            check: c => !c.world.heard.length ? 'The robot must ask you and listen: readln(steps);' : null,
          },
          {
            kind: 'memory', task: 'The robot asks **Who are you?**, listens and says: **Nice to meet you, …**', map: talkOnly, answers: () => ['Sam'], answer: "var\n  name: string;\nbegin\n  writeln('Who are you?');\n  readln(name);\n  writeln('Nice to meet you, ', name);\nend.",
            check: c => /nice to meet you olive/.test(plain(c.run(['Olive']).world.out)) && /nice to meet you tom/.test(plain(c.run(['Tom']).world.out)) ? null : c.world.heard.length ? 'Now he says: Nice to meet you, and the name from the box.' : 'The robot must listen to your name. Use readln.',
          },
        ],
        hint: 'You need a box for the answer. Ask with writeln, listen with readln, then use the box.',
        cards: ['listen'],
      },
    ],
    project: {
      id: '2-p', title: 'Pilot Pass',
      text: ['The gate opens only for a robot with a pilot. The pilot is you!', 'The robot asks your name and your age. Then he shows the pass: he says your name and your age. After that he drives through the gate to the end of the road.'],
      goals: ['He asks two questions and listens', 'He says your name and your age', 'He drives through the gate to the end'],
      map: ['S.G...', '     .', '     .'], exit: [5, 2], gate: true,
      answers: () => ['Sam', '9'],
      answer: "var\n  name: string;\n  age: integer;\nbegin\n  writeln('What is your name?');\n  readln(name);\n  writeln('How old are you?');\n  readln(age);\n  writeln('Pilot: ', name);\n  writeln('Age: ', age);\n  go(5);\n  turnRight;\n  go(2);\nend.",
      hints: ['You need two boxes: name for words and age for a number. Ask and listen two times.', "To show the pass, write: writeln('Pilot: ', name); and the same for the age. The gate opens after that.", 'The road: 5 steps, right, 2 steps.'],
      check(c) {
        const a = c.world, asked = a.heard.length >= 2, said = asked && a.open;
        return { goals: [asked, said, a.atGoal], tip: !asked ? 'The robot needs two answers from you: your name and your age.' : !said ? 'He listened well. Now he shows the pass: he says both answers.' : null, robot: { friend: String(a.heard[0] || '').trim().slice(0, 20) } };
      },
    },
  },
  {
    n: 3, level: 'Beginner', title: 'Math', about: 'Plus, times, sharing and lucky numbers', stop: 'Ink River', part: 'brain', partName: 'Brain',
    gift: 'The brain is real now. The robot can count and throw a dice.',
    lessons: [
      {
        id: '3-1', title: 'The Robot Can Count',
        text: ['`+` is plus, `-` is minus, `*` is times. The robot counts very fast.', "Look at the quotes. `'2 + 3'` is just text. `2 + 3` is math."],
        sample: "begin\n  writeln('2 + 3');\n  writeln(2 + 3);\nend.",
        rounds: [
          { kind: 'type', task: 'Type the program. Listen: the two lines are different!', map: talkOnly, says: ['2 + 3', '5'], answer: "begin\n  writeln('2 + 3');\n  writeln(2 + 3);\nend." },
          {
            kind: 'change', task: 'A day has **24** hours. An hour has **60** minutes. How many minutes are in one day? Let the robot count.', map: talkOnly, answer: 'begin\n  writeln(24 * 60);\nend.',
            check: c => c.hasNum(1440) || /'[^'\n]*1440/.test(c.src) ? 'The answer is right, but the robot must count it: 24 * 60' : numbers(c.out).includes(1440) ? null : /24\s*[*x]\s*60/i.test(c.out) ? 'He says the text. Take the quotes away and he will count.' : 'Use the sign * for times: 24 * 60',
          },
          { kind: 'memory', task: 'The road has two parts: **3** steps and **4** steps. Put `3 + 4` inside `go`.', map: ['S..p...F'], uses: { '+': 1 }, answer: 'begin\n  go(3 + 4);\nend.' },
        ],
        hint: 'Math stands in the brackets without quotes.',
        cards: ['times', 'goPlus'],
      },
      {
        id: '3-2', title: 'Share It',
        text: ['17 candies for 5 friends. Everybody gets 3, and 2 candies are left.', '`17 div 5` is how many everybody gets. `17 mod 5` is how many are left.'],
        sample: "begin\n  writeln('Each: ', 17 div 5);\n  writeln('Left: ', 17 mod 5);\nend.",
        rounds: [
          { kind: 'type', task: 'Type the program. The robot shares the candies.', map: talkOnly, says: ['Each: 3', 'Left: 2'], uses: { div: 1, mod: 1 }, answer: "begin\n  writeln('Each: ', 17 div 5);\n  writeln('Left: ', 17 mod 5);\nend." },
          { kind: 'change', task: 'Now share **50 pins** between **8 boxes**.', map: talkOnly, says: ['Each: 6', 'Left: 2'], uses: { div: 1, mod: 1 }, answer: "begin\n  writeln('Each: ', 50 div 8);\n  writeln('Left: ', 50 mod 8);\nend." },
          { kind: 'memory', task: 'Share **23 pencils** between **4 robots**. Say **Each: …** and **Left: …**', map: talkOnly, says: ['Each: 5', 'Left: 3'], uses: { div: 1, mod: 1 }, answer: "begin\n  writeln('Each: ', 23 div 4);\n  writeln('Left: ', 23 mod 4);\nend." },
        ],
        hint: 'div is for sharing, mod is for what is left. The big number stands first.',
        cards: ['div', 'mod'],
      },
      {
        id: '3-3', title: 'Boxes Do Math',
        text: ['A number box can do math too. The robot takes the number out of the box and counts.', '`age + 10` means: take the number from the box `age` and add 10.'],
        sample: "var\n  age: integer;\nbegin\n  writeln('How old are you?');\n  readln(age);\n  writeln('In 10 years: ', age + 10);\nend.",
        rounds: [
          {
            kind: 'type', task: 'Type the program. Then tell the robot your age.', map: talkOnly, answers: () => ['9'], answer: "var\n  age: integer;\nbegin\n  writeln('How old are you?');\n  readln(age);\n  writeln('In 10 years: ', age + 10);\nend.",
            check: c => numbers(c.run(['9']).world.out).includes(19) && numbers(c.run(['23']).world.out).includes(33) ? null : 'Let the robot add 10 to the box: age + 10',
          },
          {
            kind: 'change', task: 'The flag is always **two times** farther than the pin. The robot asks **How far is the pin?** and drives to the flag.', vary: [1, 2, 3], map: v => ['S' + '.'.repeat(v - 1) + 'p' + '.'.repeat(v - 1) + 'F'], answers: v => [v], uses: { '*|+': 1 }, answer: "var\n  steps: integer;\nbegin\n  writeln('How far is the pin?');\n  readln(steps);\n  go(steps * 2);\nend.",
            check: c => !c.world.heard.length ? 'The robot must ask you and listen: readln(steps);' : null,
          },
          {
            kind: 'memory', task: 'The robot asks for **two numbers** and says how much they are **together**.', map: talkOnly, answers: () => ['20', '7'], answer: "var\n  a: integer;\n  b: integer;\nbegin\n  writeln('First number?');\n  readln(a);\n  writeln('Second number?');\n  readln(b);\n  writeln('Together: ', a + b);\nend.",
            check: c => c.world.heard.length < 2 ? 'He needs two numbers: two boxes and two times readln.' : numbers(c.run(['20', '7']).world.out).includes(27) && numbers(c.run(['4', '9']).world.out).includes(13) ? null : 'Now add the boxes: a + b',
          },
        ],
        hint: 'Listen with readln first. Then use the box in the math, for example: steps * 2',
        cards: ['boxPlus'],
      },
      {
        id: '3-4', title: 'Lucky Numbers',
        text: ['`random(6)` is a surprise number from 0 to 5. For a dice we add 1: `random(6) + 1`.', '`randomize;` mixes the numbers, so every game is new.'],
        sample: "var\n  dice: integer;\nbegin\n  randomize;\n  dice := random(6) + 1;\n  writeln('Dice: ', dice);\n  go(dice);\nend.",
        rounds: [
          { kind: 'type', task: 'Type the program. The dice says how far the robot drives. Run it a few times!', map: ['S......'], free: true, dice: [1, 6], answer: "var\n  dice: integer;\nbegin\n  randomize;\n  dice := random(6) + 1;\n  writeln('Dice: ', dice);\n  go(dice);\nend." },
          { kind: 'change', task: 'Make a **bigger dice**: from 1 to 10.', map: ['S..........'], free: true, dice: [1, 10], answer: "var\n  dice: integer;\nbegin\n  randomize;\n  dice := random(10) + 1;\n  writeln('Dice: ', dice);\n  go(dice);\nend." },
          { kind: 'memory', task: 'Make a **small dice**: from 1 to 4. The robot says the number and drives.', map: ['S....'], free: true, dice: [1, 4], answer: "var\n  dice: integer;\nbegin\n  randomize;\n  dice := random(4) + 1;\n  writeln(dice);\n  go(dice);\nend." },
        ],
        hint: 'The number in random( ) says how many different numbers there are. Then add 1.',
        cards: ['dice', 'mix'],
      },
    ],
    project: {
      id: '3-p', title: 'Ink River',
      text: ['An ink bottle fell over. Two rulers are the bridges, and they are new every time!', 'The robot asks how long each bridge is, says how long they are together, and drives to the end of the road.'],
      goals: ['He asks about both bridges', 'He says how long they are together', 'He gets to the end, every time'],
      vary: ['1-2', '2-1', '2-2', '1-3', '3-1', '2-3', '3-2'],
      map: v => ['S' + '='.repeat(+v[0]) + '.' + '='.repeat(+v[2]) + '.'], exit: v => [+v[0] + +v[2] + 2, 0], river: true,
      answers: v => [v[0], v[2]],
      answer: "var\n  a: integer;\n  b: integer;\nbegin\n  writeln('First bridge?');\n  readln(a);\n  writeln('Second bridge?');\n  readln(b);\n  writeln('Together: ', a + b);\n  go(a + 1 + b + 1);\nend.",
      hints: ['You need two number boxes, for example a and b. Ask and listen two times.', 'After the first bridge there is one yellow square. After the second bridge there is one more.', 'The whole way is a + 1 + b + 1 steps.'],
      check(c) {
        const w = c.world, asked = w.heard.length >= 2;
        const all = this.vary.map(v => ({ v, r: c.runOn(v, this.answers(v)) }));
        const sums = asked && [['1-3', 4], ['3-2', 5], ['2-1', 3]].every(([v, n]) => numbers(all.find(x => x.v === v).r.world.out).includes(n));
        const everywhere = all.every(x => !x.r.error && !x.r.world.stop && x.r.world.atGoal);
        return { goals: [asked, sums, w.atGoal && everywhere], tip: !asked ? 'The bridges are always new, so the robot must ask you about both.' : !sums ? "He knows both numbers. Let him add them: writeln('Together: ', a + b);" : w.atGoal && !everywhere ? 'It worked this time, but not for other bridges. Use the boxes in go.' : null, robot: {} };
      },
    },
  },
  {
    n: 4, level: 'Explorer', title: 'Choices', about: 'Yes or no: if, then, else', stop: 'Marker Lights', part: 'eyes', partName: 'Eyes',
    gift: 'The eyes are real now. The robot sees lights and arrows and decides by himself.',
    lessons: [
      {
        id: '4-1', title: 'Yes or No',
        text: ['`if` asks a question. The answer is yes or no.', 'Yes: the robot does the command after `then`. No: he skips it.', '`age > 7` asks: is the number in the box `age` bigger than 7? You can also ask `<` (smaller) and `=` (the same).'],
        sample: pas`
          var
            age: integer;
          begin
            writeln('How old are you?');
            readln(age);
            if age > 7 then
              writeln('You can drive me!');
            writeln('Bye!');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. Run it two times: say **9**, then say **5**. What is different?', map: talkOnly, answers: () => ['9'], check: table([['9', 'You can drive me!'], ['5', 'Bye!', 'You can drive me!'], ['9', 'Bye!']]) },
          {
            kind: 'change', task: 'The robot asks **How many pins?** and listens. More than **10** pins: he says **Wow!** At the end he always says **Thank you!**', map: talkOnly, answers: () => ['12'], check: table([['40', 'Wow!'], ['3', 'Thank you!', 'Wow!'], ['10', 'Thank you!', 'Wow!'], ['11', 'Wow!'], ['11', 'Thank you!']]),
            answer: pas`
              var
                pins: integer;
              begin
                writeln('How many pins?');
                readln(pins);
                if pins > 10 then
                  writeln('Wow!');
                writeln('Thank you!');
              end.`,
          },
          {
            kind: 'memory', task: 'The robot asks **What is the password?** and listens. If the word is `robot`, he says **Come in!**', map: talkOnly, answers: () => ['robot'], check: table([['robot', 'Come in!'], ['cat', '', 'Come in!']]),
            answer: pas`
              var
                secret: string;
              begin
                writeln('What is the password?');
                readln(secret);
                if secret = 'robot' then
                  writeln('Come in!');
              end.`,
          },
        ],
        hint: 'First listen with `readln`. Then the question: `if age > 7 then`. On the next line stands the command.',
        cards: ['ifBig'],
      },
      {
        id: '4-2', title: 'Or Else',
        text: ["Look, a traffic light! `light` tells the robot its colour: `'red'` or `'green'`.", '`else` means: in the other case. So the robot always does **one** of the two commands.', 'There is **no semicolon** before `else`.'],
        sample: pas`
          begin
            if light = 'green' then
              go(4)
            else
              writeln('I wait');
          end.`,
        rounds: [
          {
            kind: 'type', task: 'Type the program. The light has a new colour every time. Run it a few times!', map: ['S.L.F'], free: true, vary: ['red', 'green'], lights: v => [v],
            check(c) {
              const R = c.runOn('red').world, G = c.runOn('green').world;
              return !G.atGoal || G.stop ? 'The light is green: he must drive to the flag.' : R.log.includes('go') ? 'The light is red: he must stay where he is.' : !said(R, 'I wait') ? 'The light is red: he says **I wait**' : said(G, 'I wait') ? 'The light is green: he just drives and says nothing.' : null;
            },
          },
          {
            kind: 'change', task: "At the end of the road stands an arrow. `arrow` is `'left'` or `'right'`. Drive to the arrow, turn where it points, and go to the flag.", vary: ['left', 'right'], arrow: v => v, map: v => ['   ' + (v === 'left' ? 'F' : '.'), '   .', 'S..A', '   .', '   ' + (v === 'left' ? '.' : 'F')],
            always: "It works for one arrow, but not for the other. Ask: `if arrow = 'left' then`",
            answer: pas`
              begin
                go(3);
                if arrow = 'left' then
                  turnLeft
                else
                  turnRight;
                go(2);
              end.`,
            hint: 'First `go(3);` to the arrow. Then the question with `if` and `else`. Then `go(2);` for both ways.',
          },
          {
            kind: 'memory', task: '**Red** light: he says **Red! I stop.** and stays. **Green** light: he drives to the flag.', map: ['S..L..F'], free: true, vary: ['red', 'green'], lights: v => [v],
            check(c) {
              const R = c.runOn('red').world, G = c.runOn('green').world;
              return R.log.includes('go') ? 'The light is red: he must stay where he is.' : !said(R, 'Red! I stop.') ? 'The light is red: he says **Red! I stop.**' : !G.atGoal || G.stop ? 'The light is green: he must drive to the flag.' : said(G, 'Red') ? 'The light is green: he just drives and says nothing.' : null;
            },
            answer: pas`
              begin
                if light = 'red' then
                  writeln('Red! I stop.')
                else
                  go(6);
              end.`,
          },
        ],
        hint: "It goes like this: `if light = 'green' then`, a command, `else`, the other command. No semicolon before `else`.",
        cards: ['ifGreen', 'elseTurn'],
      },
      {
        id: '4-3', title: 'A Packet of Commands',
        text: ['After `then` there is place for only **one** command. Do you need more? Put them into a packet: `begin … end;`', 'This `end` has a semicolon. The dot is only for the very last `end.`', '`wait(2);` means: stand still for 2 seconds.'],
        sample: pas`
          begin
            if light = 'red' then
            begin
              writeln('I wait');
              wait(2);
            end;
            go(4);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The light is red for 2 seconds. Or it is green at once!', map: ['S.L.F'], vary: ['red', 'green'], lights: v => v === 'red' ? ['red', 'red', 'green'] : ['green'], check: redGreen('I wait') },
          {
            kind: 'change', task: 'To the **left** the flag is **3** steps away, to the **right** only **1** step. So you need two packets. Before `else` the `end` has no semicolon.', vary: ['left', 'right'], arrow: v => v, map: v => ['  ' + (v === 'left' ? 'F' : '.'), '  .', '  .', 'S.A', '  ' + (v === 'left' ? '.' : 'F')],
            always: 'It works for one arrow, but not for the other. Left is 3 steps, right is 1 step.',
            answer: pas`
              begin
                go(2);
                if arrow = 'left' then
                begin
                  turnLeft;
                  go(3);
                end
                else
                begin
                  turnRight;
                  go(1);
                end;
              end.`,
            hint: 'Packet one: `turnLeft;` and `go(3);` Then `else`. Packet two: `turnRight;` and `go(1);`',
          },
          {
            kind: 'memory', task: 'If the light is **red**, he says **I wait**, waits **3** seconds and says **Thank you!** Then he drives to the flag.', map: ['S..L..F'], vary: ['red', 'green'], lights: v => v === 'red' ? ['red', 'red', 'red', 'green'] : ['green'], check: redGreen('I wait', 'Thank you!'),
            answer: pas`
              begin
                if light = 'red' then
                begin
                  writeln('I wait');
                  wait(3);
                  writeln('Thank you!');
                end;
                go(6);
              end.`,
          },
        ],
        hint: 'After `then` comes `begin` on its own line. Then all the commands for red. Then `end;` and after it `go`.',
        cards: ['endIn', 'waitTwo'],
      },
      {
        id: '4-4', title: 'And, Or',
        text: ['`and` means: both answers are yes. `or` means: one yes is enough.', 'Every question stands in its own brackets: `(age > 5) and (age < 12)`'],
        sample: pas`
          var
            age: integer;
          begin
            writeln('How old are you?');
            readln(age);
            if (age > 5) and (age < 12) then
              writeln('You go to school!')
            else
              writeln('Nice to meet you!');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. Then try many answers: 9, 3 and 40.', map: talkOnly, answers: () => ['9'], check: table([['9', 'You go to school!'], ['3', 'Nice to meet you!', 'You go to school!'], ['40', 'Nice to meet you!', 'You go to school!']]) },
          {
            kind: 'change', task: 'The robot asks **Who is there?** and listens. A `cat` **or** a `dog`: he says **Come in!** Everybody else hears **Sorry!**', map: talkOnly, answers: () => ['cat'], check: table([['cat', 'Come in!', 'Sorry!'], ['dog', 'Come in!', 'Sorry!'], ['lion', 'Sorry!', 'Come in!']]),
            answer: pas`
              var
                who: string;
              begin
                writeln('Who is there?');
                readln(who);
                if (who = 'cat') or (who = 'dog') then
                  writeln('Come in!')
                else
                  writeln('Sorry!');
              end.`,
            hint: "Two questions, two pairs of brackets: `(who = 'cat') or (who = 'dog')`",
          },
          {
            kind: 'memory', task: 'The robot asks for a **number**. Can you throw it with a dice, from **1** to **6**? He says **Yes!** or **No!**', map: talkOnly, answers: () => ['4'], check: table([['3', 'Yes!', 'No!'], ['0', 'No!', 'Yes!'], ['7', 'No!', 'Yes!'], ['1', 'Yes!', 'No!'], ['6', 'Yes!', 'No!']]),
            answer: pas`
              var
                n: integer;
              begin
                writeln('Your number?');
                readln(n);
                if (n > 0) and (n < 7) then
                  writeln('Yes!')
                else
                  writeln('No!');
              end.`,
          },
        ],
        hint: 'Two questions, two pairs of brackets, and between them the word `and`: `(n > 0) and (n < 7)`',
        cards: ['both', 'either'],
      },
    ],
    project: {
      id: '4-p', title: 'Crossroads',
      text: ['Lights and arrows everywhere! Now the robot needs good eyes.', '**Red** light: he says **I wait** and waits **3** seconds. **Green** light: he drives at once. At the crossroads he goes where the arrow points, to the end of the road.'],
      goals: ['Red light: he says I wait, and he waits', 'Green light: he drives at once', 'He goes where the arrow points, every time'],
      vary: ['red-left', 'green-right', 'red-right', 'green-left'], lights: v => v.startsWith('red') ? ['red', 'red', 'red', 'green'] : ['green'], arrow: v => v.split('-')[1],
      map: ['     .', '     .', 'S..L.A', '     .', '     .'], exit: v => [5, v.endsWith('left') ? 0 : 4],
      answer: pas`
        begin
          if light = 'red' then
          begin
            writeln('I wait');
            wait(3);
          end;
          go(5);
          if arrow = 'left' then
            turnLeft
          else
            turnRight;
          go(2);
        end.`,
      hints: ['There are two questions in this program. The first one is about the light, the second one is about the arrow.', "Red light: a packet with `writeln('I wait');` and `wait(3);` Then `go(5);` to the crossroads.", "At the crossroads: `if arrow = 'left' then turnLeft else turnRight;` and after it `go(2);`"],
      check(c) {
        const all = this.vary.map(v => ({ v, ...c.runOn(v) })), red = all.filter(t => t.v.startsWith('red')), green = all.filter(t => t.v.startsWith('green')), waits = w => w.log.includes('wait');
        const stops = red.every(t => said(t.world, 'I wait') && waits(t.world) && t.world.stop !== 'red'), goes = green.every(t => !said(t.world, 'I wait') && !waits(t.world) && t.world.log.includes('go')), lost = all.find(t => t.error || t.world.stop || !t.world.atGoal);
        if (lost) c.worst = lost.v;
        return { goals: [stops, goes, !lost], tip: !stops ? 'Red light: he says **I wait** and waits 3 seconds. Then he drives.' : !goes ? 'Green light: he must not wait. Only the packet for red has `wait`.' : c.world.atGoal && lost ? 'It worked this time, but the light and the arrow are new every time. Run it again and look!' : null, robot: {} };
      },
    },
  },
  {
    n: 5, level: 'Explorer', title: 'Loops', about: 'Do it again and again: for, while', stop: 'Pin Field', part: 'arms', partName: 'Arms',
    gift: 'The arms are real now. The robot can grab things and wave to you.',
    lessons: [
      {
        id: '5-1', title: 'Again and Again',
        text: ['`for i := 1 to 3 do` repeats the next command 3 times. This is a **loop**.', 'The box `i` counts for you: 1, 2, 3. It is a number box, so make it in the `var` part.'],
        sample: pas`
          var
            i: integer;
          begin
            for i := 1 to 3 do
              writeln('Beep!');
            writeln('Done');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot beeps three times, but you write it only once!', map: talkOnly, says: ['Beep!', 'Beep!', 'Beep!', 'Done'], uses: { for: 1 } },
          {
            kind: 'change', task: 'Now he says **I love pins!** 7 times. You write it only **once**.', map: talkOnly, says: Array(7).fill('I love pins!'), uses: { for: 1 },
            check: c => c.uses('writeln') > 1 && c.lines.length === 7 ? 'Write `writeln` only one time. The loop does the rest.' : null,
            answer: pas`
              var
                i: integer;
              begin
                for i := 1 to 7 do
                  writeln('I love pins!');
              end.`,
          },
          {
            kind: 'memory', task: 'Drive to the flag with a loop: `go(1);` again and again.', map: road(8), uses: { for: 1 },
            answer: pas`
              var
                i: integer;
              begin
                for i := 1 to 8 do
                  go(1);
              end.`,
          },
        ],
        hint: 'Make the box `i: integer;` first. Then `for i := 1 to 8 do` and on the next line the command.',
        cards: ['forFive'],
      },
      {
        id: '5-2', title: 'The Counting Box',
        text: ['Look into the box `i` while it counts. Every time there is a new number inside.', '`downto` counts back: 5, 4, 3, 2, 1.'],
        sample: pas`
          var
            i: integer;
          begin
            for i := 5 downto 1 do
              writeln(i);
            writeln('Start!');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot counts like before a rocket start.', map: talkOnly, says: ['5', '4', '3', '2', '1', 'Start!'], uses: { downto: 1 } },
          {
            kind: 'change', task: 'The table of **7**: he says 7, 14, 21 and so on, up to **70**. Let him count: `i * 7`', map: talkOnly, says: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => String(i * 7)), uses: { for: 1, '*|+': 1 },
            answer: pas`
              var
                i: integer;
              begin
                for i := 1 to 10 do
                  writeln(i * 7);
              end.`,
            hint: 'The loop goes from 1 to 10. In the brackets of `writeln` stands `i * 7`.',
          },
          {
            kind: 'memory', task: 'He counts **3, 2, 1**, says **Go!** and drives to the flag.', map: road(5), says: ['3', '2', '1', 'Go!'], first: 'say', uses: { downto: 1 },
            answer: pas`
              var
                i: integer;
              begin
                for i := 3 downto 1 do
                  writeln(i);
                writeln('Go!');
                go(5);
              end.`,
          },
        ],
        hint: 'To say the number, write `writeln(i);` without quotes. To count back, write `downto`.',
        cards: ['down'],
      },
      {
        id: '5-3', title: 'Grab the Pins',
        text: ['`grab;` picks up the pin on the square where the robot stands.', 'Two commands in a loop? Put them into a packet: `begin … end;`'],
        sample: pas`
          var
            i: integer;
          begin
            for i := 1 to 5 do
            begin
              go(1);
              grab;
            end;
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot picks up five pins.', map: ['Sooooo'], uses: { for: 1 } },
          {
            kind: 'change', task: 'Now a pin lies on every **second** square. Grab them all!', map: ['S.o.o.o.o'], uses: { 'for|while|repeat': 1 },
            check: c => c.uses('grab') > 1 ? 'Write `grab` only one time. The loop does the rest.' : null,
            answer: pas`
              var
                i: integer;
              begin
                for i := 1 to 4 do
                begin
                  go(2);
                  grab;
                end;
              end.`,
          },
          {
            kind: 'memory', task: 'A staircase with **4 pins**! One round of the loop: go 1, turn right, go 1, turn left, grab.', map: ['S.', ' o.', '  o.', '   o.', '    o'], uses: { 'for|while|repeat': 1 },
            check: c => c.uses('grab') > 1 ? 'Write `grab` only one time. The loop does the rest.' : null,
            answer: pas`
              var
                i: integer;
              begin
                for i := 1 to 4 do
                begin
                  go(1);
                  turnRight;
                  go(1);
                  turnLeft;
                  grab;
                end;
              end.`,
          },
        ],
        hint: 'After `do` comes `begin`, then all the commands of one round, then `end;`',
        cards: ['grab'],
      },
      {
        id: '5-4', title: 'While There Is a Road',
        text: ['`canGo` asks: is there a road in front of me?', '`while canGo do` repeats the next command as long as the answer is yes.', 'With `for` **you** know how many times. With `while` the robot finds out by himself.'],
        sample: pas`
          begin
            while canGo do
              go(1);
            writeln('The end!');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The road is long or short, new every time. The robot always stops at the flag!', vary: [4, 7, 3, 6], map: v => road(v), says: ['The end!'], uses: { while: 1 } },
          {
            kind: 'change', task: 'The light is red, and nobody knows for how long. **While** it is red, he waits 1 second: `wait(1);` Then he drives to the flag.', vary: [3, 1, 2, 4], map: ['S.L.F'], lights: v => [...Array(v).fill('red'), 'green'], uses: { while: 1 },
            always: "It worked this time, but the light can be red longer. Ask again and again: `while light = 'red' do`",
            answer: pas`
              begin
                while light = 'red' do
                  wait(1);
                go(4);
              end.`,
            hint: "The question is `light = 'red'`. The command in the loop is `wait(1);` After the loop: `go(4);`",
          },
          {
            kind: 'memory', task: 'On every square lies a pin, and the road is new every time. **While** he can go: go and grab.', vary: [4, 6, 3, 5], map: v => ['S' + 'o'.repeat(v)], uses: { while: 1 },
            always: 'It worked this time, but the road is new every time. Do not count: ask `canGo`.',
            answer: pas`
              begin
                while canGo do
                begin
                  go(1);
                  grab;
                end;
              end.`,
          },
        ],
        hint: 'It goes like this: `while`, the question, `do`. Two commands in the loop need a packet: `begin … end;`',
        cards: ['whileGo', 'whileRed'],
      },
    ],
    project: {
      id: '5-p', title: 'Ten Pins',
      text: ['Oh no, a box of pins fell down! Ten pins lie on the road, and somebody can step on them.', 'Grab **all ten**. You do not need ten commands, you have loops now! At the end of the road he says **10 pins!**'],
      goals: ['He grabs all ten pins', 'He does it with a loop', 'He gets to the end and says: 10 pins!'],
      map: ['Sooooo', '     o', '     o', '     o', '     o', '     o..'], exit: [7, 5],
      answer: pas`
        var
          i: integer;
        begin
          for i := 1 to 5 do
          begin
            go(1);
            grab;
          end;
          turnRight;
          for i := 1 to 5 do
          begin
            go(1);
            grab;
          end;
          turnLeft;
          go(2);
          writeln('10 pins!');
        end.`,
      hints: ['The road has two rows with five pins each. One loop for every row, and between them he turns.', 'One round of the loop: `go(1);` and `grab;` in a packet. Five rounds, then `turnRight;` and the same loop again.', "After the last pin: `turnLeft;`, `go(2);` and `writeln('10 pins!');`"],
      check(c) {
        const w = c.world, all = !w.pins.size, loop = c.uses('for|while|repeat') > 0 && c.uses('grab') <= 4, ten = numbers(w.out).includes(10);
        return { goals: [all, loop && w.log.includes('grab'), w.atGoal && ten], tip: !w.log.includes('grab') ? 'The pins are still on the road. Pick them up: `grab;`' : !all ? pinsLeft(w.pins.size) : !loop ? 'He has all ten pins! Now write it shorter, with loops.' : w.atGoal && !ten ? "Now let him say it: `writeln('10 pins!');`" : null, robot: { pins: 10 } };
      },
    },
  },
  {
    n: 6, level: 'Explorer', title: 'Own Commands', about: 'Teach the robot new words', stop: 'Lamp Street', part: 'body', partName: 'Body',
    gift: 'The body is real now. In its drawers x, y and z the robot keeps everything he has learned.',
    lessons: [
      {
        id: '6-1', title: 'Teach a New Word',
        text: ['You can teach the robot a new command! Programmers call it a **procedure**.', 'Write it **above** the main `begin`: first its name, then what to do. Its `end;` has a semicolon.', 'After that you just say the name, and he does it all.'],
        sample: pas`
          procedure turnBack;
          begin
            turnLeft;
            turnLeft;
          end;
          begin
            go(2);
            grab;
            turnBack;
            go(4);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot learns the new word `turnBack`.', map: ['F.S.o'], uses: { turnback: 2 } },
          {
            kind: 'change', task: 'A pin on this side, a pin on that side. Grab both and come back to the flag. Use `turnBack` **two times**.', map: ['o.FS..o'], uses: { turnback: 3 },
            answer: pas`
              procedure turnBack;
              begin
                turnLeft;
                turnLeft;
              end;
              begin
                go(3);
                grab;
                turnBack;
                go(6);
                grab;
                turnBack;
                go(2);
              end.`,
            hint: 'The way: 3 steps, grab, turn back, 6 steps, grab, turn back, 2 steps to the flag.',
          },
          {
            kind: 'memory', task: 'Teach him the word `stair`: go 1, turn right, go 1, turn left. Then say `stair` **3 times**.', map: ['S.', ' ..', '  ..', '   F'], uses: { procedure: 1, stair: 2 },
            answer: pas`
              procedure stair;
              begin
                go(1);
                turnRight;
                go(1);
                turnLeft;
              end;
              begin
                stair;
                stair;
                stair;
              end.`,
          },
        ],
        hint: 'First `procedure`, the name and a semicolon. Then `begin`, the commands, `end;` And below it the main program.',
        cards: ['proc', 'call'],
      },
      {
        id: '6-2', title: 'A Command with a Number',
        text: ['`go(3)` has a number in brackets. Your own command can have one too.', '`procedure side(n: integer);` makes a box `n` for this number. `side(4)` puts 4 into the box.'],
        sample: pas`
          procedure side(n: integer);
          begin
            go(n);
            turnRight;
          end;
          begin
            side(4);
            side(2);
            side(4);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. One `side` is: drive and turn right.', map: snail([4, 2, 4]), uses: { side: 2 } },
          {
            kind: 'change', task: 'A snail! Its sides are **5, 4, 5, 2** and **3** steps long.', map: snail([5, 4, 5, 2, 3]), uses: { side: 2 },
            answer: pas`
              procedure side(n: integer);
              begin
                go(n);
                turnRight;
              end;
              begin
                side(5);
                side(4);
                side(5);
                side(2);
                side(3);
              end.`,
          },
          {
            kind: 'memory', task: 'Now a **word** in the brackets. Teach him `hello(name: string)`. Then he says **Hello, Max** and **Hello, Ann**.', map: talkOnly, says: ['Hello, Max', 'Hello, Ann'], uses: { procedure: 1, hello: 3 },
            answer: pas`
              procedure hello(name: string);
              begin
                writeln('Hello, ', name);
              end;
              begin
                hello('Max');
                hello('Ann');
              end.`,
          },
        ],
        hint: 'The box stands in the brackets of the first line: `(n: integer)` for a number, `(name: string)` for a word.',
        cards: ['procNum'],
      },
      {
        id: '6-3', title: 'Light the Lamps',
        text: ['`press;` pushes the button right in front of the robot.', 'The lamps stand beside the road. So he turns to the lamp, presses and turns back.', 'He will do it again and again. That is a good reason for a new word: `fixLamp`!'],
        sample: pas`
          procedure fixLamp;
          begin
            turnLeft;
            press;
            turnRight;
          end;
          begin
            go(2);
            fixLamp;
            go(2);
            fixLamp;
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot repairs two lamps.', map: ['  l l', 'S...F'], uses: { fixlamp: 2 } },
          {
            kind: 'change', task: 'Three lamps, and now they stand on the **right** side. Change your command `fixLamp`!', map: ['S.....F', '  l l l'], uses: { fixlamp: 2 },
            answer: pas`
              procedure fixLamp;
              begin
                turnRight;
                press;
                turnLeft;
              end;
              begin
                go(2);
                fixLamp;
                go(2);
                fixLamp;
                go(2);
                fixLamp;
              end.`,
            hint: 'Turn to the lamp first: `turnRight;` Then `press;` Then back: `turnLeft;`',
          },
          {
            kind: 'memory', task: '**Five** lamps in a row, on the left side. Put `go(1);` and `fixLamp;` into a loop.', map: [' lllll', 'S....F'], uses: { fixlamp: 2, 'for|while|repeat': 1 },
            answer: pas`
              var
                i: integer;
              procedure fixLamp;
              begin
                turnLeft;
                press;
                turnRight;
              end;
              begin
                for i := 1 to 5 do
                begin
                  go(1);
                  fixLamp;
                end;
              end.`,
          },
        ],
        hint: 'One lamp: turn to it, `press;` and turn back. This is `fixLamp`. The box `i` stands above the procedure.',
        cards: ['press'],
      },
      {
        id: '6-4', title: 'Ask a Function',
        text: ['A **function** is a command that gives an answer, like `random` or `canGo`.', '`function twice(n: integer): integer;` gets a number and gives a number back.', 'Put the answer into its name: `twice := n * 2;`'],
        sample: pas`
          function twice(n: integer): integer;
          begin
            twice := n * 2;
          end;
          begin
            writeln(twice(4));
            go(twice(3));
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot asks your function, then he talks and drives.', map: road(6), says: ['8'], uses: { function: 1, twice: 3 } },
          {
            kind: 'change', task: 'Teach him `bigger(a, b)`: it gives the bigger number of the two. Then he says `bigger(3, 8)` and `bigger(20, 5)`.', map: talkOnly, says: ['8', '20'], uses: { function: 1, bigger: 4 },
            answer: pas`
              function bigger(a, b: integer): integer;
              begin
                if a > b then
                  bigger := a
                else
                  bigger := b;
              end;
              begin
                writeln(bigger(3, 8));
                writeln(bigger(20, 5));
              end.`,
            hint: 'The first line is `function bigger(a, b: integer): integer;` Inside it asks `if a > b then`.',
          },
          {
            kind: 'memory', task: 'Teach him `square`: a number times itself. Then he says `square(5)` and `square(12)`.', map: talkOnly, says: ['25', '144'], uses: { function: 1, square: 4 },
            answer: pas`
              function square(n: integer): integer;
              begin
                square := n * n;
              end;
              begin
                writeln(square(5));
                writeln(square(12));
              end.`,
          },
        ],
        hint: 'A function has two kinds in the first line: for the box in brackets and for the answer at the end.',
        cards: ['func', 'answerIn'],
      },
    ],
    project: {
      id: '6-p', title: 'Fix the Lamps',
      text: ['It is dark on Lamp Street. Eight lamps do not shine, always two together: one on the left, one on the right.', 'Teach the robot **your own command** that lights both lamps next to him. Then he drives down the street and lights them all.'],
      goals: ['He has his own command: a procedure', 'All eight lamps shine', 'He gets to the end of the road'],
      map: ['  l l l l', 'S.........', '  l l l l'], exit: [9, 1],
      answer: pas`
        var
          i: integer;
        procedure fixLamps;
        begin
          turnLeft;
          press;
          turnRight;
          turnRight;
          press;
          turnLeft;
        end;
        begin
          for i := 1 to 4 do
          begin
            go(2);
            fixLamps;
          end;
          go(1);
        end.`,
      hints: ['Two lamps, one on each side: turn left, press, turn right two times, press, turn left. This is your own command.', 'Every 2 steps there are two lamps. So one round of the loop is `go(2);` and your command. Four rounds!', 'After the last lamps there is one more step to the end: `go(1);`'],
      check(c) {
        const w = c.world, own = c.uses('procedure') > 0 && c.uses('press') <= 4, n = w.lamps.size - w.dark;
        return { goals: [own, !w.dark, w.atGoal], tip: !w.log.includes('press') ? 'The lamps are dark. Turn to a lamp and push its button: `press;`' : w.dark ? `${n} of 8 lamps shine. ${n ? 'The others are still dark.' : 'Look: is he in front of the lamp when he presses?'}` : !own ? 'All the lamps shine! Now teach him one command for two lamps: a `procedure`.' : null, robot: {} };
      },
    },
  },
  {
    n: 7, level: 'Master', title: 'Lists and Words', about: 'Many boxes in a row, secret messages', stop: 'Radio Tower', part: 'antenna', partName: 'Antenna',
    gift: 'The antenna is real now. The robot hears signals from far away and understands them.',
    lessons: [
      {
        id: '7-1', title: 'Letters in a Word',
        text: ['A word is a row of letters, and every letter has a number.', '`name[1]` is the first letter. `length(name)` says how many letters there are.'],
        sample: pas`
          var
            name: string;
          begin
            writeln('Your name?');
            readln(name);
            writeln('First letter: ', name[1]);
            writeln('Letters: ', length(name));
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. Then tell the robot your name.', map: talkOnly, answers: () => ['Robot'], check: table([['Max', 'First letter: M'], ['Max', 'Letters: 3'], ['Olivia', 'First letter: O'], ['Olivia', 'Letters: 6']]) },
          {
            kind: 'change', task: 'Now he says the **last** letter: **Last letter: …** Its number is the same as the length of the word.', map: talkOnly, answers: () => ['Robot'], check: table([['Max', 'Last letter: x'], ['Olivia', 'Last letter: a']]),
            answer: pas`
              var
                name: string;
              begin
                writeln('Your name?');
                readln(name);
                writeln('Last letter: ', name[length(name)]);
              end.`,
            hint: 'The number of the last letter is `length(name)`. So the last letter is `name[length(name)]`.',
          },
          {
            kind: 'memory', task: 'The robot asks for a **word** and listens. More than **5** letters: he says **Long!** Or else he says **Short!**', map: talkOnly, answers: () => ['banana'], check: table([['banana', 'Long!', 'Short!'], ['cat', 'Short!', 'Long!'], ['apple', 'Short!', 'Long!']]),
            answer: pas`
              var
                s: string;
              begin
                writeln('Say a word!');
                readln(s);
                if length(s) > 5 then
                  writeln('Long!')
                else
                  writeln('Short!');
              end.`,
          },
        ],
        hint: '`length(s)` is a number, so you can ask: `if length(s) > 5 then`',
        cards: ['firstLetter', 'len'],
      },
      {
        id: '7-2', title: 'Letter by Letter',
        text: ['The loop `for i := 1 to length(s) do` goes from the first letter to the last one. `s[i]` is the letter number `i`.', '`write` talks like `writeln`, but the next words stay on the same line.'],
        sample: pas`
          var
            s: string;
            i: integer;
          begin
            s := 'STOP';
            for i := 1 to length(s) do
              writeln(s[i]);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot spells a word.', map: talkOnly, says: ['S', 'T', 'O', 'P'], uses: { for: 1, length: 1 } },
          {
            kind: 'change', task: 'Now from the **last** letter to the **first**, and all on one line. Use `downto` and `write`. What word is it?', map: talkOnly, says: ['POTS'], uses: { downto: 1, write: 1 },
            check: c => /'pots'/i.test(c.src) ? 'The box holds the word STOP. The loop turns it around!' : null,
            answer: pas`
              var
                s: string;
                i: integer;
              begin
                s := 'STOP';
                for i := length(s) downto 1 do
                  write(s[i]);
              end.`,
            hint: 'Start at the last letter: `for i := length(s) downto 1 do`',
          },
          {
            kind: 'memory', task: 'The robot asks for a **word** and says it **backwards**, on one line.', map: talkOnly, answers: () => ['robot'], check: table([['robot', 'tobor'], ['lamp', 'pmal']]),
            answer: pas`
              var
                s: string;
                i: integer;
              begin
                writeln('Say a word!');
                readln(s);
                for i := length(s) downto 1 do
                  write(s[i]);
              end.`,
          },
        ],
        hint: 'You need two boxes: `s` for the word and `i` for counting. The loop goes from `length(s)` down to 1.',
        cards: ['back'],
      },
      {
        id: '7-3', title: 'A Row of Boxes',
        text: ['An `array` is a row of boxes with one name. Every box has a number.', '`way: array[1..3] of integer;` makes three number boxes: `way[1]`, `way[2]` and `way[3]`.', 'A loop can open all of them, one after another: `way[i]`'],
        sample: pas`
          var
            way: array[1..3] of integer;
            i: integer;
          begin
            way[1] := 4;
            way[2] := 2;
            way[3] := 4;
            for i := 1 to 3 do
            begin
              go(way[i]);
              turnRight;
            end;
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The boxes remember the whole way.', map: snail([4, 2, 4]), uses: { array: 1, way: 5 } },
          {
            kind: 'change', task: 'The snail again! **5** sides: 5, 4, 5, 2 and 3 steps. Make five boxes.', map: snail([5, 4, 5, 2, 3]), uses: { array: 1, way: 7 },
            answer: pas`
              var
                way: array[1..5] of integer;
                i: integer;
              begin
                way[1] := 5;
                way[2] := 4;
                way[3] := 5;
                way[4] := 2;
                way[5] := 3;
                for i := 1 to 5 do
                begin
                  go(way[i]);
                  turnRight;
                end;
              end.`,
          },
          {
            kind: 'memory', task: 'Three friends live in a row of boxes: **Max**, **Ann** and **Leo**. The robot says **Hi, …** to everyone, with a loop.', map: talkOnly, says: ['Hi, Max', 'Hi, Ann', 'Hi, Leo'], uses: { array: 1, 'for|while|repeat': 1 },
            check: c => c.uses('writeln') > 1 && c.lines.length === 3 ? 'Write `writeln` only one time. The loop opens the boxes.' : null,
            answer: pas`
              var
                pal: array[1..3] of string;
                i: integer;
              begin
                pal[1] := 'Max';
                pal[2] := 'Ann';
                pal[3] := 'Leo';
                for i := 1 to 3 do
                  writeln('Hi, ', pal[i]);
              end.`,
          },
        ],
        hint: 'First make the row: `array[1..3] of`, then the kind. Then fill every box. Then the loop from 1 to the last number.',
        cards: ['row', 'fillThird'],
      },
      {
        id: '7-4', title: 'The Growing Box',
        text: ['`sum := sum + i;` means: take the old number, add `i` and put it back. The box grows!', 'Before the loop we put 0 into the box. Then it starts clean.'],
        sample: pas`
          var
            i: integer;
            sum: integer;
          begin
            sum := 0;
            for i := 1 to 10 do
              sum := sum + i;
            writeln('Together: ', sum);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot adds 1 + 2 + 3 and so on, up to 10.', map: talkOnly, says: ['Together: 55'], uses: { for: 1, sum: 5 } },
          {
            kind: 'change', task: 'Add **all** numbers from 1 to **100**. Try to guess the answer before you press Run!', map: talkOnly, uses: { for: 1 },
            check: c => c.hasNum(5050) || /'[^'\n]*5050/.test(c.src) ? 'The answer is right, but the robot must count it.' : numbers(c.out).includes(5050) ? null : `Not ${numbers(c.out).pop() ?? 'yet'}. The loop goes from 1 to 100, and the box starts with 0.`,
            answer: pas`
              var
                i: integer;
                sum: integer;
              begin
                sum := 0;
                for i := 1 to 100 do
                  sum := sum + i;
                writeln('Together: ', sum);
              end.`,
          },
          {
            kind: 'memory', task: "Words can grow too! Start with an empty box: `line := '';` In a loop add a star `'*'` to it, **8** times. Then he says the line.", map: talkOnly, says: ['********'], uses: { 'for|while|repeat': 1, '+': 1 },
            answer: pas`
              var
                line: string;
                i: integer;
              begin
                line := '';
                for i := 1 to 8 do
                  line := line + '*';
                writeln(line);
              end.`,
          },
        ],
        hint: 'Three steps: the box is empty, the loop adds to it, and after the loop he says it.',
        cards: ['grow'],
      },
    ],
    project: {
      id: '7-p', title: 'Secret Signal',
      text: ['The radio tower sends a secret message: **four words**. But the last word comes first!', 'Every time you write `signal`, the robot hears the next word. Keep all the words in a row of boxes. Then say them in the right order, on **one line**.', 'The gate opens for the right message. Then drive to the end of the road.'],
      goals: ['He hears all four words', 'He says the message in the right order', 'He drives through the gate to the end'],
      vary: ['COME TO THE WINDOW', 'THE MAZE IS NEAR', 'ROBOTS CAN FLY HIGH', 'WE WAIT FOR YOU'], signal: v => v.split(' ').reverse(), secret: v => v,
      map: ['S...G..'], exit: [6, 0],
      answer: pas`
        var
          words: array[1..4] of string;
          i: integer;
        begin
          for i := 1 to 4 do
            words[i] := signal;
          for i := 4 downto 1 do
            write(words[i], ' ');
          writeln;
          go(6);
        end.`,
      hints: ['You need a row of 4 boxes for words, and two loops. The first loop listens, the second loop talks.', 'The first loop: `words[i] := signal;` The second loop goes back: `for i := 4 downto 1 do`', "On one line, with a space after every word: `write(words[i], ' ');` After the loop: `writeln;`"],
      check(c) {
        const w = c.world, all = this.vary.map(v => ({ v, ...c.runOn(v) })), lost = all.find(t => t.error || !t.world.open), end = all.find(t => t.error || t.world.stop || !t.world.atGoal);
        if (lost || end) c.worst = (lost || end).v;
        const heard = w.sent >= 4, first = (w.level.signal || [])[0], wrong = first && w.lines.some(l => plain(l).startsWith(plain(first)));
        return { goals: [heard, !lost, !end], tip: !heard ? 'The tower sends four words. Listen four times: `words[i] := signal;`' : !w.open ? (wrong ? 'He says the words, but the last word is still the first one. Go back through the boxes: `downto`' : 'Now he says all four words on one line, with a space between them.') : lost || (end && w.atGoal) ? 'It worked this time, but the message is new every time. Say the words from the boxes.' : null, robot: { message: w.level.secret } };
      },
    },
  },
  {
    n: 8, level: 'Master', title: 'Long Memory', about: 'Remember things until tomorrow', stop: 'Logbook', part: 'battery', partName: 'Battery',
    gift: 'The battery is real now. The robot remembers everything, even when he sleeps.',
    lessons: [
      {
        id: '8-1', title: 'A Box with Drawers',
        text: ['A `record` is a box with drawers. Every drawer has a name and its own kind.', 'First draw the plan in the `type` part. Then make a box with this plan in the `var` part.', '`pal.name` opens the drawer `name` of the box `pal`.'],
        sample: pas`
          type
            TPal = record
              name: string;
              age: integer;
            end;
          var
            pal: TPal;
          begin
            pal.name := 'Beep';
            pal.age := 2;
            writeln(pal.name, ' is ', pal.age);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. One box keeps a word and a number together.', map: talkOnly, says: ['Beep is 2'], uses: { record: 1, pal: 5 } },
          {
            kind: 'change', task: 'Add one more drawer: `food`, for words. Then he says two lines: **Beep is 2** and **Beep likes pizza**', map: talkOnly, says: ['Beep is 2', 'Beep likes pizza'], uses: { record: 1, food: 3 },
            answer: pas`
              type
                TPal = record
                  name: string;
                  age: integer;
                  food: string;
                end;
              var
                pal: TPal;
              begin
                pal.name := 'Beep';
                pal.age := 2;
                pal.food := 'pizza';
                writeln(pal.name, ' is ', pal.age);
                writeln(pal.name, ' likes ', pal.food);
              end.`,
            hint: 'A new drawer needs three things: a line in the plan, `pal.food := \'pizza\';` and a place in `writeln`.',
          },
          {
            kind: 'memory', task: 'A plan `TPin` with two drawers: `color` for words and `size` for a number. Make a box `pin`, fill it and say: **red pin, size 5**', map: talkOnly, says: ['red pin, size 5'], uses: { record: 1, color: 3, size: 3 },
            answer: pas`
              type
                TPin = record
                  color: string;
                  size: integer;
                end;
              var
                pin: TPin;
              begin
                pin.color := 'red';
                pin.size := 5;
                writeln(pin.color, ' pin, size ', pin.size);
              end.`,
          },
        ],
        hint: 'The plan: `TPin = record`, the drawers, `end;` Then the box: `pin: TPin;` Then fill the drawers with a dot.',
        cards: ['drawer'],
      },
      {
        id: '8-2', title: 'Write It Down',
        text: ['Boxes forget everything when the program ends. A **file** remembers, even tomorrow.', '`f: text;` is a box for a file. `assign` gives it a name, `rewrite` opens a clean page, `close` shuts the book.', "`writeln(f, 'Day 1')` writes into the file. The robot does not say it aloud."],
        sample: pas`
          var
            f: text;
          begin
            assign(f, 'trip.txt');
            rewrite(f);
            writeln(f, 'Day 1');
            writeln(f, 'I saw a gate.');
            close(f);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot writes two lines into his logbook.', map: talkOnly, book: true, disk: true, file: ['trip.txt', ['Day 1', 'I saw a gate.']] },
          {
            kind: 'change', task: 'A new file: `colors.txt`. Write three lines into it: **red**, **green** and **blue**.', map: talkOnly, book: true, file: ['colors.txt', ['red', 'green', 'blue']],
            answer: pas`
              var
                f: text;
              begin
                assign(f, 'colors.txt');
                rewrite(f);
                writeln(f, 'red');
                writeln(f, 'green');
                writeln(f, 'blue');
                close(f);
              end.`,
          },
          {
            kind: 'memory', task: 'The robot asks **Your name?**, listens and writes your name into the file `pilot.txt`.', map: talkOnly, book: true, answers: () => ['Sam'],
            check: c => c.world.files['pilot.txt'] === undefined ? 'There is no file `pilot.txt` yet. Write the name into it.' : ['Olive', 'Tom'].every(n => plain(c.run([n]).world.files['pilot.txt']) === plain(n)) ? null : 'In the file must stand just the name from the box: `writeln(f, name);`',
            answer: pas`
              var
                f: text;
                name: string;
              begin
                writeln('Your name?');
                readln(name);
                assign(f, 'pilot.txt');
                rewrite(f);
                writeln(f, name);
                close(f);
              end.`,
          },
        ],
        hint: 'Always the same four steps: `assign`, `rewrite`, `writeln(f, …)` and `close`.',
        cards: ['fileBox', 'nameFile', 'openNew', 'writeFile', 'shutFile'],
      },
      {
        id: '8-3', title: 'Read It Again',
        text: ['`reset` opens a file to read. `readln(f, line)` takes the next line out of it.', '`eof(f)` asks: is this the end of the file?', 'So `while not eof(f) do` reads line by line, to the end.'],
        sample: pas`
          var
            f: text;
            line: string;
          begin
            assign(f, 'trip.txt');
            reset(f);
            while not eof(f) do
            begin
              readln(f, line);
              writeln(line);
            end;
            close(f);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The robot reads what you wrote in the last lesson. He did not forget it!', map: talkOnly, book: true, disk: true, files: { 'trip.txt': 'Day 1\nI saw a gate.\n' }, check: c => reads(c, ['one', 'two', 'three']) || reads(c, ['a b', 'c']) },
          {
            kind: 'change', task: 'He does not say the lines, he **counts** them. At the end he says: **Lines: …** and the number.', map: talkOnly, book: true, disk: true, files: { 'trip.txt': 'Day 1\nI saw a gate.\n' },
            check(c) {
              const n = k => numbers(c.run([], undefined, { files: { 'trip.txt': 'x\n'.repeat(k) } }).world.out).pop();
              return n(3) === 3 && n(5) === 5 ? null : 'Make a box `n`. Before the loop put 0 into it. In the loop: `n := n + 1;`';
            },
            answer: pas`
              var
                f: text;
                line: string;
                n: integer;
              begin
                n := 0;
                assign(f, 'trip.txt');
                reset(f);
                while not eof(f) do
                begin
                  readln(f, line);
                  n := n + 1;
                end;
                close(f);
                writeln('Lines: ', n);
              end.`,
            hint: 'It is the growing box from the last chapter: `n := 0;` before the loop and `n := n + 1;` in the loop.',
          },
          {
            kind: 'memory', task: 'The way is written in the file `way.txt`, in every line a number. Read a **number**, drive so far and turn right. Then the next one, to the end of the file.', vary: ['4 2 4', '5 4 5 2 3', '3 3 3', '6 2 3'], map: v => snail(v.split(' ').map(Number)), book: true, files: v => ({ 'way.txt': v.split(' ').join('\n') + '\n' }), uses: { eof: 1 },
            always: 'It worked this time, but the file is new every time. Read the numbers from the file.',
            answer: pas`
              var
                f: text;
                n: integer;
              begin
                assign(f, 'way.txt');
                reset(f);
                while not eof(f) do
                begin
                  readln(f, n);
                  go(n);
                  turnRight;
                end;
                close(f);
              end.`,
            hint: 'The file gives a number, so the box is `n: integer;` In the loop: `readln(f, n);`, `go(n);` and `turnRight;`',
          },
        ],
        hint: 'The steps: `assign`, `reset`, the loop `while not eof(f) do` with `readln(f, line)`, and `close`.',
        cards: ['openRead', 'readLine', 'notEnd'],
      },
      {
        id: '8-4', title: 'One More Line',
        text: ['`rewrite` throws the old page away. `append` keeps it and adds new lines at the end.', 'So a diary can grow, day after day.'],
        sample: pas`
          var
            f: text;
          begin
            assign(f, 'trip.txt');
            append(f);
            writeln(f, 'Day 2');
            close(f);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The old lines stay, and a new line comes under them.', map: talkOnly, book: true, files: { 'trip.txt': 'Day 1\nI saw a gate.\n' }, file: ['trip.txt', ['Day 1', 'I saw a gate.', 'Day 2']], check: c => stillThere(c, 'trip.txt', 'Day 1') },
          {
            kind: 'change', task: 'The robot asks **What did you do today?**, listens and adds your answer to the file `trip.txt`.', map: talkOnly, book: true, disk: true, files: { 'trip.txt': 'Day 1\nI saw a gate.\nDay 2\n' }, answers: () => ['I played chess'],
            check(c) {
              const old = 'Day 1\nfun\n', t = plain(c.run(['I had soup'], undefined, { files: { 'trip.txt': old } }).world.files['trip.txt'] || '');
              return !c.world.heard.length ? 'The robot must ask you and listen: `readln(s);`' : !t.startsWith('day 1 fun') ? 'The old lines are gone! Open the file with `append`, not with `rewrite`.' : t === 'day 1 fun i had soup' ? null : 'Your answer must stand in the last line of the file: `writeln(f, s);`';
            },
            answer: pas`
              var
                f: text;
                s: string;
              begin
                writeln('What did you do today?');
                readln(s);
                assign(f, 'trip.txt');
                append(f);
                writeln(f, s);
                close(f);
              end.`,
          },
          {
            kind: 'memory', task: 'In the file `numbers.txt` stands only the number 0. Add the numbers from **1** to **5**, every number on its own line. Use a loop!', map: talkOnly, book: true, files: { 'numbers.txt': '0\n' }, file: ['numbers.txt', ['0', '1', '2', '3', '4', '5']], check: c => stillThere(c, 'numbers.txt', '0'), uses: { 'for|while|repeat': 1 },
            answer: pas`
              var
                f: text;
                i: integer;
              begin
                assign(f, 'numbers.txt');
                append(f);
                for i := 1 to 5 do
                  writeln(f, i);
                close(f);
              end.`,
          },
        ],
        hint: 'The steps: `assign`, `append`, `writeln(f, …)` and `close`.',
        cards: ['addEnd'],
      },
    ],
    project: {
      id: '8-p', title: 'Trip Diary',
      text: ['Every traveller has a diary. The robot wants one too!', 'He drives past **three things**. `look` tells him what stands beside him. He writes each thing into the file `trip.txt`.', 'Then he opens the file again and reads the whole diary aloud. After that he drives to the end of the road.'],
      goals: ['He writes all three things into trip.txt', 'He reads the diary aloud', 'He gets to the end of the road'],
      vary: ['flower dice leaf', 'coin candy flower', 'button leaf dice', 'candy coin button'], things: v => v.split(' '), files: {}, book: 'road',
      map: ['  t t t', 'S.......'], exit: [7, 1],
      answer: pas`
        var
          f: text;
          i: integer;
          line: string;
        begin
          assign(f, 'trip.txt');
          rewrite(f);
          for i := 1 to 3 do
          begin
            go(2);
            writeln(f, look);
          end;
          close(f);
          reset(f);
          while not eof(f) do
          begin
            readln(f, line);
            writeln(line);
          end;
          close(f);
          go(1);
        end.`,
      hints: ['First write, then read. Writing: `assign`, `rewrite`, a loop with three rounds, `close`.', 'A thing stands at every second square. One round: `go(2);` and `writeln(f, look);`', 'Then read it like in lesson 3: `reset`, `while not eof(f) do`, `readln`, `writeln`, `close`. At the end `go(1);`'],
      check(c) {
        const w = c.world, good = (t, v) => plain(t.files['trip.txt'] || '') === v, aloud = (t, v) => ` ${plain(t.out)} `.includes(` ${v} `), all = this.vary.map(v => ({ v, ...c.runOn(v) })), lost = all.find(t => t.error || t.world.stop || !t.world.atGoal || !good(t.world, t.v) || !aloud(t.world, t.v)), v = w.level.v, reading = c.uses('reset') > 0;
        if (lost) c.worst = lost.v;
        return { goals: [good(w, v), reading && aloud(w, v), !lost && w.atGoal], tip: w.files['trip.txt'] === undefined ? 'There is no file `trip.txt` yet. Open it with `assign` and `rewrite`.' : !good(w, v) ? `In the file stands now: ${plain(w.files['trip.txt']) || 'nothing'}. It must be: ${v}` : !reading || !aloud(w, v) ? 'The diary is written! Now open it again with `reset` and read every line aloud.' : lost && w.atGoal ? 'It worked this time, but the things are new every time. Write what `look` says.' : null, robot: { diary: v } };
      },
    },
  },
  {
    n: 9, level: 'Pro', title: 'Graphics and Keys', about: 'Draw, move, steer with the keyboard', stop: 'The Maze', part: 'screen', partName: 'Screen',
    gift: 'The screen is real now. The robot can show you his heart!',
    lessons: [
      {
        id: '9-1', title: 'Dots of Light',
        text: ['Here is a big screen: 12 dots in a row, and 8 rows.', "`color('red');` takes a colour. `pixel(5, 3);` lights up the dot number 5 in row 3.", 'The colours are red, orange, yellow, green, blue, purple, pink and white.'],
        sample: pas`
          begin
            color('yellow');
            pixel(5, 3);
            pixel(8, 3);
            color('red');
            pixel(6, 6);
            pixel(7, 6);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The dots with a ring are waiting for their light.', map: ['S'], screen: true, picture: ['', '', '....y..y....', '', '', '.....rr.....'] },
          {
            kind: 'change', task: 'A big smile! Light up **all** the dots with a ring. Count across first, then down.', map: ['S'], screen: true, picture: ['', '...b....b...', '', '', '...r....r...', '....rrrr....'],
            answer: pas`
              begin
                color('blue');
                pixel(4, 2);
                pixel(9, 2);
                color('red');
                pixel(4, 5);
                pixel(9, 5);
                pixel(5, 6);
                pixel(6, 6);
                pixel(7, 6);
                pixel(8, 6);
              end.`,
            hint: 'The numbers stand on the frame. The first number goes across, the second one goes down.',
          },
          {
            kind: 'memory', task: 'A traffic light! All three dots stand in column **6**: **red** in row 2, **yellow** in row 4, **green** in row 6.', map: ['S'], screen: true, picture: ['', '.....r', '', '.....y', '', '.....g'],
            answer: pas`
              begin
                color('red');
                pixel(6, 2);
                color('yellow');
                pixel(6, 4);
                color('green');
                pixel(6, 6);
              end.`,
          },
        ],
        hint: 'First the colour, then the dots: `color(\'red\');` and `pixel(6, 2);`',
        cards: ['colorGreen', 'pixel'],
      },
      {
        id: '9-2', title: 'A Loop in a Loop',
        text: ['One loop draws a line: `for x := 2 to 8 do pixel(x, 4);`', 'A loop **in** a loop draws a block: for every row `y` it draws all the dots `x`.', 'Two boxes of one kind fit into one line: `x, y: integer;`'],
        sample: pas`
          var
            x, y: integer;
          begin
            color('blue');
            for y := 3 to 6 do
              for x := 2 to 8 do
                pixel(x, y);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. Watch: he draws row after row.', map: ['S'], screen: true, picture: ['', '', ...Array(4).fill('.bbbbbbb....')], uses: { for: 2 } },
          {
            kind: 'change', task: 'Sky and grass! Rows **1 to 5** are **blue**, rows **6 to 8** are **green**, and every row has all 12 dots.', map: ['S'], screen: true, picture: [...Array(5).fill('b'.repeat(12)), ...Array(3).fill('g'.repeat(12))], uses: { for: 3 },
            answer: pas`
              var
                x, y: integer;
              begin
                color('blue');
                for y := 1 to 5 do
                  for x := 1 to 12 do
                    pixel(x, y);
                color('green');
                for y := 6 to 8 do
                  for x := 1 to 12 do
                    pixel(x, y);
              end.`,
            hint: 'Two blocks: first blue with `for y := 1 to 5 do`, then green with `for y := 6 to 8 do`. In both of them `x` goes from 1 to 12.',
          },
          {
            kind: 'memory', task: 'Paint the **whole** screen **orange**: 12 dots across, 8 rows down.', map: ['S'], screen: true, picture: Array(8).fill('o'.repeat(12)), uses: { for: 2 },
            answer: pas`
              var
                x, y: integer;
              begin
                color('orange');
                for y := 1 to 8 do
                  for x := 1 to 12 do
                    pixel(x, y);
              end.`,
          },
        ],
        hint: 'First `for y`, then on the next line `for x`, then `pixel(x, y);`',
        cards: ['twoBoxes'],
      },
      {
        id: '9-3', title: 'The Robot Hears Keys',
        text: ['`readKey` waits until you press a key. One letter lives in a `char` box.', "`repeat … until k = 'q';` does everything between them again and again, until you press q.", 'So **you** steer the robot while the program runs!'],
        sample: pas`
          var
            k: char;
          begin
            repeat
              k := readKey;
              if k = 'w' then go(1);
              if k = 'd' then turnRight;
            until k = 'q';
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. Steer the robot to the flag: **w** drives, **d** turns right. Then stop the program with **q**.', map: ['S...', '   .', '   F'], keys: true, answers: () => [...'wwwdwwq'], check: c => steers(c, { w: 'go', d: 1 }) },
          {
            kind: 'change', task: 'Now the road turns both ways. Add the key **a** for `turnLeft`. Then steer to the flag and press **q**.', map: ['S..', '  .', '  ...F'], keys: true, answers: () => [...'wwdwwawwwq'], check: c => steers(c, { w: 'go', d: 1, a: -1 }),
            answer: pas`
              var
                k: char;
              begin
                repeat
                  k := readKey;
                  if k = 'w' then go(1);
                  if k = 'a' then turnLeft;
                  if k = 'd' then turnRight;
                until k = 'q';
              end.`,
          },
          {
            kind: 'memory', task: '**w** drives, and on **b** the robot says **Beep!** The key **q** stops the program. Beep once, then go to the flag!', map: road(4), keys: true, answers: () => [...'bwwwwq'], check: c => steers(c, { w: 'go' }) || (said(c.run(['b', 'q']).world, 'Beep') ? said(c.world, 'Beep') ? null : 'It works! Now press **b** once, too.' : 'On the key b he says: **Beep!**'),
            answer: pas`
              var
                k: char;
              begin
                repeat
                  k := readKey;
                  if k = 'w' then go(1);
                  if k = 'b' then writeln('Beep!');
                until k = 'q';
              end.`,
          },
        ],
        hint: "The loop starts with `repeat`. In it: `k := readKey;` and a question for every key. The last line is `until k = 'q';`",
        cards: ['charBox', 'key', 'untilQ'],
      },
      {
        id: '9-4', title: 'Which Key?',
        text: ['Many `if`s in a row are hard to read. `case k of` looks into the box `k` and does only the line with the right letter.', 'After the last line, `case` needs its own `end;`'],
        sample: pas`
          var
            k: char;
          begin
            repeat
              k := readKey;
              case k of
                'w': go(1);
                'a': turnLeft;
                'd': turnRight;
              end;
            until k = 'q';
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program: a real remote control. Steer to the flag, then press **q**.', map: ['  ..F', '  .', 'S..'], keys: true, answers: () => [...'wwawwdwwq'], check: c => steers(c, { w: 'go', d: 1, a: -1 }), uses: { case: 1 } },
          {
            kind: 'change', task: '**Three pins** lie on the way. Add the key **g** for `grab`. Take all the pins, go to the flag and press **q**.', map: ['S.o', '  .', '  o.oF'], keys: true, answers: () => [...'wwgdwwgawwgwq'], check: c => steers(c, { w: 'go', d: 1, a: -1, g: 'grab' }), uses: { case: 1 },
            answer: pas`
              var
                k: char;
              begin
                repeat
                  k := readKey;
                  case k of
                    'w': go(1);
                    'a': turnLeft;
                    'd': turnRight;
                    'g': grab;
                  end;
                until k = 'q';
              end.`,
          },
          {
            kind: 'memory', task: 'The remote control from memory: **w**, **a**, **d**, and a new key **b**: he says **Beep!** Steer him to the flag, then press **q**.', map: ['S.', ' .', ' ...', '   .', '   F'], keys: true, answers: () => [...'wdwwawwdwwq'], check: c => steers(c, { w: 'go', d: 1, a: -1 }) || (said(c.run(['b', 'q']).world, 'Beep') ? null : 'On the key b he says: **Beep!**'), uses: { case: 1 },
            answer: pas`
              var
                k: char;
              begin
                repeat
                  k := readKey;
                  case k of
                    'w': go(1);
                    'a': turnLeft;
                    'd': turnRight;
                    'b': writeln('Beep!');
                  end;
                until k = 'q';
              end.`,
          },
        ],
        hint: "In the loop: `k := readKey;`, then `case k of`, a line for every key like `'w': go(1);`, and `end;`",
        cards: ['caseK', 'caseW'],
      },
    ],
    project: {
      id: '9-p', title: 'Your Own Game',
      text: ['The robot is lost in a maze, and the maze is new every time. Only you can bring him out!', 'Make a game: **w** drives one step, **a** and **d** turn, **q** ends the game. He must **never** hit a wall, so ask `canGo` before every step.', 'At the end he says how many steps he made. Can you find the shortest way?'],
      goals: ['The keys w, a and d steer him', 'He never drives into a wall', 'He is out of the maze and says his steps'],
      vary: [1, 2, 3], keys: true, maze: true,
      map: v => [null, ['XXXXXXX', 'S..X...', 'XX.X.XX', 'X.....X', 'XXXXXXX'], ['XXXXXXX', 'S.X...X', 'X.X.X..', 'X...X.X', 'XXXXXXX'], ['XXXXXXX', 'X...X..', 'S.X.X.X', 'XXX...X', 'XXXXXXX']][v], exit: v => [6, [0, 1, 2, 1][v]],
      answers: v => [...['', 'wwdwwawwawwdwwq', 'wdwwawwawwdwwdwawq', 'wawdwwdwwawwawwdwq'][v]],
      answer: pas`
        var
          k: char;
          steps: integer;
        begin
          steps := 0;
          repeat
            k := readKey;
            case k of
              'w': if canGo then
                begin
                  go(1);
                  steps := steps + 1;
                end;
              'a': turnLeft;
              'd': turnRight;
            end;
          until k = 'q';
          writeln('Steps: ', steps);
        end.`,
      hints: ['Start with the remote control from lesson 4. It is almost the whole game!', "The key w asks first: `'w': if canGo then` and then a packet: `go(1);` and `steps := steps + 1;`", 'Before `repeat` the box is clean: `steps := 0;` After `until` he says it.'],
      check(c) {
        const w = c.world, wrong = steers(c, { w: 'go', d: 1, a: -1 }), wild = [...'wwwwwwawwwwwdwwwwwdwwwwwawwwwwawwwwwq'], safe = this.vary.every(v => { const t = c.runOn(v, wild); return !t.error && !t.world.stop; });
        const counts = numbers(w.lines[w.lines.length - 1] || '').includes(w.steps);
        return { goals: [!wrong, !wrong && safe, w.atGoal && counts], tip: wrong ? wrong : !safe ? 'He is lucky this time! But if you press w at a wall, he hits it. Ask first: `if canGo then`' : !w.atGoal ? 'The game works! Now find the way out of the maze, and then press q.' : !counts ? `He made ${w.steps} steps. Count them in a box and say the number after \`until\`.` : null, robot: { steps: w.steps } };
      },
    },
  },
  {
    n: 10, level: 'Pro', title: 'Grown-up Pascal', about: 'Objects, toolboxes and the sky', stop: 'Window Sill', part: 'jet', partName: 'Jetpack',
    gift: 'The jetpack is real now. The robot has all ten parts. He can fly!',
    lessons: [
      {
        id: '10-1', title: 'Good Manners',
        text: ['Grown-up programs have a name. It stands in the first line: `program Stars;`', '`const` keeps a value that never changes. You write it once, at the top, and use its name everywhere.', '`{ … }` is a note for people. The computer does not read it.'],
        sample: pas`
          program Stars;
          { draws a row of stars }
          const
            size = 8;
          var
            i: integer;
          begin
            for i := 1 to size do
              write('*');
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. If you want more stars, you change only one number.', map: talkOnly, says: ['********'], uses: { program: 1, const: 1, size: 2 } },
          {
            kind: 'change', task: "A fence! Two constants: `size = 12` and `sign = '#'`. The robot writes the sign 12 times. Give the program a new name, too.", map: talkOnly, says: ['############'], uses: { program: 1, const: 1, size: 2, sign: 2 },
            check: c => /program\s+stars/i.test(c.src) ? 'It is not about stars any more. Give the program a new name.' : null,
            answer: pas`
              program Fence;
              { draws a fence }
              const
                size = 12;
                sign = '#';
              var
                i: integer;
              begin
                for i := 1 to size do
                  write(sign);
              end.`,
          },
          {
            kind: 'memory', task: 'A program `Square` with the constant `side = 3`. In a loop, **3** times: `go(side);` and turn right.', map: snail([3, 3, 3]), uses: { program: 1, const: 1, side: 2, 'for|while|repeat': 1 },
            answer: pas`
              program Square;
              const
                side = 3;
              var
                i: integer;
              begin
                for i := 1 to 3 do
                begin
                  go(side);
                  turnRight;
                end;
              end.`,
          },
        ],
        hint: 'The order is: `program`, then `const`, then `var`, then `begin`. A constant gets its value with just `=`',
        cards: ['progName', 'constant'],
      },
      {
        id: '10-2', title: 'A Plan for Objects',
        text: ['An **object** remembers things and can do things. Its plan is called a `class`.', 'In the plan stands only the name of the command. The command itself comes below: `procedure TDog.Bark;`', '`dog := TDog.Create;` builds a dog from the plan. And now he can `dog.Bark;`'],
        sample: pas`
          type
            TDog = class
              name: string;
              procedure Bark;
            end;
          procedure TDog.Bark;
          begin
            writeln(name, ': Woof!');
          end;
          var
            dog: TDog;
          begin
            dog := TDog.Create;
            dog.name := 'Rex';
            dog.Bark;
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. You build your first object!', map: talkOnly, says: ['Rex: Woof!'], uses: { class: 1, create: 1, bark: 3 } },
          {
            kind: 'change', task: 'One plan, **two** dogs! Build **Rex** and **Bella** from the same plan, and both bark: **Rex: Woof!** and **Bella: Woof!**', map: talkOnly, says: ['Rex: Woof!', 'Bella: Woof!'], uses: { class: 1, create: 2, bark: 4 },
            answer: pas`
              type
                TDog = class
                  name: string;
                  procedure Bark;
                end;
              procedure TDog.Bark;
              begin
                writeln(name, ': Woof!');
              end;
              var
                rex, bella: TDog;
              begin
                rex := TDog.Create;
                bella := TDog.Create;
                rex.name := 'Rex';
                bella.name := 'Bella';
                rex.Bark;
                bella.Bark;
              end.`,
            hint: 'The plan stays the same. You need two boxes, `rex, bella: TDog;` and everything after `begin` two times.',
          },
          {
            kind: 'memory', task: 'A plan `TCat` with a name and the command `Meow`. Build one cat. She says: **Luna: Meow!**', map: talkOnly, says: ['Luna: Meow!'], uses: { class: 1, create: 1, meow: 3 },
            answer: pas`
              type
                TCat = class
                  name: string;
                  procedure Meow;
                end;
              procedure TCat.Meow;
              begin
                writeln(name, ': Meow!');
              end;
              var
                cat: TCat;
              begin
                cat := TCat.Create;
                cat.name := 'Luna';
                cat.Meow;
              end.`,
          },
        ],
        hint: 'Four parts: the plan, the command below it, the box in `var`, and after `begin`: create, name, command.',
        cards: ['create', 'doIt'],
      },
      {
        id: '10-3', title: 'Objects Remember',
        text: ['Every object has its own memory. Its commands can look into it and change it.', 'This is a piggy bank. It remembers its `coins` from one command to the next.'],
        sample: pas`
          type
            TBank = class
              coins: integer;
              procedure Put(n: integer);
            end;
          procedure TBank.Put(n: integer);
          begin
            coins := coins + n;
            writeln('Coins: ', coins);
          end;
          var
            pig: TBank;
          begin
            pig := TBank.Create;
            pig.Put(5);
            pig.Put(10);
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the program. The piggy bank gets 5 coins and then 10 more.', map: talkOnly, says: ['Coins: 5', 'Coins: 15'], uses: { class: 1, put: 4 } },
          {
            kind: 'change', task: 'Add the command `Take(n: integer)`: it takes coins **out** and says how many are left. Put 5, put 10, take 3.', map: talkOnly, says: ['Coins: 5', 'Coins: 15', 'Coins: 12'], uses: { class: 1, put: 4, take: 3 },
            answer: pas`
              type
                TBank = class
                  coins: integer;
                  procedure Put(n: integer);
                  procedure Take(n: integer);
                end;
              procedure TBank.Put(n: integer);
              begin
                coins := coins + n;
                writeln('Coins: ', coins);
              end;
              procedure TBank.Take(n: integer);
              begin
                coins := coins - n;
                writeln('Coins: ', coins);
              end;
              var
                pig: TBank;
              begin
                pig := TBank.Create;
                pig.Put(5);
                pig.Put(10);
                pig.Take(3);
              end.`,
            hint: 'A new command stands in two places: its name in the plan, and below it `procedure TBank.Take(n: integer);`',
          },
          {
            kind: 'memory', task: 'A plan `TTank` for a rocket. It remembers the `fuel`. The command `Fill(n: integer)` adds fuel and says **Fuel: …** Fill in 50, then 50 more.', map: talkOnly, says: ['Fuel: 50', 'Fuel: 100'], uses: { class: 1, fill: 4 },
            answer: pas`
              type
                TTank = class
                  fuel: integer;
                  procedure Fill(n: integer);
                end;
              procedure TTank.Fill(n: integer);
              begin
                fuel := fuel + n;
                writeln('Fuel: ', fuel);
              end;
              var
                tank: TTank;
              begin
                tank := TTank.Create;
                tank.Fill(50);
                tank.Fill(50);
              end.`,
          },
        ],
        hint: 'The first line of the command stands two times: in the plan, and below it with the name of the plan and a dot.',
        cards: ['askPig'],
      },
      {
        id: '10-4', title: 'Your Own Toolbox',
        text: ['Good commands are useful in every program. Put them into a toolbox: a `unit`.', 'After `interface` stand only the names. After `implementation` stand the commands themselves.', 'Every other program takes the toolbox with one line: `uses Tools;`'],
        sample: pas`
          unit Tools;
          interface
          procedure turnBack;
          implementation
          procedure turnBack;
          begin
            turnLeft;
            turnLeft;
          end;
          end.`,
        rounds: [
          { kind: 'type', task: 'Type the toolbox. When it is ready, another program tries it out at once.', map: ['F.S.o'], unit: 'Tools', keep: 'tools', demo: 'uses Tools;\nbegin\n  go(2);\n  grab;\n  turnBack;\n  go(4);\nend.' },
          {
            kind: 'change', task: 'Now write a program that takes **your toolbox**. The pin is in front of him, the flag is behind him. Use `turnBack`, but do not teach it again.', map: ['F..S.o'], units: { tools: 'unit Tools;\ninterface\nprocedure turnBack;\nimplementation\nprocedure turnBack;\nbegin\n  turnLeft;\n  turnLeft;\nend;\nend.' }, uses: { uses: 1, turnback: 1 },
            check: c => c.uses('procedure') ? 'The command is in the toolbox already. Just take it: `uses Tools;`' : null,
            answer: pas`
              uses Tools;
              begin
                go(2);
                grab;
                turnBack;
                go(5);
              end.`,
            hint: 'The first line is `uses Tools;` Then `begin`. `turnBack;` works like every other command.',
          },
          {
            kind: 'memory', task: 'A new toolbox: `Magic`. In it is the command `stair`: go 1, turn right, go 1, turn left.', map: ['S.', ' ..', '  ..', '   F'], unit: 'Magic', keep: 'magic', demo: 'uses Magic;\nbegin\n  stair;\n  stair;\n  stair;\nend.',
            answer: pas`
              unit Magic;
              interface
              procedure stair;
              implementation
              procedure stair;
              begin
                go(1);
                turnRight;
                go(1);
                turnLeft;
              end;
              end.`,
          },
        ],
        hint: 'The order: `unit`, `interface`, the names, `implementation`, the commands. And at the very end one more `end.`',
        cards: ['usesTools'],
      },
    ],
    project: {
      id: '10-p', title: 'Take Off',
      text: ['The window is open. Here the road ends, and the sky begins!', 'Drive to the round start place, **4** steps. Then you need a real plan: `TRocket`. It remembers its `fuel` and has two commands.', '`Fill` adds fuel and says how much there is. `Start` counts from **10** to **1**, and then: `fly;` But with less than **100** fuel he does not start!'],
      goals: ['He has the plan of a rocket: a class', 'He fills in 100 fuel and says it', 'He counts from 10 to 1 and flies'],
      map: ['S....'], exit: [4, 0], sill: true,
      answer: pas`
        program TakeOff;
        type
          TRocket = class
            fuel: integer;
            procedure Fill(n: integer);
            procedure Start;
          end;
        procedure TRocket.Fill(n: integer);
        begin
          fuel := fuel + n;
          writeln('Fuel: ', fuel);
        end;
        procedure TRocket.Start;
        var
          i: integer;
        begin
          for i := 10 downto 1 do
            writeln(i);
          fly;
        end;
        var
          jet: TRocket;
        begin
          go(4);
          jet := TRocket.Create;
          while jet.fuel < 100 do
            jet.Fill(25);
          jet.Start;
        end.`,
      hints: ['The plan is like the piggy bank: it remembers `fuel: integer;` and has `Fill(n: integer)` and `Start`.', '`Start` is a loop: `for i := 10 downto 1 do writeln(i);` and after it `fly;`', 'At the end: `go(4);`, `jet := TRocket.Create;`, then `jet.Fill(50);` two times, and `jet.Start;`'],
      check(c) {
        const w = c.world, before = w.lines.slice(0, w.flew ? w.flew.said : w.lines.length).map(l => numbers(l)), full = before.findIndex(n => n.some(x => x >= 100)), count = before.flat().slice(-10).join() === '10,9,8,7,6,5,4,3,2,1';
        const plan = c.uses('class') > 0 && c.uses('create') > 0, up = !!w.flew && count && w.atGoal;
        return { goals: [plan, full >= 0, up], tip: !w.atGoal ? 'The start place is at the end of the road, 4 steps away.' : !plan ? 'First draw the plan: `TRocket = class`. Then build the rocket with `TRocket.Create`.' : full < 0 ? 'The rocket needs 100 fuel. Fill it in, and say how much there is.' : !w.flew ? 'The tank is full! Now `Start` counts from 10 to 1, and then: `fly;`' : !count ? 'Before he flies, he counts every number: 10, 9, 8 and so on, to 1.' : null, robot: { flies: 1 } };
      },
    },
  },
];
for (const ch of CHAPTERS) for (const l of ch.lessons) for (const r of l.rounds) r.answer = r.answer || l.sample; // to type a sample is to give the answer

// Memory cards: what to do -> what to type. They come back after 1, 3, 7 and 16 days.
const CARDS = {
  begin: ['Open the program.', 'begin'], end: ['Close the program.', 'end.'],
  say: ['The robot says: Hello', "writeln('Hello');"], go: ['Drive 3 steps.', 'go(3);'],
  left: ['Turn left.', 'turnLeft;'], right: ['Turn right.', 'turnRight;'],
  boxWords: ['Make a box called name for words.', 'name: string;'], fillWords: ['Put the word Max into the box name.', "name := 'Max';"],
  sayBox: ['The robot says what is in the box name.', 'writeln(name);'],
  boxNumber: ['Make a box called steps for numbers.', 'steps: integer;'], fillNumber: ['Put the number 5 into the box steps.', 'steps := 5;'],
  goBox: ['Drive as far as the box steps says.', 'go(steps);'], listen: ['Listen, and put the answer into the box name.', 'readln(name);'],
  times: ['The robot counts 24 times 60 and says it.', 'writeln(24 * 60);'], goPlus: ['Drive 3 plus 4 steps. Let the robot count.', 'go(3 + 4);'],
  div: ['17 candies, 5 friends. Say how many each one gets.', 'writeln(17 div 5);'], mod: ['17 candies, 5 friends. Say how many are left.', 'writeln(17 mod 5);'],
  boxPlus: ['Say the number from the box age plus 10.', 'writeln(age + 10);'],
  dice: ['Put a dice number, from 1 to 6, into the box dice.', 'dice := random(6) + 1;'], mix: ['Mix the lucky numbers.', 'randomize;'],
  ifBig: ['If the number in the box age is bigger than 7, drive 1 step.', 'if age > 7 then go(1);'], ifGreen: ['If the light is green, drive 2 steps.', "if light = 'green' then go(2);"],
  elseTurn: ['If the arrow is left, turn left, or else turn right.', "if arrow = 'left' then turnLeft else turnRight;"], endIn: ['Close a packet of commands. The program goes on after it.', 'end;'], waitTwo: ['Stand still for 2 seconds.', 'wait(2);'],
  both: ['If n is bigger than 0 and also smaller than 7, drive 1 step.', 'if (n > 0) and (n < 7) then go(1);'], either: ['If n is 1 or n is 5, drive 1 step.', 'if (n = 1) or (n = 5) then go(1);'],
  forFive: ['With a loop and the box i: drive 1 step, 5 times.', 'for i := 1 to 5 do go(1);'], down: ['With the box i: count back from 5 to 1 and say every number.', 'for i := 5 downto 1 do writeln(i);'], grab: ['Pick up the pin.', 'grab;'],
  whileGo: ['As long as there is a road, drive 1 step.', 'while canGo do go(1);'], whileRed: ['As long as the light is red, wait 1 second.', "while light = 'red' do wait(1);"],
  proc: ['Teach a new command called jump. Only the first line.', 'procedure jump;'], call: ['Use your own command jump.', 'jump;'], procNum: ['Teach the command jump with a number n in brackets. Only the first line.', 'procedure jump(n: integer);'],
  press: ['Push the button in front of the robot.', 'press;'], func: ['The function twice gets a number n and gives a number back. Only the first line.', 'function twice(n: integer): integer;'], answerIn: ['In the function twice: the answer is n times 2.', 'twice := n * 2;'],
  firstLetter: ['Say the first letter of the word in the box s.', 'writeln(s[1]);'], len: ['Say how many letters the word in the box s has.', 'writeln(length(s));'], back: ['A loop from the last letter of s to the first, with the box i. Only the first line.', 'for i := length(s) downto 1 do'],
  row: ['Make a row of 5 number boxes called pins.', 'pins: array[1..5] of integer;'], fillThird: ['Put 7 into box number 3 of the row pins.', 'pins[3] := 7;'], grow: ['Add i to the number in the box sum.', 'sum := sum + i;'],
  drawer: ['Put 9 into the drawer age of the box pal.', 'pal.age := 9;'], fileBox: ['Make a box f for a file.', 'f: text;'], nameFile: ['The file f gets the name trip.txt', "assign(f, 'trip.txt');"], openNew: ['Open a clean page in the file f.', 'rewrite(f);'],
  writeFile: ['Write Hi into the file f.', "writeln(f, 'Hi');"], shutFile: ['Close the file f.', 'close(f);'], openRead: ['Open the file f to read.', 'reset(f);'], readLine: ['Take the next line of the file f into the box line.', 'readln(f, line);'],
  notEnd: ['A loop: as long as the file f is not at its end. Only the first line.', 'while not eof(f) do'], addEnd: ['Open the file f to add lines at the end.', 'append(f);'],
  colorGreen: ['Take the colour green.', "color('green');"], pixel: ['Light up the dot number 4 in row 2.', 'pixel(4, 2);'], twoBoxes: ['Make two number boxes, x and y, in one line.', 'x, y: integer;'],
  charBox: ['Make a box k for one letter.', 'k: char;'], key: ['Wait for a key and put it into the box k.', 'k := readKey;'], untilQ: ['The last line of the loop repeat: stop when k is q.', "until k = 'q';"], caseK: ['Look into the box k and choose a line. Only the first line.', 'case k of'], caseW: ['A line inside case: on the key w drive 1 step.', "'w': go(1);"],
  progName: ['The program gets the name Party. The first line, please!', 'program Party;'], constant: ['The constant size is 5.', 'size = 5;'], create: ['Build a dog from the plan TDog and put it into the box dog.', 'dog := TDog.Create;'], doIt: ['The object dog does its command Bark.', 'dog.Bark;'],
  askPig: ['Put 5 into the piggy bank pig with its command Put.', 'pig.Put(5);'], usesTools: ['Take the toolbox Tools into your program.', 'uses Tools;'],
};
const PAUSES = [1, 3, 7, 16];

// A level for one run: the map of this round, with the way out marked, and everything that depends on v
function levelOf(r, v, disk) {
  const get = k => typeof r[k] === 'function' ? r[k](v) : r[k], out = get('exit'); let map = get('map');
  if (out) map = map.map((row, z) => z === out[1] ? row.slice(0, out[0]) + 'E' + row.slice(out[0] + 1) : row);
  const l = { map, v }; for (const k of ['dir', 'gate', 'river', 'props', 'lights', 'arrow', 'signal', 'secret', 'things', 'book', 'screen', 'picture', 'units', 'sill', 'maze']) if (r[k] !== undefined) l[k] = get(k);
  if (r.screen) l.dir = 'S'; // he stands beside the screen and looks at you
  if (r.book) l.files = { ...get('files'), ...(r.disk && disk) };
  return l;
}
// A toolbox does nothing by itself: another program, the demo, uses it
const programOf = (r, src, level) => r.demo ? [r.demo, { ...level, units: { [r.unit.toLowerCase()]: src } }] : [src, level];

// What a check can look at after a run
function checkContext(Pascal, simulate, r, src, world, v) {
  const w = Pascal.words(src), run = (vv, inputs, random, change) => { const [prog, level] = programOf(r, src, { ...levelOf(r, vv), ...change }); return simulate(Pascal, prog, level, inputs, random); };
  return {
    src, world, out: world.out, lines: world.lines, worst: undefined, // worst: here the program fails; the next run shows it
    uses: name => w.filter(t => name.split('|').includes(String(t.v))).length,
    hasNum: n => w.some(t => t.k === 'int' && t.v === n),
    run: (inputs, random, change) => run(v, inputs, random, change),
    runOn: (vv, inputs, random) => run(vv, inputs, random),
  };
}
const INKS = { r: 'red', o: 'orange', y: 'yellow', g: 'green', b: 'blue', u: 'purple', k: 'pink', w: 'white' };
// The dots of a picture: 'x,y' -> colour
const dotsOf = picture => new Map(picture.flatMap((row, y) => [...row].flatMap((c, x) => INKS[c] ? [[`${x + 1},${y + 1}`, INKS[c]]] : [])));
function lookAtPicture(picture, dots) {
  const want = dotsOf(picture), miss = [...want].find(([k]) => !dots.has(k)), extra = [...dots.keys()].find(k => !want.has(k)), other = [...want].find(([k, c]) => dots.get(k) !== c), at = k => `(${k.replace(',', ', ')})`;
  return !dots.size ? 'The screen is still dark. Light up a dot: `pixel(5, 3);`' : extra ? `The dot ${at(extra)} has no ring, so it stays dark.` : miss ? `The dot ${at(miss[0])} is still dark.` : other ? `The dot ${at(other[0])} must be ${other[1]}.` : null;
}
function lookAtFile([name, want], files) {
  if (files[name] === undefined) return `There is no file \`${name}\` yet. Look at the name in \`assign\`.`;
  if (!files[name].trim()) return `The file \`${name}\` is empty. To write into it, put the box of the file first: \`writeln(f, …);\``;
  const got = files[name].split('\n').filter(x => x.trim()), i = want.findIndex((s, k) => plain(got[k] || '') !== plain(s));
  return i >= 0 ? `Line ${i + 1} of the file must be: **${want[i]}**${got[i] ? ` But there stands: **${got[i].slice(0, 30)}**` : ''}` : got.length > want.length ? `The file has ${got.length} lines, but we need only ${want.length}.` : null;
}
// null = passed, otherwise a tip for the child
function judge(r, c) {
  const w = c.world;
  if (r.check) { const t = r.check(c); if (t) return t; }
  if (!r.free && !w.atGoal) {
    const d = Math.abs(w.x - w.goal.x) + Math.abs(w.z - w.goal.z);
    return w.log.includes('go') ? `Not at the flag yet. It is ${d} ${d === 1 ? 'square' : 'squares'} away.` : 'The robot did not drive yet. The flag is waiting!';
  }
  if (w.pins.size) return w.log.includes('grab') ? pinsLeft(w.pins.size) : 'The pins are still on the road. Pick them up: `grab;`';
  if (w.dark) return w.log.includes('press') ? `${w.dark === 1 ? 'One lamp is' : `${w.dark} lamps are`} still dark. Is he in front of the lamp when he presses?` : 'The lamps are dark. Turn to a lamp and push its button: `press;`';
  if (r.picture) { const t = lookAtPicture(r.picture, w.dots); if (t) return t; }
  if (r.file) { const t = lookAtFile(r.file, w.files); if (t) return t; }
  if (r.says) {
    const got = w.lines.map(plain), miss = r.says.find((s, i) => got[i] !== plain(s));
    if (got.length && r.says.length > 4 && (miss !== undefined || got.length > r.says.length)) { // a long list: show only the first wrong line
      const same = r.says.every(s => s === r.says[0]), i = r.says.findIndex((s, k) => got[k] !== plain(s));
      return same ? `He must say **${r.says[0]}** ${r.says.length} times. Now it is ${got.filter(g => g === plain(r.says[0])).length}.` : i < 0 ? `He says ${got.length} lines, but we need only ${r.says.length}.` : `Line ${i + 1} must be: **${r.says[i]}**${got[i] ? ` But he said: **${w.lines[i].slice(0, 30)}**` : ''}`;
    }
    if (miss !== undefined) return got.length ? `He said: “${w.lines.join(' / ').slice(0, 60)}”. He must say: “${r.says.join(' / ')}”` : `The robot must say: “${r.says.join(' / ')}”`;
  }
  if (r.dice) {
    const lo = c.run([], n => 0), hi = c.run([], n => n === undefined ? 0.999 : n - 1), a = numbers(lo.world.out).pop(), b = numbers(hi.world.out).pop();
    if (a === undefined) return 'The robot must say the number of the dice.';
    if (a === b) return 'The number must be a surprise. Use random.';
    if (a !== r.dice[0] || b !== r.dice[1]) return `This dice goes from ${a} to ${b}. We need from ${r.dice[0]} to ${r.dice[1]}.`;
    if (lo.world.x !== a || hi.world.x !== b) return 'The robot must drive as far as the dice says: go(dice);';
    return null;
  }
  if (r.first && w.log[0] !== r.first) return 'First he talks, then he drives. Look at the order.';
  if (r.last && w.log[w.log.length - 1] !== r.last) return 'First he drives, then he talks. Look at the order.';
  for (const [name, n] of Object.entries(r.uses || {})) if (c.uses(name) < n) {
    const word = name.split('|')[0], safe = word.replace(/\W/g, '\\$&'), raw = (r.answer.match(new RegExp(`\\b${safe}\\b`, 'i')) || [word])[0], own = new RegExp(`(procedure|function) (\\w+\\.)?${safe}\\b`, 'i').test(r.answer);
    return `It works! Now do it with ${own ? 'your own command ' : /^[a-z]/i.test(word) && !LANGUAGE.has(word) ? 'the box ' : ''}\`${raw}\`, as the task says.`;
  }
  // nobody knows which road comes next, so the program must work on all of them
  if (r.vary && !(r.free && !r.keys)) for (const v of r.vary) { const t = c.runOn(v, r.answers?.(v)), q = t.world; if (t.error || q.stop || !q.atGoal || q.pins.size || q.dark) { c.worst = v; return r.always || 'It worked this time, but the road is new every time. Use the box, not a number.'; } }
  return null;
}
const LANGUAGE = new Set('div mod + * - for while repeat until to downto if then else and or not case write length array record program const class create unit uses procedure function eof'.split(' '));
if (typeof module !== 'undefined') module.exports = { CHAPTERS, CARDS, PAUSES, levelOf, programOf, checkContext, judge, plain, numbers, dotsOf };
