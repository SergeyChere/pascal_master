// ===== The course: chapters, lessons, projects and memory cards =====
// To open a new chapter: give it lessons and a project and remove "soon". Never change ids: progress is saved under them.
// A lesson has three rounds: type (copy the sample), change (the sample is there, the task is new), memory (no sample).
// A round passes when the robot reaches the flag and says what "says" asks for. check(c) can ask for more:
// it returns null when all is well, or a tip. vary: the map is new every time, answers(v) are what a child would type.
const plain = s => String(s).toLowerCase().replace(/[.,!?…:;"“”‘’'()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
const numbers = s => (String(s).match(/-?\d+/g) || []).map(Number);
const road = n => ['S' + '.'.repeat(n - 1) + 'F'];
const talkOnly = ['..S..'];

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
  { n: 4, level: 'Explorer', title: 'Choices', about: 'Yes or no: if, then, else', stop: 'Marker Lights', projectTitle: 'Crossroads', part: 'eyes', partName: 'Eyes', soon: true },
  { n: 5, level: 'Explorer', title: 'Loops', about: 'Do it again and again: for, while', stop: 'Pin Field', projectTitle: 'Ten Pins', part: 'arms', partName: 'Arms', soon: true },
  { n: 6, level: 'Explorer', title: 'Own Commands', about: 'Teach the robot new words', stop: 'Lamp Street', projectTitle: 'Fix the Lamps', part: 'body', partName: 'Body', soon: true },
  { n: 7, level: 'Master', title: 'Lists and Words', about: 'Many boxes in a row, secret messages', stop: 'Radio Tower', projectTitle: 'Secret Signal', part: 'antenna', partName: 'Antenna', soon: true },
  { n: 8, level: 'Master', title: 'Long Memory', about: 'Remember things until tomorrow', stop: 'Logbook', projectTitle: 'Trip Diary', part: 'battery', partName: 'Battery', soon: true },
  { n: 9, level: 'Pro', title: 'Graphics and Keys', about: 'Draw, move, steer with the keyboard', stop: 'The Maze', projectTitle: 'Your Own Game', part: 'screen', partName: 'Screen', soon: true },
  { n: 10, level: 'Pro', title: 'Grown-up Pascal', about: 'The whole road in one program', stop: 'Window Sill', projectTitle: 'Take Off', part: 'jet', partName: 'Jetpack', soon: true },
];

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
};
const PAUSES = [1, 3, 7, 16];

const mapOf = (r, v) => typeof r.map === 'function' ? r.map(v) : r.map;
// A level for one run: the map of this round, with the way out marked
function levelOf(r, v) {
  let map = mapOf(r, v);
  if (r.exit) { const [ex, ez] = typeof r.exit === 'function' ? r.exit(v) : r.exit; map = map.map((row, z) => z === ez ? row.slice(0, ex) + 'E' + row.slice(ex + 1) : row); }
  return { map, dir: r.dir, gate: r.gate, river: r.river, props: r.props, v };
}

// What a check can look at after a run
function checkContext(Pascal, simulate, r, src, world, v) {
  const w = Pascal.words(src);
  return {
    src, world, out: world.out, lines: world.lines,
    uses: name => w.filter(t => name.split('|').includes(t.v)).length,
    hasNum: n => w.some(t => t.k === 'int' && t.v === n),
    run: (inputs, random) => simulate(Pascal, src, levelOf(r, v), inputs, random),
    runOn: (vv, inputs, random) => simulate(Pascal, src, levelOf(r, vv), inputs, random),
  };
}
// null = passed, otherwise a tip for the child
function judge(r, c) {
  const w = c.world;
  if (r.check) { const t = r.check(c); if (t) return t; }
  if (!r.free && !w.atGoal) {
    const d = Math.abs(w.x - w.goal.x) + Math.abs(w.z - w.goal.z);
    return w.log.includes('go') ? `Not at the flag yet. It is ${d} ${d === 1 ? 'square' : 'squares'} away.` : 'The robot did not drive yet. The flag is waiting!';
  }
  if (r.says) {
    const got = w.lines.map(plain), miss = r.says.find((s, i) => got[i] !== plain(s));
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
    const word = name.split('|')[0];
    return /^[a-z]/i.test(word) && !Pascal_words.has(word) ? `It works! Now do it with the box ${word}, as the task says.` : `It works! Now do it with ${word}, as the task says.`;
  }
  if (r.vary) for (const v of r.vary) { const t = c.runOn(v, r.answers(v)); if (t.error || t.world.stop || !t.world.atGoal) return 'It worked this time, but the road is new every time. Use the box, not a number.'; }
  return null;
}
const Pascal_words = new Set(['div', 'mod', '+', '*', '-']);
if (typeof module !== 'undefined') module.exports = { CHAPTERS, CARDS, PAUSES, levelOf, checkContext, judge, plain, numbers };
