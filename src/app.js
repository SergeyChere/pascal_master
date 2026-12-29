// ===== The page: home, lessons, projects, warm-up, Big Run =====
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  // Pascal inside a message is shown in the code font
  const known = new Set('writeln readln turnleft turnright randomize random integer div mod var begin'.split(' '));
  function tell(s) {
    const kept = [], code = c => `\u0001${kept.push(c) - 1}\u0002`, second = (m, a, b, c = '') => a + code(b) + (typeof c === 'string' ? c : '');
    return esc(String(s)
      .replace(/\b(?:writeln|write|readln|go|random|not)\([^)]*\)(?: \+ \w+)?;?|\b[a-z]\w* := [^.;]+;|\b[a-z]\w*: (?:string|integer);|\bfor i := 1 to 10 do\b|\(a > 1\) (?:and|or) \(b < 5\)|\b(?!sign )\w+(?: [+*] \w+)+/g, m => code(m))
      .replace(/(: )('[^']*')/g, second).replace(/(: |must be )(end[.;])(?= with|$)/g, second)
      .replace(/(Did you mean )([^?\u0001]+)(\?)/g, second).replace(/(Your keyboard is in Russian: \S+ is )(\w+)(\.)/, second)
      .replace(/(\b(?:no box|[Tt]he box|the command|[Tt]he word) )([A-Za-z_]\w*)(?= is\b| has\b| yet| does| again|[.,?]|$)/g, (m, a, b) => ['integer', 'for', 'and'].includes(b) ? m : a + code(b))
      .replace(/\b[A-Za-z]+\b;?/g, m => known.has(m.replace(';', '').toLowerCase()) ? code(m) : m))
      .replace(/\u0001(\d+)\u0002/g, (m, n) => `<code>${esc(kept[n])}</code>`);
  }
  const TICK = '<svg viewBox="0 0 24 24"><path d="M5 13 L10 18 L20 6"/></svg>', LOCK = '<svg viewBox="0 0 24 24"><path d="M6 11 H18 V20 H6Z M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11"/></svg>', BACK = '<svg viewBox="0 0 24 24"><path d="M15 4 L7 12 L15 20"/></svg>';
  const app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const open = CHAPTERS.filter(ch => !ch.soon);
  // everything the child does, in order: lessons, then the project of the chapter
  const STEPS = open.flatMap(ch => [...ch.lessons.map(l => ({ id: l.id, ch, l, href: `#lesson-${l.id}`, name: l.title })), { id: ch.project.id, ch, p: ch.project, href: `#project-${ch.n}`, name: `Project: ${ch.project.title}` }]);

  // ---------- progress ----------
  // Saved in this browser at once; if the page is open in a Claude account, also there, so all devices share one robot.
  const KEY = 'robot-road-1', ALL = 'robot-road-all';
  const clean = s => ({ epoch: +s?.epoch || 0, typed: +s?.typed || 0, done: { ...s?.done }, at: { ...s?.at }, cards: { ...s?.cards }, runs: { ...s?.runs }, code: { ...s?.code }, robot: { ...s?.robot } });
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* no storage here: play without saving */ } };
  const canon = v => v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => k + ':' + canon(v[k])).join()}}` : JSON.stringify(v);
  let state = clean(read(KEY)), openAll = read(ALL) === true;
  function merge(a, b) { // epoch grows when somebody starts over
    if (a.epoch !== b.epoch) return clean(a.epoch > b.epoch ? a : b);
    const newer = (x, y) => { const o = { ...x }; for (const [k, v] of Object.entries(y)) if (!o[k] || (v.t || 0) > (o[k].t || 0)) o[k] = v; return o; };
    const at = { ...a.at }; for (const [k, v] of Object.entries(b.at)) at[k] = Math.max(at[k] ?? 0, v);
    return clean({ epoch: a.epoch, typed: Math.max(a.typed, b.typed), done: { ...b.done, ...a.done }, at, cards: newer(a.cards, b.cards), runs: newer(a.runs, b.runs), code: newer(a.code, b.code), robot: (b.robot.t || 0) > (a.robot.t || 0) ? b.robot : a.robot });
  }
  let cloud = null, timer = 0;
  function save() { write(KEY, state); clearTimeout(timer); timer = setTimeout(push, 1500); }
  async function push() {
    if (!cloud || cloud.busy || cloud.off) return;
    const now = canon(state), empty = !state.epoch && !Object.keys(state.done).length && !Object.keys(state.at).length && !Object.keys(state.code).length;
    if (empty || now === cloud.last) return;
    cloud.busy = true;
    try { await cloud.ref.set(clean(state)); cloud.last = now; } catch { cloud.off = true; }
    cloud.busy = false;
    if (!cloud.off && canon(state) !== cloud.last) { clearTimeout(timer); timer = setTimeout(push, 1500); }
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
        cloud = cloud || { ref, busy: false }; cloud.last = remote ? canon(remote) : '';
        if (remote) state = merge(state, remote);
        write(KEY, state);
        if (canon(state) !== cloud.last) { clearTimeout(timer); timer = setTimeout(push, 1500); }
        if (key() !== before && view === 'home') home();
        saved();
      }, () => { cloud = null; saved(); });
    } catch { cloud = null; }
  }
  const done = id => !!state.done[id];
  const parts = () => open.filter(ch => done(ch.project.id)).map(ch => ch.part);
  const current = () => STEPS.find(s => !done(s.id));
  const unlocked = s => openAll || done(s.id) || STEPS.slice(0, STEPS.indexOf(s)).every(x => done(x.id));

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
    host.classList.add('on'); stage.attach(host); stage.speed = speed(); stage.setParts(parts()); stage.load(levels, opts); room(); return true;
  }
  const speed = () => +read('robot-road-speed') || 1;
  const soundIcon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M3 9.5 H7 L12 5 V19 L7 14.5 H3Z"/>${Sound.on ? '<path d="M15.5 9 Q18 12 15.5 15 M18 6 Q22.5 12 18 18"/>' : '<path d="M16 9.5 L21 14.5 M21 9.5 L16 14.5"/>'}</svg>`;
  const stageHTML = () => `<div class="stage" id="stage"><div class="knobs"><button class="sound" aria-label="Sound" aria-pressed="${Sound.on}">${soundIcon()}</button><button class="speed" aria-label="Robot speed">×${speed()}</button></div><p class="wake">The robot is waking up…</p><ul class="log" id="log" aria-live="polite"></ul><form class="ask" id="ask" hidden><label for="reply"></label><input id="reply" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button>Answer</button></form><div class="notes" id="res" aria-live="polite"></div></div>`;
  app.addEventListener('click', e => { const b = e.target.closest('.sound'); if (!b) return; Sound.set(!Sound.on); b.innerHTML = soundIcon(); b.setAttribute('aria-pressed', Sound.on); });
  app.addEventListener('click', e => { const b = e.target.closest('.speed'); if (!b) return; const v = speed() === 1 ? 2 : 1; write('robot-road-speed', v); b.textContent = '×' + v; if (stage) stage.speed = v; });
  // What the page says stands under the robot. An empty text takes it away
  const SHUT = '<button class="shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6 L18 18 M18 6 L6 18"/></svg></button>';
  function note(kind, html) { $('#res').innerHTML = html ? `<div class="res ${kind}">${kind === 'win' ? '' : SHUT}${html}</div>` : ''; fit(); }
  app.addEventListener('click', e => { if (e.target.closest('.res .shut')) note(); });

  // ---------- the window: the game always fits into it ----------
  const NARROW = matchMedia('(max-width:859px) and (min-height:521px),(max-width:639px)'), TOUCH = matchMedia('(pointer:coarse)'), PHONE = TOUCH.matches && Math.min(screen.width, screen.height) < 600;
  const need = { sample: 0, code: 0, wide: 0 }; // lines of the sample, lines of the program, the longest line
  const between = (a, x, b) => Math.max(a, Math.min(b, x));
  function fit() {
    const vv = window.visualViewport, whole = document.documentElement.clientHeight; // a keyboard on the screen makes the visible part smaller
    app.classList.toggle('typing', fingers && (PHONE || (!!vv && vv.height < whole * 0.75)));
    if (vv && vv.scale < 1.05) { app.style.height = `${vv.height}px`; app.style.top = `${vv.offsetTop}px`; }
    const side = $('.side'), ch = $('#ch');
    if (side) { // the stops of the road are as big as the list of five lessons leaves them
      const li = ch.querySelectorAll('li'), five = li.length ? (5 - li.length) * li[0].offsetHeight : 0, gap = parseFloat(getComputedStyle(side).rowGap), list = ch.offsetHeight && getComputedStyle(ch).position !== 'absolute' ? ch.scrollHeight + 6 + five + gap : 0;
      side.style.setProperty('--tile', `${Math.floor(between(40, (side.clientHeight - $('.go').offsetHeight - list - gap - 8) / 2, 120))}px`);
    }
    const box = $('.lesson'), work = $('#work');
    if (box && work) {
      const narrow = NARROW.matches, keys = app.classList.contains('typing'), running = app.classList.contains('running'), all = box.clientHeight, gap = parseFloat(getComputedStyle(work).rowGap) || 10;
      const page = $('#page'), code = $('#ed'), kids = [...work.children].filter(c => c.offsetHeight && c !== page), sample = work.querySelector('.sample')?.offsetHeight ? need.sample : 0, own = Math.max(4, need.sample, need.code) + 1;
      const rest = kids.reduce((h, c) => h + (c.matches('.sample,.ed') ? 0 : c.offsetHeight), gap * (kids.length - 1)) + (code ? 22 : 0) + (sample ? 22 : 0) + (narrow ? gap : 0);
      // letters as big as the window allows; on a touch screen not under 16, or the browser zooms in
      const least = TOUCH.matches ? 16 : 13, low = TOUCH.matches ? 22 : 19, letters = need.wide * 0.602 || 1, robot = narrow && !keys ? all * (running ? 0.5 : 0.4) : 0;
      const line = n => between(low, Math.floor((all - rest - robot) / n), 28), type = (row, wide) => Math.min(17, Math.max(least, row * 0.66), Math.max(least, wide / letters));
      // the sample above the program, or side by side like an open book: what gives bigger letters
      const half = work.clientWidth / 2 - 56; let row = line(code ? sample + own : 1), size = type(row, work.clientWidth - 72); const book = !!sample && half / letters >= Math.max(14.5, least) && type(line(own), half) > size + 0.4 || (!!sample && narrow && half / letters >= least);
      if (book) { row = line(own); size = type(row, half); } work.classList.toggle('book', book);
      const small = narrow && !book ? row - 3 : row; // the sample may be a bit smaller than the program
      code?.style.setProperty('--rows', own); for (const [k, v] of [['row', row], ['size', size], ['srow', small], ['ssize', Math.min(size, small * 0.72)]]) box.style.setProperty(`--${k}`, `${v.toFixed(1)}px`);
      if (!narrow) box.style.gridTemplateRows = ''; else if (keys) box.style.gridTemplateRows = 'auto minmax(0,1fr)'; else {
        const lines = !code ? 0 : own * row + (book ? 0 : sample * small), tight = rest + 3 * row + (sample && !book ? 2 * small : 0);
        const text = page && [...page.children].reduce((h, c) => h + c.offsetHeight + 12, 32 + gap);
        box.style.gridTemplateRows = `${Math.round(between(Math.min(all * (page ? 0.3 : running ? 0.5 : 0.28), page ? all : all - tight), all - (page ? text : rest + lines), all * 0.64))}px minmax(0,1fr)`;
      }
    }
    room();
  }
  // The road moves up, so that a message or a question does not hide it
  function room() {
    const host = $('#stage'); if (!host) return;
    const top = [$('#ask'), $('#res .res')].find(x => x && x.offsetHeight), px = top && !(NARROW.matches && app.classList.contains('typing')) ? top.offsetHeight + 12 : 0;
    host.style.setProperty('--pad', `${px}px`); stage?.room(px);
  }
  addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit); document.fonts?.ready.then(fit);
  // On a phone the keyboard takes half of the screen: while the child types, the code gets all the rest
  let fingers = false, calmDown = 0;
  app.addEventListener('focusin', e => { if (!e.target.matches('#code,#line')) return; clearTimeout(calmDown); app.classList.remove('running'); fingers = TOUCH.matches; fit(); });
  app.addEventListener('focusout', e => { if (e.target.matches('#code,#line')) calmDown = setTimeout(() => { fingers = false; fit(); }, 250); }); // later, so that a tap on a button still hits it

  // ---------- running a program ----------
  function logLine(t, who = '') { const u = $('#log'); if (!u) return; u.insertAdjacentHTML('beforeend', `<li class="${who}">${esc(t)}</li>`); while (u.children.length > 4) u.firstChild.remove(); }
  // Runs the child's program for real: the robot talks, listens and drives, line by line.
  async function perform(src, level, me, { answer, line }) {
    const world = new World(level), res = { world, error: null, line: 0 }; let v, buf = '', ticks = 0, n = 0;
    const speak = async t => { logLine(t); await stage.say(t); };
    try {
      const it = Pascal.compile(src).start();
      for (let r = it.next(); !r.done; r = it.next(v)) {
        const e = r.value; v = undefined;
        if (me.over) return res;
        if (e.tick) { if (++ticks > 900) throw new Pascal.PasError(e.line || res.line, 'The program never ends. The robot is tired!'); if (ticks % 30 === 0) await new Promise(q => setTimeout(q)); continue; }
        if (++n > 400) throw new Pascal.PasError(e.line, 'The robot does this again and again and never stops.');
        res.line = e.line; line(e.line);
        if (e.need) { v = await answer(e); if (me.over) return res; world.hear(v); stage.hush(); buf = ''; continue; }
        const a = world.act(e);
        if (a.say !== undefined) { buf += a.say; const all = buf.split('\n'); buf = all.pop(); for (const t of all) if (t.trim()) { await speak(t); if (me.over) return res; } if (buf.trim()) await stage.say(buf, 250); }
        else { if (stage.bubble.hidden === false) stage.hush(); if (a.turn) await stage.turn(a); else await stage.go(a); }
        if (me.over) return res;
        if (world.stop) break;
      }
      if (buf.trim()) await speak(buf);
    } catch (x) { if (!(x instanceof Pascal.PasError)) { console.error(x); res.error = { line: 0, message: 'Something went wrong. Check your program and try again.' }; } else res.error = x; }
    return res;
  }
  function askChild(me) { // the robot waits for an answer
    return e => new Promise(done => {
      const f = $('#ask'), i = $('#reply'), num = e.need === 'integer';
      f.querySelector('label').textContent = e.bad !== undefined ? `“${e.bad.slice(0, 20)}” is not a number. Type a number:` : num ? 'The robot is listening. Type a number:' : e.need === 'enter' ? 'The robot is waiting. Press Answer.' : 'The robot is listening. Type your answer:';
      stage.listen(e.bad === undefined); i.inputMode = num ? 'numeric' : 'text'; i.value = ''; f.hidden = false; $('#stage').classList.add('asking'); room(); i.focus({ preventScroll: true });
      const end = v => { stage.listening = false; f.hidden = true; f.parentNode.classList.remove('asking'); room(); me.stopAsk = null; done(v); };
      me.stopAsk = () => end('');
      f.onsubmit = q => { q.preventDefault(); end(i.value); };
    });
  }
  function stopRun() { if (!run) return; run.over = true; run.stopAsk?.(); run = null; stage?.settle(); stage?.hush(); }

  // ---------- colours in the code ----------
  const RX = /(\/\/.*|\{[^}]*\}?|\(\*[\s\S]*?(?:\*\)|$))|('(?:[^'\n]|'')*'?)|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|([\s\S])/g;
  const FN = new Set([...Pascal.PROCS, ...Pascal.FUNCS, ...Object.keys(Pascal.TYPES), ...Object.keys(Pascal.ROBOT)]);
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
  // Shows the coloured line if the program is longer than the box
  function inView(el) { const box = el.closest('.scroll'); if (el.hidden || !box) return; const a = el.offsetTop, b = a + el.offsetHeight + 8; if (a < box.scrollTop) box.scrollTop = Math.max(0, a - 8); else if (b > box.scrollTop + box.clientHeight) box.scrollTop = b - box.clientHeight; }
  const FIELD = 'spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"';
  function editor(host, value, changed, start) {
    host.innerHTML = `<div class="scroll"><div class="sheet"><div class="nums" aria-hidden="true"></div><div class="pad"><div class="layer"><i class="row now" hidden></i><i class="row bad" hidden></i><pre aria-hidden="true"></pre><textarea id="code" aria-label="Your program" ${FIELD} wrap="off"></textarea></div></div></div></div>`;
    const ta = host.querySelector('textarea'), pre = host.querySelector('pre'), nums = host.querySelector('.nums'), bad = host.querySelector('.row.bad'), now = host.querySelector('.row.now'); let badLine = 0;
    const place = (el, n) => { el.hidden = !n; el.style.top = `calc(var(--row)*${n - 1} + 8px)`; inView(el); };
    const draw = () => { pre.innerHTML = paint(ta.value) + (ta.value.endsWith('\n') || !ta.value ? ' ' : ''); nums.innerHTML = ta.value.split('\n').map((_, i) => `<div class="${i + 1 === badLine ? 'bad' : ''}">${i + 1}</div>`).join(''); place(bad, badLine); };
    const type = t => { if (!document.execCommand('insertText', false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
    ta.value = value; draw(); byHand(ta);
    ta.addEventListener('input', () => {
      // "end." and the first "begin" jump to the left edge by themselves
      const p = ta.selectionStart, v = ta.value, a = v.lastIndexOf('\n', p - 1) + 1, w = v.slice(a, p);
      if (/^ +(end\.)$/i.test(w) || (/^ +begin$/i.test(w) && !/\bbegin\b/i.test(v.slice(0, a)))) { ta.setSelectionRange(a, a + w.match(/^ */)[0].length); document.execCommand('delete'); const q = a + w.trim().length; ta.setSelectionRange(q, q); return; }
      badLine = 0; draw(); changed(ta.value);
      const line = v.slice(0, p).split('\n').length - 1, h = parseFloat(getComputedStyle(pre).lineHeight), box = host.firstChild; // the line under the fingers stays in sight
      if ((line + 1) * h + 16 > box.scrollTop + box.clientHeight) box.scrollTop = (line + 1) * h + 16 - box.clientHeight; else if (line * h < box.scrollTop) box.scrollTop = line * h;
    });
    ta.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { start(); return; }
      const v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, w = v.slice(a, ta.selectionStart);
      type('\n' + w.match(/^ */)[0] + (/\b(begin|var|then|do|else|repeat)\s*$/i.test(w) ? '  ' : ''));
    });
    return { get value() { return ta.value; }, set(v) { ta.value = v; badLine = 0; draw(); changed(v); }, mark(n) { badLine = n || 0; draw(); }, at(n) { place(now, n); }, lock(on) { ta.readOnly = on; }, focus() { ta.focus({ preventScroll: true }); } };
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
  const leave = v => { stopRun(); view = v; fingers = false; app.classList.remove('running', 'typing', 'party'); onStage.token = null; stage?.settle(); stage?.hush(); };
  function roadLevels() { return open.map(ch => { const p = ch.project, r = state.runs[ch.n]; return { ...levelOf(p, r?.v ?? p.vary?.[2]), name: [`Stop ${ch.n}`, ch.stop], next: ch.n < open.length }; }); }
  let talkN = -1;
  function tapped() {
    if (run) return;
    if (view !== 'home') { stage.settle(); stage.hop(); return; }
    const r = state.robot, L = [];
    if (r.name) L.push(`I am ${r.name}!`); else L.push('Hello! I am only a drawing.', 'Write programs, and I will be real!');
    if (r.friend) L.push(`Hi, ${r.friend}! I remember you.`);
    if (done('3-p')) { const a = 1 + Math.floor(Math.random() * 6); L.push(`Dice: ${a}!`); }
    if (r.name && parts().length < 10) L.push(`${10 - parts().length} more parts, and I can fly!`);
    talkN++; stage.settle(); stage.say(L[talkN % L.length], 2600).then(ok => ok && stage.hush()); if (talkN % 3 === 0) stage.cheer(); else stage.hop();
  }
  // One stop of the road: what the chapter is about and its lessons
  function chapterHTML(ch, now) {
    const got = !ch.soon && done(ch.project.id), title = ch.soon ? ch.projectTitle : ch.project.title, part = esc(ch.partName.toLowerCase());
    const info = `${SHUT}<div class="tx"><b>${ch.n}. ${esc(ch.title)}</b><span class="about">${esc(ch.about)}</span><span class="gain">${got ? `You have the ${part}!` : `Project “${esc(title)}” gives the ${part}`}</span>${ch.soon ? '<span>This chapter comes soon.</span>' : ''}</div>`;
    if (ch.soon) return info;
    return `${info}<ol>${STEPS.filter(s => s.ch === ch).map((s, i) => {
      const c = done(s.id) ? 'done' : s === now ? 'now' : unlocked(s) ? '' : 'lock', dot = `<span class="dot">${c === 'done' ? TICK : c === 'lock' ? LOCK : s.p ? '!' : i + 1}</span>`;
      return `<li class="${c}">${c === 'lock' ? `<span>${dot}${esc(s.name)}</span>` : `<a href="${s.href}">${dot}${esc(s.name)}</a>`}</li>`;
    }).join('')}</ol>`;
  }
  function home() {
    leave('home');
    const now = current(), n = parts().length, d = due().length, next = CHAPTERS.find(c => c.soon), know = cardIds().length, fresh = !Object.keys(state.done).length && !Object.keys(state.at).length;
    const tile = ch => { const got = !ch.soon && done(ch.project.id); return `<li><button class="${ch.soon ? 'soon' : got ? 'done' : ''}" data-n="${ch.n}" aria-label="Chapter ${ch.n}: ${esc(ch.title)}"><i>${ch.n}</i>${partSVG(ch.part, got)}${got ? `<span class="tick">${TICK}</span>` : ''}</button></li>`; };
    app.innerHTML = `<header class="bar"><h1>Robot Road</h1>${know ? `<p class="score"><span><b>${know}</b> commands</span><span><b>${state.typed.toLocaleString('en-US')}</b> letters typed</span><span><b>${n}</b> of 10 parts</span></p>` : ''}<button class="quiet" id="grown">For parents</button></header>
      <section class="home">${stageHTML()}<div class="side">
        <div class="go">${fresh ? '<p class="hello">A robot is drawn in your notebook. Write programs in Pascal, and part by part he becomes real. With all ten parts he can fly!</p>' : ''}
          ${now ? `<a class="btn" href="${now.href}">${fresh ? 'Start' : 'Next: ' + esc(now.p ? 'project ' + now.p.title : now.name)}</a>` : `<p>You finished every open chapter! The next one is “${esc(next.title)}”. It comes soon.</p>`}
          ${d ? `<a class="btn line" href="#warm-up">Warm-up: ${d}<span class="unit">&nbsp;${d === 1 ? 'command' : 'commands'}</span></a>` : ''}${n ? `<a class="btn line" href="#big-run">Big Run: ${n}<span class="unit">&nbsp;${n === 1 ? 'stop' : 'stops'}</span></a>` : ''}</div>
        <ol class="map" aria-label="Chapters">${CHAPTERS.map(tile).join('')}</ol><div class="ch" id="ch"></div></div></section>`;
    const at = Math.min(n, open.length - 1);
    onStage(roadLevels(), { mode: 'home', at }).then(ok => { if (ok && n >= open.length) { const l = stage.levels[at]; stage.put(l.end.x, l.end.z, 0); stage.frameOn('home', at, true); } });
    const show = ch => { for (const b of document.querySelectorAll('.map button')) { b.classList.toggle('sel', +b.dataset.n === ch.n); b.setAttribute('aria-pressed', +b.dataset.n === ch.n); } $('#ch').innerHTML = chapterHTML(ch, now); $('#ch').scrollTop = 0; fit(); };
    show(now?.ch || open[open.length - 1]);
    $('.map').onclick = e => { const b = e.target.closest('button'); if (b) { show(CHAPTERS[b.dataset.n - 1]); $('.home').classList.add('picked'); } };
    $('#ch').onclick = e => { if (e.target.closest('.shut')) $('.home').classList.remove('picked'); };
    $('#grown').onclick = grown; fit();
  }
  function saved() { const p = $('#saved'); if (p) p.textContent = cloud && !cloud.off ? 'Progress is saved in your Claude account, so the robot is the same on all your devices.' : 'Progress is saved in this browser. On another device the robot starts from the beginning.'; }
  // A sheet for parents over the game
  function grown() {
    const o = document.createElement('div'); o.className = 'over'; o.id = 'over';
    o.innerHTML = `<div role="dialog" aria-modal="true" aria-label="For parents">${SHUT}<h2>For parents</h2>
      <p>Every program is typed by hand: pasting is switched off. Each command comes back in the warm-up after 1, 3, 7 and 16 days.</p>
      <p>Lessons open one by one. To look at all of them now, open them here, on this device. Inside a lesson the three steps still open one after another.</p>
      <button class="btn line" id="all">${openAll ? 'Open lessons one by one' : 'Open all lessons'}</button>
      <p id="saved"></p><p>If you tried the lessons yourself, start over before your child begins.</p><button class="quiet" id="reset">Start over</button></div>`;
    app.append(o); saved(); const shut = () => { o.remove(); $('#grown')?.focus(); }; o.querySelector('.shut').focus();
    o.onclick = e => { if (e.target === o || e.target.closest('.shut')) shut(); }; o.onkeydown = e => { if (e.key === 'Escape') shut(); };
    $('#all').onclick = () => { openAll = !openAll; write(ALL, openAll); home(); grown(); $('#all').focus(); };
    $('#reset').onclick = e => { const b = e.target; if (b.dataset.sure) { state = clean({ epoch: state.epoch + 1 }); save(); home(); return; } b.dataset.sure = 1; b.textContent = 'Delete all programs and parts? Press again'; };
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
    const start = () => { round(s, l.rounds[0], 0); page(s, 'Let us type!'); };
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
    Object.assign(need, { sample: showIt ? sample.split('\n').length : 0, code: 0, wide: Math.max(...(sample || r.answer).split('\n').map(x => x.length)) }); 
    ed = editor($('#ed'), done(s.id) && !p ? '' : state.code[key]?.s || '', v => { state.code = { ...state.code, [key]: { t: Date.now(), s: v } }; save(); follow1(v); count(v); }, () => $('#run').click());
    follow1(ed.value); count(ed.value); fit();
    const show = () => onStage([{ ...levelOf(r, me.v), name: p ? [`Stop ${ch.n}`, ch.stop] : null }], { mode: r.map.length === 1 && /^\.*S\.*$/.test(r.map[0]) && !r.free ? 'robot' : 'road' });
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

    const failed = (title, text, lineN) => { ed.mark(lineN); note('err', `${title ? `<b>${title}</b>` : ''}<p>${tell(text)}</p>`); };
    // First the robot finishes his dance, then the page speaks. False: the child is already somewhere else
    const dance = async move => { const b = $('#run'); b.disabled = true; await move; b.disabled = false; return $('#run') === b; };
    $('#run').onclick = async () => {
      if (run) { stopRun(); idle(); note('', '<p>You stopped the program.</p>'); return; }
      const src = ed.value, btn = $('#run'); ed.mark(0); $('#res').innerHTML = ''; $('#log').textContent = ''; app.classList.add('running');
      if (fingers) { document.activeElement?.blur(); fingers = false; } fit();
      let extra = null;
      try { extra = Pascal.compile(src).note; } catch (x) { failed(`Bug in line ${x.line}`, x.message, x.line); stage?.no(); return; }
      if (document.activeElement?.id === 'code') document.activeElement.blur();
      if (!me.fresh && r.vary) { const o = r.vary.filter(v => v !== me.v); me.v = o[Math.floor(Math.random() * o.length)]; }
      const my = run = { over: false }; btn.textContent = 'Stop'; btn.classList.add('stop'); ed.lock(true); me.fresh = false;
      if (!await show() || my.over) return;
      await stage.wait(350);
      const res = await perform(src, stage.levels[0], my, { answer: askChild(my), line: n => ed.at(n) });
      if (my.over || run !== my) return;
      run = null; idle();
      if (res.error) { failed(res.error.line ? `Bug in line ${res.error.line}` : 'Stop!', res.error.message, res.error.line); stage.no(); return; }
      const w = res.world, c = checkContext(Pascal, simulate, r, src, w, me.v), more = extra ? `<small>Line ${extra.line}: ${tell(extra.msg)}</small>` : '';
      const v = p ? p.check(c) : null; if (p) $('#goals').innerHTML = goals(v.goals);
      if (w.stop) { const T = { eraser: ['Bump!', 'There is an eraser on the road.'], edge: ['Stop!', 'The road ends here.'], gate: ['The gate is closed.', 'First the robot asks your name and your age and says both.'], ink: ['Splash!', 'The robot fell into the ink.'] }[w.stop]; failed(T[0], `${T[1]} Look at line ${res.line}.`, res.line); return; }
      const t = p ? v.tip || (w.atGoal ? null : `Not at the end of the road yet.`) : judge(r, c);
      if (t || (p && !v.goals.every(Boolean))) { if (!await dance(stage.no())) return; const help = ++me.fails === 3 && !h ? hint() : ''; note('', `<p>${tell(t || 'Almost there. Look at the list.')}</p>${help}${more}`); return; }
      if (p) won(v, src, w); else passed(more);
    };
    const idle = () => { const b = $('#run'); if (!b) return; b.textContent = 'Run'; b.classList.remove('stop'); ed.lock(false); ed.at(0); $('#ask').hidden = true; };

    async function passed(more) {
      const party = stage.cheer(), repeat = r.kind === 'memory' && me.peeked && !me.again, last = i === l.rounds.length - 1, was = done(s.id);
      if (repeat) { me.again = true; me.peeked = false; } else {
        state.at = { ...state.at, [s.id]: Math.max(state.at[s.id] || 0, i + 1) };
        if (last && !was) { state.done = { ...state.done, [s.id]: Date.now() }; for (const c of l.cards) if (!state.cards[c]) setCard(c, 1); }
        save();
      }
      if (!await dance(party)) return;
      if (repeat) { note('win', '<b>Right!</b><p>You looked at the sample. Now type it one more time without looking.</p><button class="btn" id="more">Type it again</button>'); $('#more').onclick = () => { ed.set(''); note(); ed.focus(); }; return; }
      steps(s, i); const next = STEPS[STEPS.indexOf(s) + 1];
      if (!last) { note('win', `<b>${['Your fingers did it!', 'You changed it by yourself!'][i]}</b><p>${['Now the same program with a new task.', 'Now without the sample. You can do it!'][i]}</p>${more}<button class="btn" id="more">${NAMES[l.rounds[i + 1].kind]}</button>`); $('#more').onclick = () => { round(s, l.rounds[i + 1], i + 1); if (!TOUCH.matches) ed.focus(); }; return; }
      note('win', `<b>From memory! Great.</b><p>${was ? 'You still remember it.' : l.cards.length ? 'These commands will come back in the warm-up tomorrow.' : 'Bugs do not scare you any more.'}</p>${more}${next ? `<a class="btn" href="${next.href}">${next.p ? 'To the project' : 'Next lesson'}</a>` : ''}`);
    }
    async function won(v, src, w) {
      const first = !done(s.id);
      state.done = { ...state.done, [s.id]: state.done[s.id] || Date.now() }; state.runs = { ...state.runs, [ch.n]: { code: src, inputs: w.heard, v: me.v ?? null, t: Date.now() } }; state.robot = { ...state.robot, ...v.robot, t: Date.now() }; save();
      if (!first) { if (await dance(stage.cheer())) note('win', '<b>It works!</b><p>The robot will use this program in the Big Run.</p><a class="btn" href="#big-run">Big Run</a>'); return; }
      const my = run = { over: false }; $('#run').disabled = true; app.classList.add('party'); fit();
      await stage.reveal(ch.part); if (my.over) return; run = null; if (!$('#run')) return; $('#run').disabled = false;
      stage.say(`My ${ch.partName.toLowerCase()} ${/s$/.test(ch.partName) ? 'are' : 'is'} real!`, 60000);
      note('win', `<b>New part: ${esc(ch.partName.toLowerCase())}</b><p>${esc(ch.gift)} Your program is now part of the Big Run.</p><div class="two"><a class="btn" href="#big-run">Big Run</a><a class="btn" href="#robot">Back to the road</a></div>`);
    }
  }

  // ---------- warm-up: type from memory ----------
  function drill(ids, title, finished) {
    const queue = ids.map(id => ({ id, copy: false })); let ok = 0; Object.assign(need, { sample: 0, code: 0, wide: 0 });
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
    const chs = open.filter(ch => done(ch.project.id) && state.runs[ch.n]);
    if (!chs.length) { location.hash = 'robot'; return; }
    leave('big');
    app.innerHTML = `<header class="bar"><a class="back" href="#robot" aria-label="Back to the road">${BACK}<span>Road</span></a><h1 tabindex="-1">Big Run</h1><p id="where"></p></header><article class="big">${stageHTML()}<aside><p id="who"></p><div class="ed still"><div class="scroll"><div class="sheet"><div class="nums" id="bn"></div><div class="pad"><div class="layer"><i class="row now" hidden></i><pre id="bc"></pre></div></div></div></div></div></aside></article>`; fit();
    const levels = chs.map(ch => ({ ...levelOf(ch.project, state.runs[ch.n].v ?? undefined), name: [`Stop ${ch.n}`, ch.stop], next: ch !== chs[chs.length - 1] })), my = run = { over: false };
    if (!await onStage(levels, { mode: 'follow', at: 0 }) || my.over) return;
    let lines = 0;
    for (let i = 0; i < chs.length; i++) {
      const ch = chs[i], r = state.runs[ch.n], l = stage.levels[i], now = $('.still .now');
      $('#where').textContent = `Stop ${ch.n}: ${ch.stop}`; $('#who').textContent = `Your program “${ch.project.title}” drives the robot.`; $('#log').textContent = '';
      $('#bc').innerHTML = paint(r.code); $('#bn').innerHTML = r.code.split('\n').map((_, k) => `<div>${k + 1}</div>`).join(''); lines += r.code.split('\n').filter(x => x.trim()).length;
      stage.enter(i); stage.frameOn('follow', i); await stage.wait(900); if (my.over) return;
      let k = 0;
      await perform(r.code, l, my, { line: n => { now.hidden = !n; now.style.top = `calc(var(--row)*${n - 1} + 8px)`; inView(now); }, answer: async () => { const v = r.inputs[k++] ?? '1'; await stage.wait(700); if (!my.over) logLine(`You: ${v}`, 'you'); await stage.wait(500); return v; } });
      if (my.over) return;
      now.hidden = true; await stage.wait(700); stage.hush();
      if (i < chs.length - 1) { stage.noMarks = true; stage.put(l.end.x, l.end.z, 0); await stage.go({ path: [{ x: l.end.x + 1, z: l.end.z }, { x: l.end.x + 2, z: l.end.z }] }); if (my.over) return; }
    }
    run = null; await stage.cheer(); if (view !== 'big') return;
    if (parts().length === 10) await stage.flyAway();
    const next = current();
    note('win', `<b>That was your code!</b><p>${Pascal.count(chs.length, 'project', 'projects')}, ${Pascal.count(lines, 'line', 'lines')}, one road. You typed every letter.</p><div class="two"><button class="btn" id="again">Again</button>${next ? `<a class="btn" href="${next.href}">Next: ${esc(next.p ? 'project ' + next.p.title : next.name)}</a>` : ''}</div>`);
    $('#again').onclick = bigRun;
  }

  // ---------- where to go ----------
  function route() {
    const h = location.hash, m = h.match(/^#(lesson|project)-(\d+)(?:-(\d+))?$/), s = m && STEPS.find(x => x.id === (m[1] === 'project' ? `${m[2]}-p` : `${m[2]}-${m[3]}`));
    if (s && unlocked(s)) { lesson(s); return; }
    if (h === '#warm-up') { warmUp(); return; }
    if (h === '#big-run') { bigRun(); return; }
    if (s) try { history.replaceState(null, '', '#robot'); } catch { /* the lesson is still closed: stay on the road */ }
    home();
  }
  const boot = d => { if (d?.state) state = merge(state, clean(d.state)); addEventListener('hashchange', route); route(); connect(); };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ state }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
