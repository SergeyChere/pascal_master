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

Progress is saved in the browser, on that device only.

## The robot's words

It is real Pascal, checked against Free Pascal. Only the robot is ours, and these are his words:

| Word | What it does |
| --- | --- |
| `go(3)` `turnLeft` `turnRight` | Drive and turn |
| `grab` `press` `wait(2)` `fly` | Pick up a pin, push the button in front of him, wait 2 seconds, fly |
| `color('red')` `pixel(5, 3)` | Dots on the big screen: 12 in a row, 8 rows |
| `light` `arrow` | What he sees: `'red'` or `'green'`, `'left'` or `'right'` |
| `canGo` | Is there a road in front of him? |
| `signal` `look` | The next word from the radio tower, the thing beside the road |
| `readKey` | Waits for a key |

## What is where

| File | What it does |
| --- | --- |
| `index.html` | The finished page. It is built from `src`, do not edit it by hand |
| `src/course.js` | Chapters, lessons, projects, warm-up cards. **Start here to change or add a lesson** |
| `src/pascal.js` | Runs Pascal in the browser and explains mistakes |
| `src/world.js` | The rules of the desk: road, gate, ink, lights, pins, lamps, maze |
| `src/stage3d.js` | The 3D robot, his world and all his movements |
| `src/stageflat.js` | The same as a flat picture, for devices without 3D |
| `src/stage.js` | What both stages share: animation, driving, the speech bubble |
| `src/sound.js` | Sounds. They are made by code, there are no sound files |
| `src/art.js` | The drawing of the robot and his parts |
| `src/app.js` | Home, lessons, warm-up, Big Run, saving, fitting into the window |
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

`npm test` runs every sample answer and many typical mistakes. If [Free Pascal](https://www.freepascal.org) is installed, the same programs also run there, and the results must match.

The browser tests go through the whole course like a child does. They need Python and Playwright:

```
pip install playwright && playwright install chromium
python test/walk.py          # every lesson, project and the Big Run (add "phone", "flat" or chapter numbers)
python test/hands.py         # typing, locked steps, no pasting, peeking, the warm-up over several days
python test/places.py        # keys, files that stay until the next lesson, own toolboxes
python test/sizes.py         # every screen in twelve window sizes: nothing scrolls, nothing sticks out
python test/sound.py         # sounds
python test/cloud.py         # two devices with one Claude account
```

## Where it lives

GitHub Pages serves the branch `main`, folder `/ (root)` (**Settings → Pages**). Every push to `main` updates the game at the address above in a few minutes.

## Thanks to

[three.js](https://threejs.org) (MIT) draws the 3D robot. The fonts are Shantell Sans, Golos Text and JetBrains Mono (SIL Open Font License). Both come from public servers when the page opens; without them the page still works, with a flat robot and plain fonts.
