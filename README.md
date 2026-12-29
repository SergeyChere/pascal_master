# Robot Road

A Pascal course for children. A robot is drawn in a squared notebook. The child types real Pascal programs by hand, the robot runs them, and part by part he becomes real. With all ten parts he can fly.

**Play:** https://sergeychere.github.io/pascal_master/

The address works after [GitHub Pages](#turn-on-github-pages) is switched on. The page is one file, `index.html`, so you can also download it and open it in any browser.

## How it teaches

- **One new command at a time, typed three times.** *Type it* with a sample, *Change it* for a new task, then *From memory*. The steps open one after another, and pasting is switched off.
- **Old commands come back.** A warm-up asks for them after 1, 3, 7 and 16 days.
- **Every chapter ends with a mini-project.** It has a goal and a road, but no sample. A finished project makes one part of the robot real.
- **Big Run** plays all finished projects one after another: one long road, and every piece of it is driven by the child's own program.
- **Mistakes are explained in simple words** and with the number of the line. If the program drives into an eraser, off the road or into the ink, the robot shows it.

Chapters 1–3 are ready: 11 lessons and 3 projects. Chapters 4–10 are planned in [docs/plan.ru.md](docs/plan.ru.md) (in Russian).

The game always fits the window, from a phone to a big monitor: the page itself never scrolls.

Progress is saved in the browser, on that device only.

## What is where

| File | What it does |
| --- | --- |
| `index.html` | The finished page. It is built from `src`, do not edit it by hand |
| `src/course.js` | Chapters, lessons, projects, warm-up cards. **Start here to change or add a lesson** |
| `src/pascal.js` | Runs Pascal in the browser and explains mistakes |
| `src/world.js` | The rules of the desk: road, erasers, gate, bridges, ink |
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
python test/walk.py          # every lesson, project and the Big Run (add "phone" or "flat")
python test/hands.py         # typing, locked steps, no pasting, peeking, the warm-up over several days
python test/sizes.py         # every screen in twelve window sizes: nothing scrolls, nothing sticks out
python test/sound.py         # sounds
python test/cloud.py         # two devices with one Claude account
```

## Turn on GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment** choose **Deploy from a branch**, then the branch `main` and the folder `/ (root)`. Press **Save**.
3. After a minute or two the page opens at the address above.

On the free GitHub plan the repository has to be public for this.

## Thanks to

[three.js](https://threejs.org) (MIT) draws the 3D robot. The fonts are Shantell Sans, Golos Text and JetBrains Mono (SIL Open Font License). Both come from public servers when the page opens; without them the page still works, with a flat robot and plain fonts.
