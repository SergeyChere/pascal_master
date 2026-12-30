// ===== The page: home, lessons, projects, warm-up, Big Run, sandbox with its clock and questions =====
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  // Pascal inside a message is shown in the code font: `marked` in the lessons, found by its look in the messages about mistakes
  const known = new Set('writeln readln turnleft turnright randomize random integer div mod var begin downto readkey cango'.split(' '));
  const CODE = [
    /\b(?:if|while) (?:\w+ [<>=]+ (?:'[^']*'|\w+)|canGo) (?:then|do)\b|\bfor \w+ := \w+ to \w+ do\b|\buntil \w+ = '[^']*';/g, // the first line of a loop or a question
    /\b[A-Za-z]\w* := (?:[^.;]|\.\w)+;|\b(?:procedure|function|constructor|uses|unit) \w+(?:\.\w+)?(?:\([^)]*\))?(?:: \w+)?;/g, // x := 5;  procedure TDog.Bark;
    /\(a > 1\) (?:and|or) \(b < 5\)|(?:\bnot )?\b[A-Za-z]\w*\((?:[^()]|\([^)]*\))*\)(?: \+ \w+)?;?|\(\w+: \w+\)|\b\w+\[[^\]]+\](?: of \w+)?/g, // go(3);  (n: integer)  a[1]
    /\b[A-Za-z]\w*\.[A-Za-z]\w*;?|\b[a-z]\w*: (?:string|integer|text|char);|\b(?!sign )\w+(?: [+*] \w+)+/g, // pal.name  age: integer;  a + b
  ];
  function tell(s) {
    if (/`|\*\*/.test(s)) return md(s);
    const kept = [], code = c => `\u0001${kept.push(c) - 1}\u0002`, second = (m, a, b, c = '') => a + code(b) + (typeof c === 'string' ? c : '');
    return esc(CODE.reduce((t, rx) => t.replace(rx, m => code(m)), String(s))
      .replace(/(: )('[^']*')/g, second).replace(/(: |must be |write )(end[.;])(?= with|$)/g, second).replace(/(write: )(\w+;)$/, second)
      .replace(/(Did you mean )([^?\u0001]+)(\?)/g, second).replace(/(Your keyboard is in Russian: \S+ is )(\w+)(\.)/, second)
      .replace(/(\b(?:no box|[Tt]he (?:box|command|word|plan|object|list|toolbox)|no toolbox|no drawer|such box:|command) )([A-Za-z_]\w*)(?= is\b| has\b| gives\b| yet| does| again| needs| works|[.,?:]|$)/g, (m, a, b) => ['integer', 'for', 'and', 'write'].includes(b) ? m : a + code(b))
      .replace(/^(?!He |It |This |That |Text |Pascal |Math )([A-Za-z_]\w*)(?= (?:needs|gives an|is only|is a row|has no|works|looks|calls) ?)/, m => code(m))
      .replace(/\b(After |before |[Ee]very )(if|for|while|case|array|type|const|program|uses|unit|function|procedure|else|begin)(?= we\b| and\b| needs\b|\.)/g, second)
      .replace(/\b[A-Za-z]+\b;?/g, m => known.has(m.replace(';', '').toLowerCase()) ? code(m) : m))
      .replace(/\u0001(\d+)\u0002/g, (m, n) => `<code>${esc(kept[n])}</code>`);
  }
  const TICK = '<svg viewBox="0 0 24 24"><path d="M5 13 L10 18 L20 6"/></svg>', LOCK = '<svg viewBox="0 0 24 24"><path d="M6 11 H18 V20 H6Z M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11"/></svg>', BACK = '<svg viewBox="0 0 24 24"><path d="M15 4 L7 12 L15 20"/></svg>';
  const app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  // everything the child does, in order: lessons, then the project of the chapter
  const STEPS = CHAPTERS.flatMap(ch => [...ch.lessons.map(l => ({ id: l.id, ch, l, href: `#lesson-${l.id}`, name: l.title })), { id: ch.project.id, ch, p: ch.project, href: `#project-${ch.n}`, name: `Project: ${ch.project.title}` }]);

  // ---------- progress ----------
  // Saved in this browser at once; if the page is open in a Claude account, also there, so all devices share one robot.
  const KEY = 'robot-road-1', ALL = 'robot-road-all';
  const nat = v => +v > 0 && Number.isFinite(+v) ? +v : 0, PER = [5, 10, 15, 20, 30, 0], ASK = [3, 5, 10, 0]; // minutes for a new lesson, minutes between two questions; 0: without
  const goodPlay = p => p && typeof p === 'object' ? { got: Object.fromEntries(Object.entries(p.got || {}).map(([k, v]) => [k, nat(v)])), used: nat(p.used), next: Number.isFinite(p.next) ? p.next : 300 } : null;
  const goodRules = r => ({ per: PER.includes(r?.per) ? r.per : 15, ask: ASK.includes(r?.ask) ? r.ask : 5, code: typeof r?.code === 'string' ? r.code : '', t: nat(r?.t) });
  const clean = s => ({ epoch: +s?.epoch || 0, typed: +s?.typed || 0, done: { ...s?.done }, at: { ...s?.at }, cards: { ...s?.cards }, runs: { ...s?.runs }, code: { ...s?.code }, disk: { ...s?.disk }, robot: { ...s?.robot }, desks: Object.fromEntries(Object.entries(s?.desks || {}).filter(([, k]) => k?.gone || goodDesk(k))), play: goodPlay(s?.play), rules: goodRules(s?.rules) });
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* no storage here: play without saving */ } };
  const canon = v => v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => k + ':' + canon(v[k])).join()}}` : JSON.stringify(v);
  let state = clean(read(KEY)), openAll = read(ALL) === true;
  function merge(a, b) { // epoch grows when somebody starts over
    const newer = (x, y) => { const o = { ...x }; for (const [k, v] of Object.entries(y)) if (!o[k] || (v.t || 0) > (o[k].t || 0)) o[k] = v; return o; }, desks = newer(a.desks, b.desks), rules = b.rules.t > a.rules.t ? b.rules : a.rules;
    if (a.epoch !== b.epoch) return clean({ ...(a.epoch > b.epoch ? a : b), desks, rules }); // the desks of the sandbox stay
    const most = (x, y) => { const o = { ...x }; for (const [k, v] of Object.entries(y)) o[k] = Math.max(o[k] || 0, v); return o; };
    const play = a.play && b.play ? { got: most(a.play.got, b.play.got), used: Math.max(a.play.used, b.play.used), next: b.play.used > a.play.used ? b.play.next : a.play.next } : a.play || b.play;
    const at = { ...a.at }; for (const [k, v] of Object.entries(b.at)) at[k] = Math.max(at[k] ?? 0, v);
    return clean({ epoch: a.epoch, typed: Math.max(a.typed, b.typed), done: { ...b.done, ...a.done }, at, cards: newer(a.cards, b.cards), runs: newer(a.runs, b.runs), code: newer(a.code, b.code), disk: newer(a.disk, b.disk), robot: (b.robot.t || 0) > (a.robot.t || 0) ? b.robot : a.robot, desks, play, rules });
  }
  let cloud = null, timer = 0;
  function save() { write(KEY, state); if (state.play) keepClock(); clearTimeout(timer); timer = setTimeout(push, 1500); }
  const news = s => canon({ ...s, play: s.play && [s.play.got, Math.floor(s.play.used / 60)] }); // the clock runs every second, but for the account it is news only once a minute
  function tellAll() { if (cloud) cloud.last = ''; save(); } // also the last seconds of the clock
  async function push() {
    if (!cloud || cloud.busy || cloud.off) return;
    const now = news(state), empty = !state.epoch && !state.rules.t && !Object.keys(state.done).length && !Object.keys(state.at).length && !Object.keys(state.code).length && !Object.keys(state.desks).length;
    if (empty || now === cloud.last) return;
    cloud.busy = true;
    try { await cloud.ref.set(clean(state)); cloud.last = now; } catch { cloud.off = true; }
    cloud.busy = false;
    if (!cloud.off && news(state) !== cloud.last) { clearTimeout(timer); timer = setTimeout(push, 1500); }
  }
  async function connect() {
    try {
      if (!window.claude?.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      const ref = db.collection('data/users/' + id).doc('road');
      ref.onSnapshot(snap => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        const key = () => canon([state.done, state.robot, state.epoch, state.at, state.cards]), before = key(), remote = snap.exists ? clean(snap.data()) : null;
        cloud = cloud || { ref, busy: false }; cloud.last = remote ? news(remote) : '';
        if (remote) { const old = !remote.play && Object.keys(remote.done).length && state.play && !Object.keys(state.play.got).length; state = merge(state, remote); if (old) { state.play = null; bank(); } }
        write(KEY, state);
        if (news(state) !== cloud.last) { clearTimeout(timer); timer = setTimeout(push, 1500); }
        if (key() !== before && view === 'home') home(); else if (view === 'sandbox' && !run) sandbox.wake?.();
        saved();
      }, () => { cloud = null; saved(); });
    } catch { cloud = null; }
  }
  // Two windows with the game: what one of them saves, the other one learns at once. So an old window never writes over new lessons
  function together(text) {
    let other = null; try { other = JSON.parse(text); } catch { /* broken: we keep ours */ } if (!other) return;
    const key = () => canon([state.done, state.robot, state.epoch]), before = key(); state = merge(state, clean(other)); takeClock(); if (key() !== before && view === 'home' && !$('#over')) home(); else if (view === 'sandbox' && !run) sandbox.wake?.();
  }
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) together(e.newValue); else if (e.key === CLOCK) takeClock(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (view === 'sandbox') { count(); tellAll(); } return; } ticked = performance.now(); try { const t = localStorage.getItem(KEY); if (t) together(t); } catch { /* no storage here */ } });
  addEventListener('pagehide', () => { if (view === 'sandbox' && !document.hidden) count(); if (view === 'sandbox') write(KEY, state); });
  const done = id => !!state.done[id];
  const parts = () => CHAPTERS.filter(ch => done(ch.project.id)).map(ch => ch.part);
  const current = () => STEPS.find(s => !done(s.id));
  const unlocked = s => openAll || done(s.id) || STEPS.slice(0, STEPS.indexOf(s)).every(x => done(x.id));

  // ---------- the clock of the sandbox ----------
  // The child plays in the sandbox as long as he has minutes, and only a new lesson or project brings some. These numbers only grow, and they are written
  // every second: closing the browser, a second window, tomorrow or another time on the computer do not bring a minute back.
  // got: seconds for every passed step, used: seconds he has played, next: seconds until the next question. Under 0 the question waits for him.
  // The small memory CLOCK has [epoch, used, next, all the seconds he got, rules]: it also helps when the big one was written by an old page without a clock
  const CLOCK = 'robot-road-play', pause = () => (state.rules.ask || 5) * 60 * (0.7 + 0.6 * Math.random());
  function takeClock() {
    const c = read(CLOCK), p = state.play; if (!Array.isArray(c)) return; if (nat(c[4]?.t) > state.rules.t) state.rules = goodRules(c[4]); if (c[0] !== state.epoch || (!p && c.length < 4)) return;
    if (!p || nat(c[1]) > p.used + 0.5) state.play = goodPlay({ got: p ? p.got : { hello: c[3] }, used: c[1], next: Number.isFinite(c[2]) ? c[2] : p?.next });
  }
  const keepClock = () => { takeClock(); const { got, used, next } = state.play; write(CLOCK, [state.epoch, +used.toFixed(1), +next.toFixed(1), Object.values(got).reduce((a, b) => a + b, 0), state.rules]); }; // it never goes back
  function bank() { // the very first time: who has already passed lessons gets one portion, a new robot begins with nothing
    if (!state.play) { state.play = { got: Object.keys(state.done).length ? { hello: (state.rules.per || 15) * 60 } : {}, used: 0, next: pause() }; save(); } return state.play;
  }
  const left = () => { const { got, used } = bank(); return Object.values(got).reduce((a, b) => a + b, 0) - used; };
  const freely = () => !state.rules.per || !current(); // no clock: switched off, or the whole course is done
  const portion = n => Math.min(state.rules.per, Math.ceil(state.rules.per * n / 5)); // the first lessons are short: they bring less
  function earn(id) { // a new step is passed: how many minutes does it bring?
    const p = bank(); if (!state.rules.per || p.got[id] !== undefined) return 0; const min = portion(Object.keys(state.done).length); state.play = { ...p, got: { ...p.got, [id]: min * 60 } }; return min;
  }
  const minutes = s => s > 99 ? `${Math.ceil(s / 60)} min` : `${Math.max(0, Math.ceil(s))} s`, moreMinutes = n => Pascal.count(n, 'more minute', 'more minutes');
  function showClock() {
    const c = $('#clock'); if (!c) return; const s = left(); c.hidden = freely(); c.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8.5"/><path d="M12 8.5V13L15 15M9.5 2.5H14.5"/></svg>${minutes(s)}`; c.className = `clock ${s <= 30 ? 'last' : s <= 120 ? 'soon' : ''}`;
  }
  let hand = performance.now(), typedAt = -1e9, ticked = performance.now(), beats = 0;
  for (const e of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(e, () => { hand = performance.now(); }, { capture: true, passive: true });
  app.addEventListener('input', e => { if (e.target.id === 'code') typedAt = performance.now(); });
  // Adds the time since the last look at the clock. It stands still while nobody plays and while a question is open
  function count() {
    const now = performance.now(), sec = Math.max(0, Math.min(5, (now - ticked) / 1000)), p = state.play; ticked = now;
    if (view !== 'sandbox' || !$('#clock') || $('#question') || (!run && now - hand > 90000)) return false; state.play = { ...p, used: p.used + (freely() ? 0 : sec), next: p.next - sec }; keepClock(); return true;
  }
  function tick() {
    const now = performance.now(), before = left(), free = freely(); if (document.hidden) { ticked = now; return; } if (!count()) return; if (++beats % 60 === 0) save(); showClock(); const s = left();
    if (!free && before > 120 && s <= 120) toast(`2 more minutes here. Then a new lesson gives you ${portion(Object.keys(state.done).length + 1)} more.`);
    const quiet = now - typedAt > 2500 && !stage?.hand?.busy?.() && !$('#over'); // not in the middle of a word or a line
    if (!free && s <= 0) { if (quiet || s < -20) sandbox(); } else if (state.rules.ask && state.play.next <= 0 && (quiet || state.play.next < -45)) quizTime();
  }
  setInterval(tick, 1000);

  // Files the robot keeps until the next lesson, and the toolboxes of the child (name.pas). What the sandbox writes is kept under my-…, so that no lesson breaks
  const keepFiles = (files, only) => { for (const [k, text] of Object.entries(files)) if (!only || only === k) state.disk = { ...state.disk, [k]: { s: text.split('\n').slice(-40).join('\n').slice(-3000), t: Date.now() } }; };
  const mine = k => k.startsWith('my-'), disk = () => Object.fromEntries(Object.entries(state.disk).filter(([k]) => !k.endsWith('.pas') && !mine(k)).map(([k, f]) => [k, f.s]));
  // Everything a program of the sandbox can open: files and toolboxes of the lessons, and over them its own ones
  function myDisk() {
    const boxes = {}, files = {}, all = Object.entries(state.disk);
    for (const [k, f] of [...all.filter(x => !mine(x[0])), ...all.filter(x => mine(x[0]))]) { const name = f.f || k; if (/\.pas$/i.test(name)) boxes[name.slice(0, -4).toLowerCase()] = f.s; else files[name] = f.s; }
    return { boxes, files };
  }
  function keepMine(files) {
    const old = myDisk().files; let all = { ...state.disk }, n = 0;
    for (const [name, text] of Object.entries(files)) if (old[name] !== text) { const box = /\.pas$/i.test(name); all['my-' + name.replace(/[^\w.-]/g, '_').slice(0, 60)] = { f: name.slice(0, 60), s: box ? text : text.split('\n').slice(-300).join('\n').slice(-6000), t: Date.now() + n++ }; }
    if (!n) return; const own = Object.keys(all).filter(mine).sort((a, b) => all[b].t - all[a].t); for (const k of own.slice(40)) delete all[k]; // the oldest ones go
    state.disk = all; save();
  }
  function levelFor(r, v) { const l = levelOf(r, v, disk()); if (l.units) l.units = Object.fromEntries(Object.entries(l.units).map(([k, src]) => [k, state.disk[k + '.pas']?.s || src])); return l; }

  // ---------- memory cards ----------
  const day = (plus = 0) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const setCard = (id, l) => { state.cards = { ...state.cards, [id]: l > PAUSES.length ? { l, d: '9999', t: Date.now() } : { l, d: day(PAUSES[l - 1]), t: Date.now() } }; };
  const cardIds = () => Object.keys(state.cards).filter(id => CARDS[id]);
  const due = () => cardIds().filter(id => state.cards[id].d <= day()).sort((a, b) => state.cards[a].d < state.cards[b].d ? -1 : 1);
  // the warm-up before a lesson: what is due first, then what is still fresh
  const beforeLesson = () => [...due(), ...cardIds().filter(id => state.cards[id].d > day()).sort((a, b) => state.cards[a].l - state.cards[b].l || state.cards[a].t - state.cards[b].t)].slice(0, 3);
  // Two lines of code are the same if they differ only in spaces and big or small letters outside quotes
  const tidy = s => s.replace(/[\u2018\u2019]/g, "'").split(/('(?:[^']|'')*'?)/).map((p, i) => i % 2 ? p.replace(/\s+/g, ' ').toLowerCase() : p.toLowerCase().replace(/\s+/g, ' ').replace(/ ?([^\w ]+) ?/g, '$1')).join('').trim();

  // ---------- the stage ----------
  let stage = null, view = '', run = null;
  const loading = new Promise(ready => {
    const urls = ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', 'https://unpkg.com/three@0.160.0/build/three.min.js'];
    let over = false;
    const finish = T => { if (over) return; over = true; try { stage = T ? new (makeStage3D(T))() : new StageFlat(); } catch (e) { console.warn(e); stage = new StageFlat(); } stage.onTap = () => tapped(); ready(stage); };
    const next = () => { const u = urls.shift(); if (!u) return finish(null); const s = document.createElement('script'); s.src = u; s.onload = () => finish(window.THREE); s.onerror = next; document.head.append(s); };
    if (window.NO_3D) finish(null); else { next(); setTimeout(() => finish(null), 20000); }
  });
  async function onStage(levels, opts) { // the last call wins if the child clicks fast
    const token = onStage.token = {}, host = $('#stage'); await loading;
    if (token !== onStage.token || !host?.isConnected) return false;
    host.classList.add('on'); host.classList.toggle('easel', !!levels[0].screen); stage.attach(host); stage.speed = speed(); stage.setParts(parts()); stage.load(levels, opts); room(); return true;
  }
  const speed = () => +read('robot-road-speed') || 1;
  const soundIcon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M3 9.5 H7 L12 5 V19 L7 14.5 H3Z"/>${Sound.on ? '<path d="M15.5 9 Q18 12 15.5 15 M18 6 Q22.5 12 18 18"/>' : '<path d="M16 9.5 L21 14.5 M21 9.5 L16 14.5"/>'}</svg>`;
  const stageHTML = () => `<div class="stage" id="stage"><div class="knobs"><button class="sound" aria-label="Sound" aria-pressed="${Sound.on}">${soundIcon()}</button><button class="speed" aria-label="Robot speed">×${speed()}</button></div><p class="wake">The robot is waking up…</p><ul class="log" id="log" aria-live="polite"></ul><form class="ask" id="ask" hidden><label for="reply"></label><input id="reply" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button>Answer</button></form><div class="ask keys" id="keys" hidden></div><div class="notes" id="res" aria-live="polite"></div></div>`;
  app.addEventListener('click', e => { const b = e.target.closest('.sound'); if (!b) return; Sound.set(!Sound.on); b.innerHTML = soundIcon(); b.setAttribute('aria-pressed', Sound.on); });
  app.addEventListener('click', e => { const b = e.target.closest('.speed'); if (!b) return; const v = speed() === 1 ? 2 : 1; write('robot-road-speed', v); b.textContent = '×' + v; if (stage) stage.speed = v; });
  // What the page says stands under the robot. An empty text takes it away
  const SHUT = '<button class="shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6 L18 18 M18 6 L6 18"/></svg></button>';
  function note(kind, html) { $('#res').innerHTML = html ? `<div class="res ${kind}">${kind === 'win' ? '' : SHUT}${html}</div>` : ''; fit(); }
  app.addEventListener('click', e => { if (e.target.closest('.res .shut')) note(); });

  // ---------- the window: the game always fits into it ----------
  const NARROW = matchMedia('(max-width:859px) and (min-height:521px),(max-width:639px)'), TOUCH = matchMedia('(pointer:coarse)'), PHONE = TOUCH.matches && Math.min(screen.width, screen.height) < 600;
  const need = { sample: 0, code: 0, wide: 0, look: false }; // lines of the sample, lines of the program, the longest line, is there a picture to copy
  const between = (a, x, b) => Math.max(a, Math.min(b, x));
  function fit() {
    const vv = window.visualViewport, whole = document.documentElement.clientHeight; // a keyboard on the screen makes the visible part smaller
    app.classList.toggle('typing', fingers && (PHONE || (!!vv && vv.height < whole * 0.75)));
    if (vv && vv.scale < 1.05) { app.style.height = `${vv.height}px`; app.style.top = `${vv.offsetTop}px`; }
    const into = document.activeElement; if (TOUCH.matches && into?.matches?.('.over input')) into.scrollIntoView({ block: 'nearest' }); // the keyboard does not hide what he types
    const side = $('.side'), ch = $('#ch');
    if (side) { // the stops of the road are as big as the list of five lessons leaves them
      const li = ch.querySelectorAll('li'), five = li.length ? (5 - li.length) * li[0].offsetHeight : 0, gap = parseFloat(getComputedStyle(side).rowGap), list = ch.offsetHeight && getComputedStyle(ch).position !== 'absolute' ? ch.scrollHeight + 6 + five + gap : 0;
      side.style.setProperty('--tile', `${Math.floor(between(40, (side.clientHeight - $('.go').offsetHeight - list - gap - 8) / 2, 120))}px`);
    }
    const box = $('.lesson'), work = $('#work');
    if (box && work) {
      const narrow = NARROW.matches, building = app.classList.contains('building'), keys = app.classList.contains('typing'), running = app.classList.contains('running'), all = box.clientHeight, gap = parseFloat(getComputedStyle(work).rowGap) || 10;
      const page = $('#page'), code = $('#ed'), kids = [...work.children].filter(c => c.offsetHeight && c !== page), sample = work.querySelector('.sample')?.offsetHeight ? need.sample : 0, own = Math.max(4, need.sample, need.code) + 1;
      const rest = kids.reduce((h, c) => h + (c.matches('.sample,.ed') ? 0 : c.offsetHeight), gap * (kids.length - 1)) + (code ? 22 : 0) + (sample ? 22 : 0) + (narrow ? gap : 0);
      // letters as big as the window allows; on a touch screen not under 16, or the browser zooms in
      const least = TOUCH.matches ? 16 : 13, low = TOUCH.matches ? 22 : 19, letters = need.wide * 0.602 || 1, robot = narrow && !keys ? all * (running ? 0.5 : 0.4) : 0;
      const line = n => between(low, Math.floor((all - rest - robot) / n), 28), type = (row, wide) => Math.min(17, Math.max(least, row * 0.66), Math.max(least, wide / letters));
      // the sample above the program, or side by side like an open book: what gives bigger letters
      const half = work.clientWidth / 2 - 56; let row = line(code ? sample + own : 1), size = type(row, work.clientWidth - 72); const tight = rest + robot + (sample + own) * low > all; const book = !!sample && (half / letters >= Math.max(14.5, least) && type(line(own), half) > size + 0.4 || ((narrow || tight) && half / letters >= least));
      if (book) { row = line(own); size = type(row, half); } work.classList.toggle('book', book);
      const small = narrow && !book ? row - 3 : row; // the sample may be a bit smaller than the program
      code?.style.setProperty('--rows', own); for (const [k, v] of [['row', row], ['size', size], ['srow', small], ['ssize', Math.min(size, small * 0.72)]]) box.style.setProperty(`--${k}`, `${v.toFixed(1)}px`);
      if (!narrow) box.style.gridTemplateRows = ''; else if (keys) box.style.gridTemplateRows = 'auto minmax(0,1fr)'; else {
        const lines = !code ? 0 : own * row + (book ? 0 : sample * small), tight = rest + 3 * row + (sample && !book ? 2 * small : 0);
        const text = page && [...page.children].reduce((h, c) => h + c.offsetHeight + 12, 32 + gap);
        box.style.gridTemplateRows = `${Math.round(between(Math.min(all * (page ? 0.3 : running ? (view === 'sandbox' ? 0.62 : 0.5) : need.look ? 0.4 : 0.28), page ? all : all - tight), all - (page ? text : rest + lines), all * (building ? 0.8 : 0.64)))}px minmax(0,1fr)`;
      }
    }
    room();
  }
  // The road moves up, so that a message or a question does not hide it
  function room() {
    const host = $('#stage'); if (!host) return;
    const top = [$('#ask'), $('#keys'), $('#res .res')].find(x => x && x.offsetHeight), px = top && !(NARROW.matches && app.classList.contains('typing')) ? top.offsetHeight + 12 : 0;
    host.style.setProperty('--pad', `${px}px`); stage?.room(px);
  }
  addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit); document.fonts?.ready.then(fit);
  // On a phone the keyboard takes half of the screen: while the child types, the code gets all the rest
  let fingers = false, calmDown = 0;
  app.addEventListener('focusin', e => { if (!e.target.matches('#code,#line')) return; clearTimeout(calmDown); app.classList.remove('running'); fingers = TOUCH.matches; fit(); });
  app.addEventListener('focusout', e => { if (e.target.matches('#code,#line')) calmDown = setTimeout(() => { fingers = false; fit(); }, 250); }); // later, so that a tap on a button still hits it

  // ---------- running a program ----------
  function logLine(t, who = '') { const u = $('#log'); if (!u) return; u.insertAdjacentHTML('beforeend', `<li class="${who}">${esc(t)}</li>`); while (u.children.length > 4) u.firstChild.remove(); }
  // Runs the child's program for real: the robot talks, listens, looks and drives, line by line.
  // free: a program of the sandbox. It may run as long as it likes, the child stops it
  async function perform(src, level, me, { answer, key, pressed, line, free }) {
    const world = new World(level), res = { world, error: null, line: 0, did: 0 }; let v, buf = '', ticks = 0, n = 0, lines = 0;
    const speak = async t => { logLine(t); await stage.say(t, ++lines > 80 ? 40 : lines > 16 ? 200 : undefined); }; // a very long talk gets faster
    try {
      const it = Pascal.compile(src, { units: level.units }).start({ files: world.files });
      for (let r = it.next(); !r.done; r = it.next(v)) {
        const e = r.value; v = undefined; if (me.hold) await me.hold; // a question is open: the program waits
        if (me.over) return res;
        if (e.tick) { if (++ticks > 900 && !free) throw new Pascal.PasError(e.line || res.line, 'The program never ends. The robot is tired!'); if (ticks === 1500) logLine('He counts and counts. Too long? Press Stop.'); if (ticks % 30 === 0) await new Promise(q => setTimeout(q)); continue; }
        if (++n > 400 && !free) throw new Pascal.PasError(e.line, 'The robot does this again and again and never stops.');
        if (free && n % 60 === 0) { await new Promise(q => setTimeout(q)); if (world.log.length > 5000) world.log.length = 0; if (world.out.length > 20000) world.out = world.out.slice(-2000); }
        res.did++;
        res.line = e.line; line(e.line, !!e.need);
        if (e.need === 'key') { n = 0; v = await key(world); if (me.over) return res; world.keys.push(v); continue; }
        if (e.need) { v = await answer(e); if (me.over) return res; world.hear(v); stage.hush(); buf = ''; continue; }
        if (e.sense === 'keypressed') { v = await pressed(); if (me.over) return res; continue; }
        if (e.book) { await stage.book(e); if (me.over) return res; continue; }
        if (e.sense) { const at = e.sense === 'look' && world.beside(); v = world.sense(e.sense); await stage.peek(e.sense, v, at); if (me.over) return res; if (level.lights) stage.light(world.light); continue; }
        const a = world.act(e);
        if (a.say !== undefined) { buf += a.say; const all = buf.split('\n'); buf = all.pop(); for (const t of all) if (t.trim()) { await speak(t); if (me.over) return res; } if (buf.trim()) await stage.say(buf, 250); }
        else { if (stage.bubble.hidden === false && !a.dot) stage.hush(); await stage.show(a); if (level.lights) stage.light(world.light); }
        if (me.over) return res;
        if (world.stop) break;
      }
      if (buf.trim()) await speak(buf);
    } catch (x) { if (!(x instanceof Pascal.PasError)) { console.error(x); res.error = { line: 0, message: 'Something went wrong. Check your program and try again.' }; } else res.error = x; }
    return res;
  }
  // readKey: the keyboard, or buttons with the letters that stand in the program
  function keyPad(me, src, mute, free) {
    const box = $('#keys'), list = Pascal.letters(src), letters = list.length ? list : ['w', 'a', 's', 'd'], last = (src.match(/until\s+\w+\s*=\s*'(.)'/i) || [])[1], queue = []; let wait = null;
    const button = k => [...box.querySelectorAll('button')].find(b => b.dataset.k === k), flash = k => { const b = button(k); Sound.play('key'); if (!b) return; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); };
    const give = k => { flash(k); if (wait) { const w = wait; wait = null; w(k); } else if (queue.length < 3) queue.push(k); };
    const typed = e => { if (box.hidden || $('#question') || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('.knobs,.acts') && /^( |Enter|Tab)$/.test(e.key)) return; const c = e.key.length === 1 ? Pascal.latin(e.key.toLowerCase()) : { ArrowUp: 'w', ArrowLeft: 'a', ArrowRight: 'd', ArrowDown: 's' }[e.key]; if (!c) return; e.preventDefault(); if (!e.repeat || !queue.length) give(letters.find(k => k.toLowerCase() === c) || c); };
    const label = t => { const l = box.querySelector('span'); if (l.textContent !== t) l.textContent = t; }, show = () => { box.innerHTML = `<span></span><div>${letters.map(k => `<button data-k="${esc(k)}" class="${k === last ? 'last' : ''}" ${mute ? 'tabindex="-1"' : ''}>${esc(k)}</button>`).join('')}</div>`; box.hidden = false; $('#stage').classList.add('asking'); room(); if (mute) { label('These were your keys'); return; } document.activeElement?.blur?.(); box.onpointerdown = e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); give(b.dataset.k); } }; addEventListener('keydown', typed); };
    const end = () => { removeEventListener('keydown', typed); box.hidden = true; box.innerHTML = ''; $('#stage')?.classList.remove('asking'); room(); };
    return { flash, end, open: () => { if (box.hidden) show(); }, async pressed() { if (box.hidden) { show(); label(TOUCH.matches ? 'Tap a key' : 'Press a key'); } if (!queue.length) await stage.wait(1); return queue.length > 0; }, next(world) { this.open(); const there = world.atGoal && !world.pins.size && world.goal && last; label(there && !free ? `He is at the flag! Finish with ${last}` : `${free ? '' : 'Steer him: '}${TOUCH.matches ? 'tap' : 'press'} a key`.replace(/^./, c => c.toUpperCase())); if (queue.length) return Promise.resolve(queue.shift()); stage.listening = true; return new Promise(done => { wait = k => { stage.listening = false; done(k); }; me.stopAsk = () => { wait = null; stage.listening = false; done('q'); }; }); } };
  }
  function askChild(me) { // the robot waits for an answer
    return e => new Promise(done => {
      const f = $('#ask'), i = $('#reply'), num = e.need === 'integer';
      f.querySelector('label').textContent = e.bad !== undefined ? `“${e.bad.slice(0, 20)}” is not a number. Type a number:` : num ? 'The robot is listening. Type a number:' : e.need === 'enter' ? 'The robot is waiting. Press Answer.' : 'The robot is listening. Type your answer:';
      const keys = $('#keys'), play = !keys.hidden; keys.hidden = true; stage.listen(e.bad === undefined); i.inputMode = num ? 'numeric' : 'text'; i.value = ''; f.hidden = false; $('#stage').classList.add('asking'); room(); i.focus({ preventScroll: true });
      const end = v => { stage.listening = false; f.hidden = true; keys.hidden = !play; f.parentNode.classList.toggle('asking', play); room(); me.stopAsk = null; done(v); };
      me.stopAsk = () => end('');
      f.onsubmit = q => { q.preventDefault(); end(i.value); };
    });
  }
  // A mistake: the line gets red, and the page explains it
  const failed = (title, text, line) => { ed.mark(line); note('err', `${title ? `<b>${title}</b>` : ''}<p>${tell(text)}</p>`); };
  const idle = () => { const b = $('#run'); if (!b) return; b.textContent = 'Run'; b.classList.remove('stop'); ed.lock(false); ed.at(0); $('#ask').hidden = true; $('#keys').hidden = true; };
  const STOPS = { eraser: ['Bump!', 'There is an eraser on the road.'], brick: ['Bump!', 'He drove into the wall.'], red: ['Red light!', 'Red means stop. He must wait until it is green.'], edge: ['Stop!', 'The road ends here.'], ink: ['Splash!', 'The robot fell into the ink.'] };
  function stopRun() { if (!run) return; run.over = true; run.stopAsk?.(); run.go?.(); run = null; stage?.settle(); stage?.hush(); }

  // ---------- colors in the code ----------
  const RX = /(\/\/.*|\{[^}]*\}?|\(\*[\s\S]*?(?:\*\)|$))|('(?:[^'\n]|'')*'?)|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|([\s\S])/g;
  const FN = new Set([...Pascal.PROCS, ...Pascal.FUNCS, ...Object.keys(Pascal.TYPES), ...Object.keys(Pascal.ROBOT), ...Object.keys(Pascal.SENSES)]);
  const paint = src => src.replace(RX, (m, c, s, n, w) => { const l = w?.toLowerCase(), k = c ? 'c' : s ? 's' : n ? 'n' : w ? (Pascal.KW.has(l) ? 'k' : FN.has(l) ? 'f' : '') : ''; return k ? `<span class="${k}">${esc(m)}</span>` : esc(m); });

  // ---------- the editor: only fingers, no paste ----------
  let toastTimer = 0;
  function toast(t) { const b = $('#toast'); b.textContent = t; b.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { b.hidden = true; }, 3200); }
  function byHand(el) { // no pasting, no dropping; typed letters are counted
    const no = e => { e.preventDefault(); toast('No pasting! Your fingers remember what they type.'); };
    el.addEventListener('paste', no); el.addEventListener('drop', no);
    el.addEventListener('beforeinput', e => { if (/^insertFrom(Paste|Drop|Yank)/.test(e.inputType)) no(e); });
    el.addEventListener('input', e => {
      if (e.inputType === 'insertText' && e.data?.length === 1) state.typed++;
      if (/[\u2018\u2019\u201A\u201B]/.test(el.value)) { const p = el.selectionStart; el.value = el.value.replace(/[\u2018\u2019\u201A\u201B]/g, "'"); el.setSelectionRange(p, p); }
    });
  }
  // Shows the colored line if the program is longer than the box
  function inView(el) { const box = el.closest('.scroll'); if (el.hidden || !box) return; const a = el.offsetTop, b = a + el.offsetHeight + 8; if (a < box.scrollTop) box.scrollTop = Math.max(0, a - 8); else if (b > box.scrollTop + box.clientHeight) box.scrollTop = b - box.clientHeight; }
  const FIELD = 'spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"';
  function editor(host, value, changed, start) {
    host.innerHTML = `<div class="scroll"><div class="sheet"><div class="nums" aria-hidden="true"></div><div class="pad"><div class="layer"><i class="row now" hidden></i><i class="row bad" hidden></i><pre aria-hidden="true"></pre><textarea id="code" aria-label="Your program" ${FIELD} wrap="off"></textarea></div></div></div></div>`;
    const ta = host.querySelector('textarea'), pre = host.querySelector('pre'), nums = host.querySelector('.nums'), bad = host.querySelector('.row.bad'), now = host.querySelector('.row.now'); let badLine = 0;
    const place = (el, n) => { el.hidden = !n; el.style.top = `calc(var(--row)*${n - 1} + 8px)`; inView(el); };
    const draw = () => { pre.innerHTML = paint(ta.value) + (ta.value.endsWith('\n') || !ta.value ? ' ' : ''); nums.innerHTML = ta.value.split('\n').map((_, i) => `<div class="${i + 1 === badLine ? 'bad' : ''}">${i + 1}</div>`).join(''); place(bad, badLine); };
    const shift = (a, w, far, word = w.trim()) => { const col = column(ta.value.slice(0, a), word.toLowerCase(), far), q = a + col + w.trim().length; if (col >= far) return false; ta.setSelectionRange(a, a + far - col); document.execCommand('delete'); ta.setSelectionRange(q, q); return true; };
    const type = t => { if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
    ta.value = value; draw(); byHand(ta);
    ta.addEventListener('input', e => {
      // begin, end, else and until find their column by themselves
      const p = ta.selectionStart, v = ta.value, a = v.lastIndexOf('\n', p - 1) + 1, w = v.slice(a, p), far = w.search(/\S/);
      if (far > 0 && e.inputType === 'insertText' && !/^\s*(var|type|const)$/i.test(w) && shift(a, w, far)) return;
      badLine = 0; draw(); changed(ta.value);
      const line = v.slice(0, p).split('\n').length - 1, h = parseFloat(getComputedStyle(pre).lineHeight), box = host.firstChild; // the line under the fingers stays in sight
      if ((line + 1) * h + 16 > box.scrollTop + box.clientHeight) box.scrollTop = (line + 1) * h + 16 - box.clientHeight; else if (line * h < box.scrollTop) box.scrollTop = line * h;
    });
    ta.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { start(); return; }
      const line = () => { const v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1; return [a, v.slice(a, ta.selectionStart)]; }; let [a, w] = line();
      const [, word] = w.match(/^ +((?:var|type|const|begin|else|end[.;]?)$|(?:until|procedure|function|constructor)\b)/i) || []; // on a phone the letters come in whole words
      if (word && shift(a, w, w.search(/\S/), word)) [a, w] = line();
      type('\n' + w.match(/^ */)[0] + (/\b(begin|var|then|do|else|repeat|type|const|record|class|case .* of)\s*$/i.test(w) ? '  ' : ''));
    });
    return { get value() { return ta.value; }, set(v) { ta.value = v; badLine = 0; draw(); changed(v); }, mark(n) { badLine = n || 0; draw(); }, at(n) { place(now, n); }, get line() { return ta.value.slice(0, ta.selectionStart).split('\n').length - 1; }, lock(on) { ta.readOnly = on; }, focus() { ta.focus({ preventScroll: true }); } };
  }

  // Where a word at the beginning of a line belongs: end under its begin, else under its if, a new part of the program at the edge
  function column(before, word, far) {
    if (!/^(begin|end[.;]?|else|until|procedure|function|constructor|interface|implementation|var|type|const)$/.test(word)) return far;
    const lines = before.replace(/'[^'\n]*'|\{[^}]*\}/g, m => m.replace(/[^\n]/g, '_')).split('\n').filter(x => x.trim()), left = x => x.search(/\S/), last = lines[lines.length - 1] || '', open = [];
    for (const x of lines) for (const [m] of x.matchAll(/\b(begin|case|record|class|repeat|end|until)\b/gi)) if (/end|until/i.test(m)) open.pop(); else open.push(left(x));
    if (word === 'else') { const i = lines.map((x, k) => /\bif\b/i.test(x) && left(x) < far ? k : -1).filter(k => k >= 0).pop(); return i === undefined ? far : left(lines[i]); }
    if (word === 'end.' || (!open.length && !/^(end;?|until)$/.test(word))) return 0;
    if (word === 'begin') return /\b(then|do|else)\s*$/i.test(last) ? left(last) : far;
    return /^(end;?|until)$/.test(word) ? Math.min(far, open.pop() ?? far) : far;
  }

  // How far the typed line follows the sample line. Spaces outside quotes are free.
  function follow(typed, sample) {
    const t = typed.trimStart(), s = sample.trimStart(), lead = sample.length - s.length; let i = 0, j = 0, q = false;
    while (i < t.length && j < s.length) {
      if (q ? t[i] === s[j] : t[i].toLowerCase() === s[j].toLowerCase()) { if (s[j] === "'") q = !q; i++; j++; } else if (!q && s[j] === ' ') j++; else if (!q && t[i] === ' ') i++; else return { n: j && lead + j, bad: true };
    }
    return { n: j && lead + j, bad: t.slice(i).trim() !== '' };
  }
  const sampleHTML = (sample, typed) => sample.split('\n').map((s, i) => { const f = typed ? follow(typed[i] || '', s) : { n: 0 }; return `<span class="got">${esc(s.slice(0, f.n))}</span>${f.bad ? `<span class="look">${esc(s[f.n] || ' ')}</span>${esc(s.slice(f.n + 1))}` : esc(s.slice(f.n))}`; }).join('\n');

  // ---------- home ----------
  const leave = v => { if (view === 'sandbox') { count(); tellAll(); } stopRun(); view = v; fingers = false; app.classList.remove('running', 'typing', 'party', 'building'); if (stage) stage.hand = null; onStage.token = null; stage?.settle(); stage?.hush(); if (stage) stage.leaving = false; };
  const roadLevel = ch => ({ ...levelOf(ch.project, state.runs[ch.n]?.v ?? ch.project.vary?.[2]), name: [`Stop ${ch.n}`, ch.stop], next: ch.n < CHAPTERS.length });
  let talkN = -1;
  function tapped() {
    if (run) return;
    if (view !== 'home') { stage.settle(); stage.hop(); return; }
    const r = state.robot, L = [];
    if (r.name) L.push(`I am ${r.name}!`); else L.push('Hello! I am only a drawing.', 'Write programs, and I will be real!');
    if (r.friend) L.push(`Hi, ${r.friend}! I remember you.`);
    if (done('3-p')) { const a = 1 + Math.floor(Math.random() * 6); L.push(`Dice: ${a}!`); }
    if (r.message) L.push(`The tower said: ${r.message}.`);
    if (r.diary) L.push(`In my diary: ${r.diary.split(' ').join(', ')}.`);
    if (r.steps) L.push(`I got out of the maze in ${r.steps} steps!`);
    if (r.name) L.push(parts().length < 10 ? `${Pascal.count(10 - parts().length, 'more part', 'more parts')}, and I can fly!` : 'I am real, and I can fly!');
    talkN++; stage.settle(); stage.say(L[talkN % L.length], 2600).then(ok => ok && stage.hush()); if (talkN % 3 === 0) stage.cheer(); else stage.hop();
  }
  // One stop of the road: what the chapter is about and its lessons
  function chapterHTML(ch, now) {
    const part = esc(ch.partName.toLowerCase());
    return `${SHUT}<div class="tx"><b>${ch.n}. ${esc(ch.title)}</b><span class="about">${esc(ch.about)}</span><span class="gain">${done(ch.project.id) ? `You have the ${part}!` : `Project “${esc(ch.project.title)}” gives the ${part}`}</span></div><ol>${STEPS.filter(s => s.ch === ch).map((s, i) => {
      const c = done(s.id) ? 'done' : s === now ? 'now' : unlocked(s) ? '' : 'lock', dot = `<span class="dot">${c === 'done' ? TICK : c === 'lock' ? LOCK : s.p ? '!' : i + 1}</span>`;
      return `<li class="${c}">${c === 'lock' ? `<span>${dot}${esc(s.name)}</span>` : `<a href="${s.href}">${dot}${esc(s.name)}</a>`}</li>`;
    }).join('')}</ol>`;
  }
  function home() {
    leave('home');
    const now = current(), n = parts().length, d = due().length, know = cardIds().length, fresh = !Object.keys(state.done).length && !Object.keys(state.at).length;
    const tile = ch => { const got = done(ch.project.id); return `<li><button class="${got ? 'done' : ''}" data-n="${ch.n}" aria-label="Chapter ${ch.n}: ${esc(ch.title)}"><i>${ch.n}</i>${partSVG(ch.part, got)}${got ? `<span class="tick">${TICK}</span>` : ''}</button></li>`; };
    app.innerHTML = `<header class="bar"><h1>Robot Road</h1>${know ? `<p class="score"><span><b>${know}</b> commands</span><span><b>${state.typed.toLocaleString('en-US')}</b> letters typed</span><span><b>${n}</b> of 10 parts</span></p>` : ''}<button class="quiet" id="grown">For parents</button></header>
      <section class="home">${stageHTML()}<div class="side">
        <div class="go ${fresh ? 'fresh' : ''}">${fresh ? '<p class="hello">A robot is drawn in your notebook. Write programs in Pascal, and part by part he becomes real. With all ten parts he can fly!</p>' : ''}
          ${now ? `<a class="btn" href="${now.href}">${fresh ? 'Start' : 'Next: ' + esc(now.p ? 'project ' + now.p.title : now.name)}</a>` : `<p class="hello">You did it! Ten chapters, ten projects, and the robot is real. He can fly, and you can write Pascal!</p>`}
          ${d ? `<a class="btn line" href="#warm-up">Warm-up: ${d}<span class="unit">&nbsp;${d === 1 ? 'command' : 'commands'}</span></a>` : ''}${n ? `<a class="btn line" href="#big-run">Big Run: ${n}<span class="unit">&nbsp;${n === 1 ? 'stop' : 'stops'}</span></a>` : ''}<a class="btn line" href="#sandbox">${freely() ? 'Sandbox' : left() > 0 ? `Sandbox: ${minutes(left())}` : `${LOCK}Sandbox`}</a></div>
        <ol class="map" aria-label="Chapters">${CHAPTERS.map(tile).join('')}</ol><div class="ch" id="ch"></div></div></section>`;
    const all = CHAPTERS.length, i = Math.min(n, all - 1), at = Math.min(i, 2); // the stop where he stands and two stops behind him
    onStage(CHAPTERS.slice(i - at, i + 1).map(roadLevel), { mode: 'home', at }).then(ok => { if (ok && n >= all) { const l = stage.levels[at]; stage.put(l.end.x, l.end.z, 0); stage.frameOn('home', at, true); } });
    const show = ch => { for (const b of document.querySelectorAll('.map button')) { b.classList.toggle('sel', +b.dataset.n === ch.n); b.setAttribute('aria-pressed', +b.dataset.n === ch.n); } $('#ch').innerHTML = chapterHTML(ch, now); $('#ch').scrollTop = 0; fit(); };
    show(now?.ch || CHAPTERS[all - 1]);
    $('.map').onclick = e => { const b = e.target.closest('button'); if (b) { show(CHAPTERS[b.dataset.n - 1]); $('.home').classList.add('picked'); } };
    $('#ch').onclick = e => { if (e.target.closest('.shut')) $('.home').classList.remove('picked'); };
    $('#grown').onclick = () => grown(); fit();
  }
  function saved() { const p = $('#saved'); if (p) p.textContent = cloud && !cloud.off ? 'Progress is saved in your Claude account, so the robot is the same on all your devices.' : 'Progress is saved in this browser. On another device the robot starts from the beginning.'; }
  // A sheet for parents over the game. Everything that changes the game opens with their code
  const PIN = '12vo9pu', mixed = t => { let h = 2166136261; for (const c of 'road' + t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
  let wrongs = 0, closedTill = 0;
  function grown(open) {
    const o = document.createElement('div'), { per, ask } = state.rules, now = current(); o.className = 'over'; o.id = 'over';
    const choose = (id, all, v, none) => `<select id="${id}">${all.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${x ? `${x} minutes` : none}</option>`).join('')}</select>`;
    o.innerHTML = `<div role="dialog" aria-modal="true" aria-label="For parents">${SHUT}<h2>For parents</h2>
      <p>Every program is typed by hand: pasting is switched off. Each command comes back in the warm-up after 1, 3, 7 and 16 days.</p>
      <p>All ten chapters are real Pascal. After the last one your child can go on in Free Pascal or Lazarus on a computer: everything works there too, only the robot and his commands live here.</p>
      <p>In the sandbox nobody gives tasks. Your child builds a desk for the robot and writes any program, but only as long as there are minutes. A new lesson or project brings more. Closing the browser changes nothing, and neither does the next day. Now and then a question about old lessons comes, and the game goes on after the answer.</p>
      <p id="saved"></p><h2>Settings</h2>
      ${open === true ? `<div class="rules"><label for="mins">A new lesson brings</label>${choose('mins', PER, per, 'no limit')}<label for="every">A question comes every</label>${choose('every', ASK, ask, 'never')}</div>
      ${per && now ? `<p>The first four lessons are short and bring less. Now there ${left() > 60 ? `are <b>${Math.ceil(left() / 60)}</b> minutes` : left() > 30 ? 'is <b>1</b> minute' : 'are <b>0</b> minutes'} left.</p><div class="two"><button class="btn line" id="give">Give 15 minutes</button><button class="btn line" id="take">Take them all away</button></div>` : ''}
      <p>Lessons open one by one. To look at all of them now, open them here, on this device. Inside a lesson the three steps still open one after another.</p>
      <button class="btn line" id="all">${openAll ? 'Open lessons one by one' : 'Open all lessons'}</button>
      <p>If you tried the lessons yourself, start over before your child begins. The desks of the sandbox and the minutes stay.</p><button class="quiet" id="reset">Start over</button>
      <form class="card" id="newpin"><input id="pin" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="New code" placeholder="New code"><button class="btn line">Change the code</button></form>`
    : `<p>Minutes in the sandbox, questions, opening all lessons and starting over: all this opens with your code.</p><form class="card" id="gate"><input id="pin" class="secret" inputmode="numeric" maxlength="12" autocomplete="off" aria-label="Your code" placeholder="Your code"><button class="btn line">Open</button></form>`}</div>`;
    app.append(o); saved(); const shut = () => { o.remove(); if (view === 'home') home(); $('#grown')?.focus(); }, again = () => { const y = o.firstChild.scrollTop; o.remove(); grown(true); $('#over').firstChild.scrollTop = y; }; o.querySelector('.shut').focus({ preventScroll: true });
    o.onclick = e => { if (e.target === o || e.target.closest('.shut')) shut(); }; o.onkeydown = e => { if (e.key === 'Escape') shut(); };
    if ($('#gate')) $('#gate').onsubmit = e => {
      e.preventDefault(); const i = $('#pin'), t = i.value.trim(); i.value = ''; if (!t) return;
      if (performance.now() < closedTill) { toast('Too many tries. Wait a minute.'); return; }
      if (mixed(t) === (state.rules.code || PIN)) { wrongs = 0; again(); return; }
      if (++wrongs % 3 === 0) closedTill = performance.now() + 60000; toast('This is not the code.');
    };
    if (open !== true) return; const rule = more => { state.rules = { ...state.rules, ...more, t: Date.now() }; save(); };
    $('#mins').onchange = e => { rule({ per: +e.target.value }); again(); toast('Saved.'); }; $('#every').onchange = e => { rule({ ask: +e.target.value }); state.play = { ...bank(), next: pause() }; keepClock(); toast('Saved.'); };
    if ($('#give')) { $('#give').onclick = () => { const p = bank(); state.play = { ...p, got: { ...p.got, ['gift-' + Date.now().toString(36)]: 900 } }; save(); again(); }; $('#take').onclick = () => { state.play = { ...bank(), used: state.play.used + Math.max(0, left()) }; keepClock(); save(); again(); }; }
    $('#all').onclick = () => { openAll = !openAll; write(ALL, openAll); again(); $('#all').focus({ preventScroll: true }); };
    $('#reset').onclick = e => { const b = e.target; if (b.dataset.sure) { state = clean({ epoch: state.epoch + 1, desks: state.desks, disk: Object.fromEntries(Object.entries(state.disk).filter(([k]) => mine(k))), rules: state.rules, play: { got: { hello: Math.max(0, left()) }, used: 0, next: state.play.next } }); keepClock(); save(); home(); return; } b.dataset.sure = 1; b.textContent = 'Delete all programs and parts? Press again'; };
    $('#newpin').onsubmit = e => { e.preventDefault(); const t = $('#pin').value.trim(); if (t.length < 4) { toast('At least four signs, please.'); return; } rule({ code: mixed(t) }); $('#pin').value = ''; toast('The new code is saved. Do not forget it!'); };
  }

  // ---------- lesson and project ----------
  const NAMES = { type: 'Type it', change: 'Change it', memory: 'From memory' };
  let ed = null;
  function lesson(s) {
    leave('lesson');
    const { l, p } = s, at = state.at[s.id], fresh = at === undefined && !done(s.id), warm = l && fresh ? beforeLesson() : [];
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1">${esc(s.name)}</h1>${l ? '<ol class="tabs" id="tabs" aria-label="Steps of the lesson"></ol>' : ''}<button class="quiet" id="rule">${l ? 'Rule' : 'Story'}</button></header>
      <article class="lesson ${p ? 'project' : ''}"><section class="work" id="work"></section>${stageHTML()}</article>`;
    s.warm = false; $('h1').focus({ preventScroll: true }); $('#rule').onclick = () => { if ($('#page')) $('#page .btn').click(); else page(s, 'Back to the program'); };
    if (p) { round(s, p, 0); if (fresh && !ed.value) page(s, 'Start'); return; }
    const start = () => { fingers = false; round(s, l.rounds[0], 0); page(s, 'Let us type!'); };
    if (warm.length) { onStage([{ map: ['..S..'] }], { mode: 'robot' }); steps(s, 'warm'); $('#rule').hidden = true; drill(warm, 'Before we start: what do your fingers remember?', () => { $('#rule').hidden = false; state.at = { ...state.at, [s.id]: 0 }; save(); start(); }); return; }
    if (fresh) { start(); return; }
    const i = Math.min(at || 0, l.rounds.length - 1); round(s, l.rounds[i], i);
  }
  // What is new in this lesson: a page over the editor
  function page(s, button) {
    const { l, p, ch } = s, o = document.createElement('div'); o.className = 'page'; o.id = 'page';
    o.innerHTML = `<h2>${l ? 'New today' : 'The story'}</h2>${(l || p).text.map(t => `<p>${md(t)}</p>`).join('')}${p ? `<div class="win-part">${partSVG(ch.part, done(s.id))}<p>${done(s.id) ? `The robot already has this part: <b>${esc(ch.partName.toLowerCase())}</b>. If you write a better program, he will use it in the Big Run.` : `For this project the robot gets: <b>${esc(ch.partName.toLowerCase())}</b>. Nobody shows you the program. It is all yours!`}</p></div>` : ''}<button class="btn">${button}</button>`;
    const w = $('#work'); w.classList.add('reading'); w.append(o); const b = o.querySelector('.btn'); b.onclick = () => { o.remove(); w.classList.remove('reading'); fit(); if (!TOUCH.matches) ed.focus(); }; b.focus({ preventScroll: true }); fit();
  }
  // The steps of a lesson. While the lesson is not finished, they open only one after another; then all of them are open
  function steps(s, now) {
    const all = done(s.id), at = now === 'warm' ? -1 : state.at[s.id] ?? 0, name = r => NAMES[r.kind], here = now === 'warm' ? 'Warm-up' : name(s.l.rounds[now]); s.warm = s.warm || now === 'warm';
    $('#tabs').innerHTML = (s.warm && !all ? `<li class="${now === 'warm' ? 'on' : 'done'}"><span>${now === 'warm' ? '' : TICK}Warm-up</span></li>` : '') + s.l.rounds.map((r, i) => i === now ? `<li class="on"><span aria-current="step">${name(r)}</span></li>` : `<li class="${all || i < at ? 'done' : i === at ? 'next' : 'lock'}"><button data-i="${i}" ${all || i === at ? '' : 'aria-disabled="true"'}>${all || i < at ? TICK : i === at ? '' : LOCK}${name(r)}</button></li>`).join('');
    for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => { const i = +b.dataset.i; if (all || i === at) { round(s, s.l.rounds[i], i); if (!TOUCH.matches) ed.focus(); } else toast(i < at ? 'You did this step. Finish the lesson, then all steps are open.' : `First finish “${here}”.`); };
  }

  function round(s, r, i) {
    stopRun(); app.classList.remove('running'); $('#work').className = 'work';
    const { l, ch, p } = s, key = `${s.id}:${i}`, sample = r.sample || l?.sample, live = r.kind === 'type' && !l.buggy, showIt = sample && r.kind !== 'memory';
    if (l) steps(s, i);
    const goals = ok => p.goals.map((g, k) => `<li class="${ok[k] ? 'ok' : ''}"><span class="dot">${ok[k] ? TICK : ''}</span>${esc(g)}</li>`).join('');
    $('#work').innerHTML = `<div class="task ${p ? 'list' : ''}">${p ? `<ul class="goals" id="goals">${goals(done(s.id) ? p.goals.map(() => true) : [])}</ul>` : `<p>${md(r.task)}</p>`}</div>
      ${showIt ? `<div class="sample ${l.buggy ? 'buggy' : ''}"><span>${l.buggy ? (r.sample ? 'Gets lost' : 'Has bugs') : 'Sample'}</span><pre id="smp">${sampleHTML(sample)}</pre></div>` : ''}
      <div class="ed" id="ed"></div>
      <div class="acts"><button class="btn" id="run">Run</button><button class="btn line" id="tip">Hint</button>${r.kind === 'memory' ? '<button class="btn line" id="peek">Peek</button>' : ''}<button class="quiet" id="clear">Clear</button></div>`;
    $('#res').innerHTML = ''; $('#log').textContent = '';
    const me = { peeked: false, again: false, fails: 0, v: r.vary ? r.vary[Math.floor(Math.random() * r.vary.length)] : undefined, fresh: true };
    const follow1 = v => { if (live && $('#smp')) $('#smp').innerHTML = sampleHTML(sample, v.split('\n')); };
    const count = v => { const n = v.split('\n').length; if (n !== need.code) { need.code = n; fit(); } };
    Object.assign(need, { sample: showIt ? sample.split('\n').length : 0, code: 0, wide: Math.max(...(sample || r.answer).split('\n').map(x => x.length)), look: !!r.screen });
    ed = editor($('#ed'), done(s.id) && !p ? '' : state.code[key]?.s || '', v => { state.code = { ...state.code, [key]: { t: Date.now(), s: v } }; save(); follow1(v); count(v); }, () => $('#run').click());
    follow1(ed.value); count(ed.value); fit();
    // a long sample goes along with the line that is typed
    const along = () => { const b = $('.sample'), pre = $('#smp'); if (!pre || b.scrollHeight <= b.clientHeight + 1) return; const h = parseFloat(getComputedStyle(pre).lineHeight), y = ed.line * h; if (y < b.scrollTop + h || y + 3 * h > b.scrollTop + b.clientHeight) b.scrollTop = Math.max(0, y - Math.max(h, (b.clientHeight - 2 * h) / 2)); };
    for (const e of ['input', 'keyup', 'click']) $('#code').addEventListener(e, along);
    let level = null; // the level of the next run
    const show = () => { level = levelFor(r, me.v); return onStage([{ ...level, name: p ? [`Stop ${ch.n}`, ch.stop] : null }], { mode: !level.book && !level.screen && level.map.length === 1 && /^\.*S\.*$/.test(level.map[0]) && !r.free ? 'robot' : 'road' }); };
    show();

    // looking at a program for a moment, then typing it from the head
    const glance = (code, sec) => {
      if ($('.glance')) return; const g = document.createElement('div'); g.className = 'glance'; g.innerHTML = `<pre>${paint(code)}</pre><i style="animation-duration:${sec}s"></i>`; $('#ed').append(g); ed.lock(true);
      setTimeout(() => { const here = g.isConnected; g.remove(); if (here) { ed.lock(false); ed.focus(); } }, sec * 1000);
    };
    if ($('#peek')) $('#peek').onclick = () => { me.peeked = true; glance(sample, 6); };
    const hints = p ? [...p.hints] : [r.hint || l.hint]; let h = 0;
    const hint = () => { const t = hints[h++]; $('#tip').textContent = h === hints.length ? 'Show me' : `Hint ${h + 1}`; return `<p>${tell(t)}</p>`; };
    $('#tip').onclick = () => {
      if (h < hints.length) note('hint', hint()); else { me.peeked = r.kind === 'memory' || me.peeked; note(); glance(r.answer, 6 + r.answer.split('\n').length); }
    };
    $('#clear').onclick = e => { const b = e.target; if (b.dataset.old !== undefined) { ed.set(b.dataset.old); delete b.dataset.old; b.textContent = 'Clear'; } else if (ed.value) { b.dataset.old = ed.value; ed.set(''); ed.focus(); b.textContent = 'Undo'; } };

    // First the robot finishes his dance, then the page speaks. False: the child is already somewhere else
    const dance = async move => { const b = $('#run'); b.disabled = true; await move; b.disabled = false; return $('#run') === b; };
    $('#run').onclick = async () => {
      if (run) { stopRun(); idle(); note('', '<p>You stopped the program.</p>'); return; }
      const src = ed.value, btn = $('#run'); ed.mark(0); $('#res').innerHTML = ''; $('#log').textContent = ''; app.classList.add('running');
      if (fingers) { document.activeElement?.blur(); fingers = false; } fit();
      let extra = null;
      try {
        const it = Pascal.compile(src, { units: levelFor(r, me.v).units }), first = src.split('\n').findIndex(x => x.trim()) + 1; extra = it.note;
        if (r.unit && it.unit?.toLowerCase() !== r.unit.toLowerCase()) throw new Pascal.PasError(first, it.unit ? `The toolbox needs the name \`${r.unit}\`.` : `This is a program, but we need a toolbox. The first line is \`unit ${r.unit};\``);
        if (!r.unit && it.unit) throw new Pascal.PasError(first, 'This is a toolbox, but we need a program. A program has no `unit`.');
      } catch (x) { failed(`Bug in line ${x.line}`, x.message, x.line); stage?.no(); return; }
      if (document.activeElement?.id === 'code') document.activeElement.blur();
      if (me.next !== undefined) me.v = me.next; else if (!me.fresh && r.vary) { const o = r.vary.filter(v => v !== me.v); me.v = o[Math.floor(Math.random() * o.length)]; }
      me.next = undefined;
      const my = run = { over: false }; btn.textContent = 'Stop'; btn.classList.add('stop'); ed.lock(true); me.fresh = false;
      if (!await show() || my.over) return;
      await stage.wait(350);
      const [prog, there] = programOf(r, src, stage.levels[0]), pad = keyPad(my, src); if (r.demo) logLine(prog.split('\n').map(x => x.trim()).join(' '));
      const res = await perform(prog, there, my, { answer: askChild(my), key: w => pad.next(w), line: n => { if (!r.demo) ed.at(n); } }); pad.end();
      if (my.over || run !== my) return;
      run = null; idle(); if (r.demo) { res.line = 0; if (res.error) res.error = { line: 0, message: res.error.message.replace(/^The robot does not know the command (\w+).*$/, 'The toolbox has no command `$1` yet.') }; }
      if (res.error) { failed(res.error.line ? `Bug in line ${res.error.line}` : 'Stop!', res.error.message, res.error.line); stage.no(); return; }
      const w = res.world, c = checkContext(Pascal, simulate, r, src, w, me.v), more = extra ? `<small>Line ${extra.line}: ${tell(extra.msg)}</small>` : '';
      const v = p ? p.check(c) : null; if (p) $('#goals').innerHTML = goals(v.goals);
      if (w.stop) { const T = STOPS[w.stop] || ['The gate is closed.', there.secret ? 'It opens for the right message.' : 'First the robot asks your name and your age and says both.']; failed(T[0], w.stop === 'gate' && v?.tip || T[1] + (res.line ? ` Look at line ${res.line}.` : ''), res.line); return; }
      const t = p ? v.tip || (w.atGoal ? null : `Not at the end of the road yet.`) : judge(r, c); me.next = c.worst;
      if (t || (p && !v.goals.every(Boolean))) { if (!await dance(stage.no())) return; const help = ++me.fails === 3 && !h ? hint() : ''; note('', `<p>${tell(t || 'Almost there. Look at the list.')}</p>${help}${more}`); return; }
      if (p) won(v, src, w); else { if (r.disk) keepFiles(w.files); if (r.keep) keepFiles({ [r.keep + '.pas']: src }); passed(more); }
    };

    async function passed(more) {
      const party = stage.cheer(), repeat = r.kind === 'memory' && me.peeked && !me.again, last = i === l.rounds.length - 1, was = done(s.id); let min = 0;
      if (repeat) { me.again = true; me.peeked = false; } else {
        state.at = { ...state.at, [s.id]: Math.max(state.at[s.id] || 0, i + 1) };
        if (last && !was) { bank(); state.done = { ...state.done, [s.id]: Date.now() }; min = earn(s.id); for (const c of l.cards) if (!state.cards[c]) setCard(c, 1); }
        save();
      }
      if (!await dance(party)) return;
      if (repeat) { note('win', '<b>Right!</b><p>You looked at the sample. Now type it one more time without looking.</p><button class="btn" id="more">Type it again</button>'); $('#more').onclick = () => { ed.set(''); note(); ed.focus(); }; return; }
      steps(s, i); const next = STEPS[STEPS.indexOf(s) + 1];
      if (!last) { note('win', `<b>${['Your fingers did it!', 'You changed it by yourself!'][i]}</b><p>${['Now the same program with a new task.', 'Now without the sample. You can do it!'][i]}</p>${more}<button class="btn" id="more">${NAMES[l.rounds[i + 1].kind]}</button>`); $('#more').onclick = () => { round(s, l.rounds[i + 1], i + 1); if (!TOUCH.matches) ed.focus(); }; return; }
      note('win', `<b>From memory! Great.</b><p>${was ? 'You still remember it.' : l.cards.length ? 'These commands will come back in the warm-up tomorrow.' : 'Bugs do not scare you any more.'}</p>${min ? `<p>And ${moreMinutes(min)} in the sandbox!</p>` : ''}${more}<div class="two">${next ? `<a class="btn" href="${next.href}">${next.p ? 'To the project' : 'Next lesson'}</a>` : ''}${min ? '<a class="btn" href="#sandbox">Sandbox</a>' : ''}</div>`);
    }
    async function won(v, src, w) {
      const first = !done(s.id); bank();
      state.done = { ...state.done, [s.id]: state.done[s.id] || Date.now() }; state.runs = { ...state.runs, [ch.n]: { code: src, inputs: w.keys.length ? w.keys.slice(0, 300) : w.heard, v: me.v ?? null, t: Date.now() } }; state.robot = { ...state.robot, ...v.robot, t: Date.now() }; const min = first ? earn(s.id) : 0; save();
      if (!first) { if (await dance(stage.cheer())) note('win', '<b>It works!</b><p>The robot will use this program in the Big Run.</p><a class="btn" href="#big-run">Big Run</a>'); return; }
      const my = run = { over: false }; $('#run').disabled = true; app.classList.add('party'); fit();
      await stage.reveal(ch.part); if (my.over) return; run = null; if (!$('#run')) return; $('#run').disabled = false;
      stage.say(`My ${ch.partName.toLowerCase()} ${/s$/.test(ch.partName) ? 'are' : 'is'} real!`, 60000);
      note('win', `<b>New part: ${esc(ch.partName.toLowerCase())}</b><p>${esc(ch.gift)} Your program is now part of the Big Run.${min ? ` And you get ${moreMinutes(min)} in the sandbox!` : ''}</p><div class="two"><a class="btn" href="#big-run">Big Run</a><a class="btn" href="#robot">Back to the road</a></div>`);
    }
  }

  // ---------- warm-up: type from memory ----------
  function drill(ids, title, finished) {
    const queue = ids.map(id => ({ id, copy: false })); let ok = 0; Object.assign(need, { sample: 0, code: 0, wide: 0, look: false });
    const show = first => {
      const q = queue[0], [what, code] = CARDS[q.id];
      $('#work').innerHTML = `<div class="quiz"><div class="task"><p><b>${esc(title)}</b></p><p class="what">${esc(what)}</p></div>${q.copy ? `<div class="sample copy"><span>It is written like this</span><pre>${paint(code)}</pre></div>` : ''}
        <form class="card" id="card"><input id="line" aria-label="Type the command" ${FIELD} placeholder="Type it here"><button class="btn">Check</button></form><p class="left">${queue.length > 1 ? `${queue.length} to go` : 'The last one'}</p></div>`;
      const i = $('#line'); byHand(i); if (!first || !TOUCH.matches) i.focus({ preventScroll: true }); fit(); // a phone opens its keyboard only after a tap
      $('#card').onsubmit = e => {
        e.preventDefault(); const right = tidy(i.value) === tidy(code), c = state.cards[q.id]; if (!i.value.trim()) return;
        if (right) {
          if (!q.copy) { ok++; if (c.d <= day()) setCard(q.id, c.l + 1); }
          save(); queue.shift(); note(); if (!queue.length) { finished(ok, ids.length); return; }
          Sound.play('yes'); fit(); stage?.settle(); stage?.hop(true); stage?.say(['Yes!', 'Right!', 'Good!', 'You remember!'][ok % 4], 900, true).then(mine => mine && stage.hush()); show(); return;
        }
        stage?.settle(); stage?.no();
        if (!q.copy) { setCard(q.id, 1); save(); q.copy = true; const only = tidy(i.value + ';') === tidy(code); show(); note('', `<p>${only ? 'So close! Only the semicolon is missing. Type it once more.' : 'Not yet. Look at it and type it once more.'}</p>`); return; }
        note('', `<p>Compare every sign: <code>${sampleHTML(code, [i.value])}</code></p>`);
      };
    };
    show(true);
  }
  function warmUp() {
    leave('warm'); const ids = due().slice(0, 8);
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1">Warm-up</h1></header><article class="lesson"><section class="work" id="work"></section>${stageHTML()}</article>`;
    onStage([{ map: ['..S..'] }], { mode: 'robot' });
    const end = (ok, all) => { const now = current(); fingers = false; $('#work').innerHTML = `<div class="quiz"><div class="task"><p class="what">${all ? 'Warm-up done!' : 'Nothing to repeat today'}</p><p>${all ? (ok === all ? 'You remembered everything.' : `You remembered ${ok} of ${all}. The others come back tomorrow.`) : 'Come back tomorrow, or learn something new.'}</p></div><div class="two">${now ? `<a class="btn" href="${now.href}">${now.p ? 'To the project' : 'To the lesson'}</a>` : ''}<a class="btn line" href="#robot">Back to the road</a></div></div>`; fit(); if (all) stage?.cheer(); };
    if (ids.length) drill(ids, 'What do your fingers remember?', end); else end(0, 0);
  }

  // ---------- Big Run: all finished projects, one after another ----------
  async function bigRun() {
    const chs = CHAPTERS.filter(ch => done(ch.project.id) && state.runs[ch.n]);
    if (!chs.length) { location.hash = 'robot'; return; }
    leave('big');
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1">Big Run</h1><p id="where"></p></header><article class="big">${stageHTML()}<aside><p id="who"></p><div class="ed still"><div class="scroll"><div class="sheet"><div class="nums" id="bn"></div><div class="pad"><div class="layer"><i class="row now" hidden></i><pre id="bc"></pre></div></div></div></div></div></aside></article>`; fit();
    const levels = chs.map(ch => ({ ...levelOf(ch.project, state.runs[ch.n].v ?? ch.project.vary?.[0]), name: [`Stop ${ch.n}`, ch.stop], next: ch !== chs[chs.length - 1] })), my = run = { over: false };
    if (!await onStage(levels, { mode: 'follow', at: 0 }) || my.over) return;
    let lines = 0, flew = false; stage.leaving = parts().length === CHAPTERS.length;
    for (let i = 0; i < chs.length; i++) {
      const ch = chs[i], r = state.runs[ch.n], l = stage.levels[i], now = $('.still .now');
      $('#where').textContent = `Stop ${ch.n}: ${ch.stop}`; $('#who').textContent = `Your program “${ch.project.title}” drives the robot.`; $('#log').textContent = '';
      $('#bc').innerHTML = paint(r.code); $('#bn').innerHTML = r.code.split('\n').map((_, k) => `<div>${k + 1}</div>`).join(''); lines += r.code.split('\n').filter(x => x.trim()).length;
      stage.enter(i); stage.frameOn('follow', i); await stage.wait(900); if (my.over) return;
      let k = 0; const pad = keyPad(my, r.code, true);
      const res = await perform(r.code, l, my, { line: n => { now.hidden = !n; now.style.top = `calc(var(--row)*${n - 1} + 8px)`; inView(now); }, answer: async () => { const v = r.inputs[k++] ?? '1'; await stage.wait(700); if (!my.over) logLine(`You: ${v}`, 'you'); await stage.wait(500); return v; },
        key: async () => { pad.open(); const v = r.inputs[k++] ?? 'q'; if (k > r.inputs.length + 9) throw new Pascal.PasError(0, 'He does not know the way out.'); await stage.wait(60); if (!my.over) pad.flash(v); return v; } });
      pad.end(); if (my.over) return; flew = flew || !!res.world.flew;
      now.hidden = true; await stage.wait(700); stage.hush();
      if (i < chs.length - 1) { stage.noMarks = true; stage.put(l.end.x, l.end.z, 0); await stage.go({ path: [{ x: l.end.x + 1, z: l.end.z }, { x: l.end.x + 2, z: l.end.z }] }); if (my.over) return; }
    }
    run = null; await stage.cheer(); if (view !== 'big') return;
    if (stage.leaving && !flew) await stage.flyAway(); stage.leaving = false;
    const next = current();
    note('win', `<b>That was your code!</b><p>${Pascal.count(chs.length, 'project', 'projects')}, ${Pascal.count(lines, 'line', 'lines')}, one road. ${flew ? 'And now he flies!' : 'You typed every letter.'}</p><div class="two"><button class="btn" id="again">Again</button>${next ? `<a class="btn" href="${next.href}">Next: ${esc(next.p ? 'project ' + next.p.title : next.name)}</a>` : ''}</div>`);
    $('#again').onclick = bigRun;
  }

  // ---------- sandbox: the child builds a desk and writes any program ----------
  const DESK_KEY = 'robot-road-desk', deskIds = () => Object.keys(state.desks).filter(id => !state.desks[id].gone).sort((a, b) => state.desks[a].n - state.desks[b].n || (a < b ? -1 : 1));
  const toolSVG = t => `<svg viewBox="${t.id === 'light' ? '-6 -13 72 76' : '-6 -6 72 72'}" aria-hidden="true">${'SFoL<#.'.includes(t.c) ? tileSVG(0, 0) : ''}${t.id === 'robot' ? headSVG(0, 0) : t.id === 'away' ? '<rect x="5" y="5" width="50" height="50" rx="9" fill="#fff" stroke="var(--pen)" stroke-width="3" stroke-dasharray="7 6"/><path d="M20 20L40 40M40 20L20 40" stroke="var(--red)" stroke-width="6" stroke-linecap="round"/>' : squareSVG(t.c, 0, 0, { small: true, now: 'red', on: true })}</svg>`;
  let tool = TOOLS[1], idea = 0;
  function sandbox() {
    if (!freely() && left() <= 0) { lessonFirst(); return; } leave('sandbox'); const ids = deskIds(), last = read(DESK_KEY), old = ids.includes(last) ? last : ids[ids.length - 1];
    openDesk(old, old ? state.desks[old] : { ...NEW_DESKS[0].make(), c: '', n: 1 }, 'program');
  }
  // No minutes left: the desks wait, and the way goes through a lesson
  function lessonFirst() {
    leave('sandbox'); const now = current(), min = portion(Object.keys(state.done).length + 1), ids = deskIds().length;
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1">Sandbox</h1></header><article class="lesson"><section class="work" id="work"><div class="quiz">
      <div class="task"><p class="what">Time for a lesson!</p><p>${ids ? `Your ${Pascal.count(ids, 'desk is', 'desks are').replace(/^1 /, '')} safe. ` : ''}Do the ${Object.keys(state.done).length ? 'next' : 'first'} ${now.p ? 'project' : 'lesson'}, and the sandbox opens for ${min} ${ids ? 'more ' : ''}minutes.</p></div>
      <div class="two"><a class="btn" href="${now.href}">Next: ${esc(now.p ? 'project ' + now.p.title : now.name)}</a><a class="btn line" href="#robot">Back to the road</a></div></div></section>${stageHTML()}</article>`;
    $('h1').focus({ preventScroll: true }); sandbox.wake = () => { if (freely() || left() > 0) sandbox(); }; fit(); onStage([{ map: ['..S..'] }], { mode: 'robot' }).then(ok => ok && stage.say('What shall we learn today?', 60000));
  }
  const newId = () => 'd' + Date.now().toString(36), newNumber = () => { const used = deskIds().map(id => state.desks[id].n); let n = 1; while (used.includes(n)) n++; return n; };
  function openDesk(id, k, mode) {
    leave('sandbox'); const hello = !id; id = id || newId(); write(DESK_KEY, id); let back = [], brush = null, first = null, before = null, was = ''; // back: for Undo
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1"></h1><ol class="tabs" id="tabs"></ol><span class="clock" id="clock" role="timer" aria-label="Minutes in the sandbox"></span><button class="quiet" id="desks">My desks</button></header>
      <article class="lesson sandbox"><section class="work" id="work"></section>${stageHTML()}</article>`;
    const keep = more => { k = { ...k, ...more, t: Date.now() }; state.desks = { ...state.desks, [id]: k }; save(); }, title = () => { $('h1').textContent = deskName(k, k.n); }, source = () => { const { boxes } = myDisk(); return [k.c, ...Object.keys(boxes).filter(b => new RegExp(`\\buses\\b[^;]*\\b${b}\\b`, 'i').test(k.c)).map(b => boxes[b])].join('\n'); };
    const show = glide => { const whole = mode === 'build', l = deskLevel(k, { src: source(), files: myDisk().files, whole }); was = JSON.stringify(deskNeeds(k, source())); return onStage([l], { mode: whole ? 'build' : l.map.join('').length === 1 && !l.screen && !l.book && !l.signal ? 'robot' : 'road', glide }); };
    title(); showClock(); $('h1').focus({ preventScroll: true }); $('#desks').onclick = () => desksSheet(id, k);
    sandbox.wake = () => { if (state.desks[id] ? state.desks[id].gone : deskIds().length) sandbox(); }; // the desks of another device have come

    const go = (to, glide) => {
      stopRun(); mode = to; app.classList.remove('running'); app.classList.toggle('building', to === 'build'); $('#log').textContent = ''; note(); if (stage) { stage.hand = null; stage.point(null); } $('#words')?.remove();
      $('#tabs').innerHTML = [['program', 'Program'], ['build', 'Build']].map(([m, name]) => m === to ? `<li class="on"><span aria-current="step">${name}</span></li>` : `<li class="next"><button>${name}</button></li>`).join('');
      $('#tabs button').onclick = () => go(to === 'build' ? 'program' : 'build', true);
      const host = $('#stage'), tab = to === 'build'; host.onkeydown = null; for (const [name, v] of [['tabindex', 0], ['role', 'application'], ['aria-label', 'The desk. The arrow keys move, Enter puts a thing.']]) if (tab) host.setAttribute(name, v); else host.removeAttribute(name); if (to === 'build') build(); else program(); show(glide).then(ok => { if (ok && to === 'build') handOn(); });
    };

    // ----- the program -----
    function program() {
      $('#work').innerHTML = `<div class="ed" id="ed"></div><div class="acts"><button class="btn" id="run">Run</button><button class="btn line" id="book">Words</button><button class="btn line" id="idea">Idea</button><button class="quiet" id="clear">Clear</button></div>`;
      const count = () => { const n = k.c.split('\n').length; if (n !== need.code) { need.code = n; fit(); } }; Object.assign(need, { sample: 0, code: 0, wide: 30, look: true });
      ed = editor($('#ed'), k.c, v => { if (v.length > 20000) toast('This program is very long. The end of it is not saved.'); keep({ c: v.slice(0, 20000) }); title(); count(); if (!run && JSON.stringify(deskNeeds(k, source())) !== was) show(true); }, () => $('#run').click()); count(); // the word pixel: the big screen comes at once
      $('#book').onclick = wordsPage; $('#idea').onclick = () => {
        const far = openAll ? 10 : Math.max(1, current()?.ch.n || 10), list = IDEAS.filter(([n]) => n <= far).reverse(), t = list[idea++ % list.length][1]; note('hint', `<b>Idea</b><p>${md(t)}</p>`);
      };
      $('#clear').onclick = e => { const b = e.target; if (b.dataset.old !== undefined) { ed.set(b.dataset.old); delete b.dataset.old; b.textContent = 'Clear'; } else if (ed.value) { b.dataset.old = ed.value; ed.set(''); ed.focus(); b.textContent = 'Undo'; } };
      $('#run').onclick = play; if (!TOUCH.matches) ed.focus();
    }
    async function play() {
      if (run) { stopRun(); idle(); note('', '<p>You stopped the program.</p>'); return; }
      const src = ed.value, btn = $('#run'); ed.mark(0); note(); $('#words')?.remove(); $('#log').textContent = ''; app.classList.add('running'); if (fingers) { document.activeElement?.blur(); fingers = false; } fit();
      const { boxes, files } = myDisk(); let it; try { it = Pascal.compile(src, { units: boxes }); } catch (x) { failed(`Bug in line ${x.line}`, x.message, x.line); stage?.no(); return; }
      if (it.unit) { keepMine({ [it.unit.toLowerCase() + '.pas']: src }); stage?.cheer(); note('win', `<b>Your toolbox ${esc(it.unit)} is ready</b><p>Every program on your desks can use it: <code>uses ${esc(it.unit)};</code></p>`); return; }
      if (document.activeElement?.id === 'code') document.activeElement.blur();
      const my = run = { over: false }; btn.textContent = 'Stop'; btn.classList.add('stop'); ed.lock(true);
      if (!await show() || my.over) return; await stage.wait(250);
      const level = { ...stage.levels[0], units: boxes, files }, pad = keyPad(my, src, false, true); let seen = 0;
      const line = (n, now) => { const t = performance.now(); if (now || t - seen > 30) { seen = t; ed.at(n); } }, res = await perform(src, level, my, { answer: askChild(my), key: w => pad.next(w), pressed: () => pad.pressed(), line, free: true }); pad.end(); keepMine(res.world.files);
      if (my.over || run !== my) return; run = null; idle(); const w = res.world;
      if (res.error) { failed(res.error.line ? `Bug in line ${res.error.line}` : 'Stop!', res.error.message, res.error.line); stage.no(); return; }
      if (w.stop) { const [head, text] = STOPS[w.stop]; failed(head, text + (res.line ? ` Look at line ${res.line}.` : ''), res.line); return; }
      if (!res.did) note('', '<p>The program is over, but he had nothing to do.</p>'); else if (w.goal && w.atGoal && w.steps && !w.pins.size) stage.cheer(); else stage.nudge();
    }
    // The dictionary lies over the robot, so that the child can look and type
    function wordsPage() {
      if ($('#words')) { $('#words').remove(); return; } const o = document.createElement('section'); o.id = 'words'; o.className = 'words'; o.setAttribute('aria-label', 'Words'); const known = new Set(ROBOT_WORDS.map(w => w[0]));
      const list = all => `<dl>${all.map(([code, what]) => `<div><dt>${paint(code)}</dt><dd>${esc(what)}</dd></div>`).join('')}</dl>`, group = (name, all, open) => all.length ? `<details ${open ? 'open' : ''}><summary>${esc(name)}</summary>${list(all)}</details>` : '';
      const mine = Object.entries(myDisk().boxes).map(([name, src]) => [`uses ${(src.match(/unit\s+(\w+)/i) || [])[1] || name};`, [...src.split(/\bimplementation\b/i)[0].matchAll(/\b(?:procedure|function)\s+([^;]+);/gi)].map(m => m[1].replace(/\s+/g, ' ')).join(', ') || 'Your toolbox']); // what is in the toolboxes of the child
      o.innerHTML = `${SHUT}<h2>Words</h2>${group('My toolboxes', mine, true)}${group('The robot', ROBOT_WORDS, true)}${CHAPTERS.map(ch => group(ch.title, ch.lessons.flatMap(l => l.cards).map(c => [CARDS[c][1], CARDS[c][0]]).filter(w => !known.has(w[0])))).join('')}`;
      $('.sandbox').append(o); o.querySelector('.shut').onclick = () => { o.remove(); $('#book')?.focus(); }; o.onkeydown = e => { if (e.key === 'Escape') { o.remove(); $('#book')?.focus(); } }; o.querySelector('.shut').focus({ preventScroll: true });
    }

    // ----- the desk -----
    function build() {
      $('#work').innerHTML = `<div class="tools" id="tools" role="radiogroup" aria-label="What to put on the desk">${TOOLS.map(t => `<button role="radio" data-id="${t.id}">${toolSVG(t)}<b>${t.name}</b></button>`).join('')}</div><p class="about" id="about"></p><div class="acts"><button class="btn" id="run">Run</button><button class="btn line" id="undo">Undo</button><button class="btn line" id="empty">Empty desk</button></div>`;
      const pick = t => { tool = t; for (const b of document.querySelectorAll('#tools button')) b.setAttribute('aria-checked', b.dataset.id === t.id); about(t.tip); }; pick(tool); undoable(); need.code = 0; fit();
      $('#tools').onclick = e => { const b = e.target.closest('button'); if (b) { pick(TOOLS.find(t => t.id === b.dataset.id)); Sound.play('key'); } };
      $('#undo').onclick = () => { const b = back.pop(); if (b) { change(b.m, b.d); Sound.play('page'); } undoable(); };
      $('#empty').onclick = () => { const m = k.m.map(r => r.replace(/[^S]/g, ' ')); if (m.join() === k.m.join()) return; back.push({ m: k.m, d: k.d }); change(m, k.d); Sound.play('page'); undoable(); };
      $('#run').onclick = () => { go('program', true); $('#run').click(); };
    }
    const about = tip => { $('#about').innerHTML = `<b>${tool.name}.</b> ${md(tip)}`; }, undoable = () => { $('#undo').disabled = !back.length; }, change = (m, d) => { if (m === k.m && d === k.d) return false; keep({ m, d }); stage.change(m, d); return true; };
    // The finger, or the arrow keys, on the squares
    function handOn() {
      const put = ({ x, z }) => { if (change(putOn(k.m, x, z, brush), k.d)) { Sound.play(brush === ' ' ? 'empty' : 'dot', x + 7 - z); if (wordHere(brush)) about(wordHere(brush)); } }, same = c => tool.c === ' ' ? c !== 'S' : tool.c === '<' ? '<>'.includes(c) : tool.c === '1' ? c > '0' && c < '7' : c === tool.c;
      const hand = stage.hand = {
        holds: same,
        down(q) {
          brush = first = null; before = { m: k.m, d: k.d }; if (!q) return; const c = k.m[q.z][q.x], onRoad = tool.c === '.' && 'oFL<>#'.includes(c);
          if (tool.c === 'S') { if (c === 'S') { change(k.m, 'ESWN'['ESWN'.indexOf(k.d) + 1] || 'E'); Sound.play('turn', 1); } else { change(putOn(k.m, q.x, q.z, 'S'), k.d); Sound.play('hop'); } return; }
          // A line may begin on the robot or on a thing: only a tap changes that square
          brush = tool.c !== ' ' && same(c) ? c : tool.c; if (c === 'S' || onRoad || tool.c !== ' ' && same(c)) first = { ...q, c }; else put(q);
        },
        move(q) { if (first && (q.x !== first.x || q.z !== first.z)) first = null; if (brush !== null && !first && !(brush === '.' && 'oFL<>#'.includes(k.m[q.z][q.x]))) put(q); }, // a road goes under the pins and the flag
        busy: () => before !== null, up() { if (first && first.c === 'S') toast('The robot stands here. Take the tool Robot and put him on another square.'); else if (first) { brush = afterTap(first.c, tool.c); put(first); } brush = first = null; if (before && (before.m !== k.m || before.d !== k.d)) { back = [...back.slice(-59), before]; undoable(); } before = null; },
      };
      const host = $('#stage'); let at = null; host.onkeydown = e => {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], s = stage.here.start; if (!way && e.key !== 'Enter' && e.key !== ' ' || e.target !== host) return; e.preventDefault();
        at = at || s; if (way) at = stage.square(at.x + way[0], at.z + way[1]) || at; else { hand.down(at); hand.up(); } stage.point(at);
      }; host.onblur = () => { at = null; stage?.point(null); };
    }
    go(mode);
    const told = freely() ? '' : `You have ${Pascal.count(Math.max(1, Math.ceil(left() / 60)), 'minute', 'minutes')} here, and every new lesson brings more.`, knows = read('robot-road-told'); if (told) write('robot-road-told', true); // about the clock only once
    if (hello) note('', `<b>Your own desk</b><p>Build a road, then write any program. All words work here, and nobody gives you tasks. ${told}</p>`); else if (told && !knows) note('', `<b>The sandbox has a clock now</b><p>${told} Now and then I ask you something.</p>`);
  }
  // ----- a question now and then: the right answer lets the child play on -----
  const asked = [];
  function quizTime() {
    const was = document.activeElement, my = run, o = document.createElement('div'), passed = STEPS.filter(s => s.l && done(s.id)).map(s => s.id); let misses = 0; if (!passed.length) return;
    if (my) my.hold = new Promise(go => { my.go = () => { my.hold = null; go(); }; }); o.className = 'over question'; o.id = 'question'; app.append(o); for (const el of app.children) if (el !== o) el.inert = true; Sound.play('look');
    const keepIn = e => { if (!o.isConnected) removeEventListener('focusin', keepIn); else if (!o.contains(e.target)) o.querySelector('input,button')?.focus(); }; addEventListener('focusin', keepIn);
    const end = () => { o.remove(); for (const el of app.children) el.inert = false; state.play = { ...bank(), next: pause() }; keepClock(); save(); my?.go(); Sound.play('yes'); toast('Right! Play on.'); hand = performance.now(); if (was?.isConnected) was.focus({ preventScroll: true }); };
    const paper = (top, body) => { o.innerHTML = `<div role="dialog" aria-modal="true" aria-label="A question" tabindex="-1"><p class="left">${misses ? 'One more question' : 'Answer the question, and you can play on'}</p><h2>${top}</h2>${body}<a class="quiet" href="#robot">Back to the road</a></div>`; if (stage && !my) { stage.settle(); stage.hush(); } };
    const field = (label, number) => `<form class="card" id="reply1"><input aria-label="${label}" placeholder="${label}" ${FIELD} ${number ? 'inputmode="numeric"' : ''}><button class="btn">Check</button></form><p class="say1" id="say1" aria-live="polite"></p>`;
    const say = t => { $('#say1').innerHTML = t; }, box = () => o.querySelector('input'), ready = () => { (TOUCH.matches || !box() ? o.firstChild : box()).focus({ preventScroll: true }); o.firstChild.scrollTop = 0; };
    const miss = (right, why) => { misses++; Sound.play('empty'); o.querySelector('.card,.options').insertAdjacentHTML('afterend', `<div class="why"><p><b>Not quite.</b> The right answer is <code>${esc(right)}</code></p><p>${md(why)}</p><button class="btn">Next question</button></div>`); for (const b of o.querySelectorAll('.card input,.card button,.options button')) b.disabled = true; const b = o.querySelector('.why .btn'); b.onclick = next; b.focus(); };

    function command() { // like the warm-up: type it from memory; after a mistake copy it once
      const all = cardIds(), old = due(), from = [old, all].map(l => l.filter(id => !asked.includes(id))).find(l => l.length) || all, id = from[Math.floor(Math.random() * from.length)], [what, code] = CARDS[id]; asked.push(id); let copy = false;
      paper(esc(what), `<p>Type the command.</p><div class="sample copy" hidden><span>It is written like this</span><pre>${paint(code)}</pre></div>${field('Type it here')}`); byHand(box()); ready();
      $('#reply1').onsubmit = e => {
        e.preventDefault(); const t = box().value, card = state.cards[id]; if (!t.trim()) return;
        if (tidy(t) === tidy(code)) { if (!copy && card.d <= day()) setCard(id, card.l + 1); end(); return; }
        if (copy) { say(`Compare every sign: <code>${sampleHTML(code, [t])}</code>`); return; }
        copy = true; setCard(id, 1); save(); Sound.play('empty'); o.querySelector('.sample').hidden = false; say(tidy(t + ';') === tidy(code) ? 'So close! Only the semicolon is missing. Type it once more.' : 'Not yet. Look at it and type it once more.'); box().value = ''; box().focus();
      };
    }
    function next() {
      if (cardIds().length && (misses > 1 || Math.random() < 0.4)) { command(); return; } // after two mistakes: something he can always do, copy a command
      const q = nextQuestion(passed, asked.slice(-14)); asked.push(q.i); const code = q.code ? `<pre class="code">${paint(q.code).split('\n').map((l, i) => q.numbers ? `<i>${i + 1}</i>${l}` : l).join('\n')}</pre>` : '';
      if (!q.options) {
        paper(md(q.ask), `${code}${field('Your answer', /^\d+$/.test(q.right))}`); ready();
        $('#reply1').onsubmit = e => { e.preventDefault(); const r = isRight(q, box().value); if (r.tip) say(r.tip); else if (r.ok) end(); else { say(''); miss(q.right, q.why); } }; return;
      }
      const look = q.options.every(x => /[;=()[\]<>]|\.\w|^\W$|^(begin|end)\b|^\d+ \S+ \d+$/.test(x)) ? 'code' : '';
      paper(md(q.ask), `${code}<div class="options ${look} ${Math.max(...q.options.map(x => x.length)) > 19 ? 'long' : ''}">${q.options.map(x => `<button>${esc(x)}</button>`).join('')}</div>`); ready();
      o.querySelector('.options').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.textContent === q.right) { end(); return; } b.classList.add('bad'); [...b.parentNode.children].find(x => x.textContent === q.right).classList.add('good'); miss(q.right, q.why); };
    }
    next();
  }
  // All desks: open one, make a new one, copy or delete one
  function desksSheet(now, shown) {
    const o = document.createElement('div'); o.className = 'over'; o.id = 'over'; const all = deskIds().map(id => [id, state.desks[id]]); if (!all.some(([id]) => id === now)) all.push([now, shown]);
    const fresh = Object.fromEntries(NEW_DESKS.map(t => [t.id, t.make(Math.random)])); // the maze in the picture is the maze he gets
    o.innerHTML = `<div class="wide" role="dialog" aria-modal="true" aria-label="My desks">${SHUT}<h2>My desks</h2><ol class="desks">${all.map(([id, k]) => `<li class="${id === now ? 'on' : ''}" data-id="${id}"><button class="open">${deskSVG(k.m, DIRS[k.d], k.s)}<b>${esc(deskName(k, k.n))}</b></button><div><button class="quiet copy">Copy</button><button class="quiet gone">Delete</button></div></li>`).join('')}</ol>
      <h2>New desk</h2><ol class="desks new">${NEW_DESKS.map(({ id, name }) => `<li data-new="${id}"><button class="open">${deskSVG(fresh[id].m, DIRS[fresh[id].d], fresh[id].s)}<b>${name}</b></button></li>`).join('')}</ol></div>`;
    app.append(o); const shut = () => { o.remove(); $('#desks')?.focus(); }; o.querySelector('.shut').focus({ preventScroll: true }); o.onkeydown = e => { if (e.key === 'Escape') shut(); };
    const make = k => { if (deskIds().length >= 30) { toast('You have 30 desks. Delete an old one first.'); return; } const id = newId(), n = newNumber(); state.desks = { ...state.desks, [id]: { ...k, n, t: Date.now() } }; save(); openDesk(id, state.desks[id], k.m.join('').trim() === 'S' && !k.s ? 'build' : 'program'); };
    o.onclick = e => {
      if (e.target === o || e.target.closest('.shut')) { shut(); return; } const li = e.target.closest('li'), b = e.target.closest('button'); if (!li || !b) return;
      if (li.dataset.new) { make({ ...fresh[li.dataset.new], c: '' }); return; }
      const id = li.dataset.id, k = state.desks[id] || shown;
      if (b.matches('.open')) { if (id === now) shut(); else openDesk(id, k, 'program'); return; }
      if (b.matches('.copy')) { make(k); return; }
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really?'; return; }
      state.desks = { ...state.desks, [id]: { gone: 1, t: Date.now() } }; save(); if (id === now) { sandbox(); desksSheet(read(DESK_KEY), state.desks[read(DESK_KEY)] || { ...NEW_DESKS[0].make(), c: '', n: 1 }); } else { o.remove(); desksSheet(now, shown); }
    };
  }

  // ---------- where to go ----------
  function route() {
    const h = location.hash, m = h.match(/^#(lesson|project)-(\d+)(?:-(\d+))?$/), s = m && STEPS.find(x => x.id === (m[1] === 'project' ? `${m[2]}-p` : `${m[2]}-${m[3]}`));
    if (s && unlocked(s)) { lesson(s); return; }
    if (h === '#warm-up') { warmUp(); return; }
    if (h === '#big-run') { bigRun(); return; }
    if (h === '#sandbox') { sandbox(); return; }
    if (h === '#parents-new-code') { state.rules = { ...state.rules, code: '', t: Date.now() }; save(); try { history.replaceState(null, '', '#robot'); } catch { /* the address stays */ } home(); grown(); return; } // the first code works again
    if (s) try { history.replaceState(null, '', '#robot'); } catch { /* the lesson is still closed: stay on the road */ }
    home();
  }
  const boot = d => { if (d?.state) state = merge(state, clean(d.state)); const fresh = !state.play; takeClock(); bank(); if (fresh) save(); addEventListener('hashchange', route); route(); connect(); };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ state }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
