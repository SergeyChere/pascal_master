# Robot Road

A Pascal course for children. A robot is drawn in a squared notebook. The child types real Pascal programs by hand, the robot runs them, and part by part he becomes real. With all ten parts he can fly.

**Play:** https://sergeychere.github.io/pascal_master/

The page is one file, `index.html`, so you can also download it and open it in any browser.

## How it teaches

- **One new command at a time, typed three times.** *Type it* with a sample, *Change it* for a new task, then *From memory*. The steps open one after another, and pasting is switched off.
- **Old commands come back.** A warm-up asks for them after 1, 3, 7 and 16 days.
- **Every chapter ends with a mini-project.** It has a goal and a road, but no sample. A finished project makes one part of the robot real.
- **Big Run** plays all finished projects one after another: one long road, and every piece of it is driven by the child's own program.
- **Mistakes are explained in simple words** and with the number of the line. If the program drives into an eraser, off the road or into the ink, the robot shows it.

All ten chapters are ready: 39 lessons and 10 projects. The idea and the plan are in [docs/plan.ru.md](docs/plan.ru.md) (in Russian).

| Chapter | Pascal | Project |
| --- | --- | --- |
| 1 First Commands | `begin`, `end`, `writeln` | Roll out of the pencil case |
| 2 Boxes | `var`, `string`, `integer`, `readln` | Show the pilot's pass at the gate |
| 3 Math | `+ - *`, `div`, `mod`, `random` | Cross the ink river |
| 4 Choices | `if`, `then`, `else`, `and`, `or` | A traffic light and a crossroads |
| 5 Loops | `for`, `downto`, `while` | Pick up ten pins |
| 6 Own Commands | `procedure`, `function` | Light eight street lamps |
| 7 Lists and Words | `length`, `s[i]`, `array` | A secret message from the radio tower |
| 8 Long Memory | `record`, text files | Write a trip diary and read it aloud |
| 9 Graphics and Keys | `char`, `repeat`, `case`, dots and keys | A maze game with your own keys |
| 10 Grown-up Pascal | `program`, `const`, `class`, `unit` | Fill the rocket, count down and fly |

The game always fits the window, from a phone to a big monitor: the page itself never scrolls.

## The sandbox

No tasks: the child builds a desk for the robot and writes any program for it. The sandbox opens with the first lesson, and it has a clock.

- **Build.** Roads, pins, lamps, traffic lights, arrows, things to look at, erasers, bricks and ink are drawn on 9 x 7 squares with the mouse, the finger or the arrow keys. A second tap turns, changes or takes away.
- **Program.** Every word of the course works, and still nothing can be pasted. The big screen, the logbook and the radio tower come by themselves when the program needs them. A program may run as long as it likes, until Stop.
- **Words** is a dictionary beside the editor. **Idea** says what to try, and it knows how far the child is in the course.
- **My desks.** Up to 30 desks, each with its own program. A new one begins with a road, a field, another maze every time, the big screen, or nothing.
- **Files and toolboxes stay.** One program can read what another one wrote, and a `unit` that was run once can be used by every program. The lessons do not see them.
- **The clock.** Every new lesson or project brings 15 minutes, only the first four bring less: 3, 6, 9 and 12. When the time is over, the sandbox closes, the desks are safe, and the next lesson opens it again. The time is written down every second, so closing the browser, a second window, tomorrow or another date on the computer do not bring a minute back.
- **Questions.** Every five minutes or so the robot asks something about the lessons the child has already done: type a command, say what a program does, find the mistake. The game goes on after a right answer. There are 84 kinds of questions, and most of them have other numbers every time.

How many minutes a lesson brings and how often a question comes, parents choose on the home page: **For parents**, behind a code.

Progress is saved in the browser, on that device only.

## The robot's words

It is real Pascal, checked against Free Pascal. Only the robot is ours, and these are his words:

| Word | What it does |
| --- | --- |
| `go(3)` `turnLeft` `turnRight` | Drive and turn |
| `grab` `press` `wait(2)` `fly` | Pick up a pin, push the button in front of him, wait 2 seconds, fly |
| `color('red')` `pixel(5, 3)` `clrScr` | Dots on the big screen: 12 in a row, 8 rows. `clrScr` makes them all dark |
| `light` `arrow` | What he sees: `'red'` or `'green'`, `'left'` or `'right'` |
| `canGo` | Is there a road in front of him? |
| `signal` `look` | The next word from the radio tower, the thing beside the road |
| `readKey` `keyPressed` | Waits for a key. Has somebody pressed one? |

## What is where

| File | What it does |
| --- | --- |
| `index.html` | The finished page. It is built from `src`, do not edit it by hand |
| `src/course.js` | Chapters, lessons, projects, warm-up cards. **Start here to change or add a lesson** |
| `src/sandbox.js` | The sandbox: tools, new desks, dictionary, ideas |
| `src/quiz.js` | The questions in the sandbox, some for every lesson |
| `src/pascal.js` | Runs Pascal in the browser and explains mistakes |
| `src/world.js` | The rules of the desk: road, gate, ink, lights, pins, lamps, maze |
| `src/stage3d.js` | The 3D robot, his world and all his movements |
| `src/stageflat.js` | The same as a flat picture, for devices without 3D |
| `src/stage.js` | What both stages share: animation, driving, the speech bubble |
| `src/sound.js` | Sounds. They are made by code, there are no sound files |
| `src/art.js` | The drawings of the robot, his parts and everything on the desk |
| `src/app.js` | Home, lessons, warm-up, Big Run, the page of the sandbox and its clock, settings for parents, saving, fitting into the window |
| `src/page.html` | Styles and the frame of the page |

After a change in `src`, build the page again. You only need [Node.js](https://nodejs.org):

```
node build.mjs
```

## Tests

```
npm install
npm test
```

`npm test` runs every sample answer, many typical mistakes, a program for every idea of the sandbox, and all the questions. If [Free Pascal](https://www.freepascal.org) is installed, the same programs also run there, and the results must match.

The browser tests go through the whole course like a child does. They need Python and Playwright:

```
pip install playwright && playwright install chromium
python test/walk.py          # every lesson, project and the Big Run (add "phone", "flat" or chapter numbers)
python test/hands.py         # typing, locked steps, no pasting, peeking, the warm-up over several days
python test/places.py        # keys, files that stay until the next lesson, own toolboxes
python test/sandbox.py       # building, free programs, desks, files (add "phone" or "3d")
python test/clock.py         # the clock, the questions, the settings, and every trick to get more minutes (add "phone" or "3d")
python test/sizes.py         # every screen in twelve window sizes: nothing scrolls, nothing sticks out
python test/sound.py         # sounds
python test/cloud.py         # two devices with one Claude account
```

## Where it lives

GitHub Pages serves the branch `main`, folder `/ (root)` (**Settings → Pages**). Every push to `main` updates the game at the address above in a few minutes.

## Thanks to

[three.js](https://threejs.org) (MIT) draws the 3D robot. The fonts are Shantell Sans, Golos Text and JetBrains Mono (SIL Open Font License). Both come from public servers when the page opens; without them the page still works, with a flat robot and plain fonts.
