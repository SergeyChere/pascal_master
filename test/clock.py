# The clock of the sandbox and its questions. The child will try to trick them, so this test tries it too. Add "phone" or "3d"
import json, subprocess, sys
from ui import *
PHONE, REAL = 'phone' in sys.argv, '3d' in sys.argv; bad = 0
def eq(name, got, want):
    global bad; ok = want(got) if callable(want) else got == want; bad += not ok; print('ok ' if ok else 'BAD', name, '' if ok else f'\n   got:  {got!r}\n   want: {"" if callable(want) else repr(want)}')
STEPS = [f'{c}-{x}' for c, n in enumerate((4, 3, 4, 4, 4, 4, 4, 4, 4, 4), 1) for x in [*range(1, n + 1), 'p']]
def memory(n, left=None, next=300, **more): # the first n steps are done. left None: from the time before the clock
    s = {'done': {k: 1 for k in STEPS[:n]}, 'cards': {c: {'l': 1, 'd': '2090-01-01', 't': 1} for c in ('begin', 'end', 'say', 'go', 'left', 'right')[:n * 2]}, 'desks': {'d1': {'m': ['         ', '         ', '         ', ' S......F', '         ', '         ', '         '], 'd': 'E', 'c': '', 'n': 1, 't': 1}}, **more}
    if left is not None: s['play'] = {'got': {'hello': left}, 'used': 0, 'next': next}
    return s
LAST = json.loads(subprocess.check_output(['node', '-e', "const { CHAPTERS } = require(process.argv[1]); console.log(JSON.stringify(Object.fromEntries(CHAPTERS.flatMap(c => c.lessons.map(l => [l.id, l.rounds[l.rounds.length - 1].answer])))))", str(ROOT / 'src/course.js')])) # what to type in the last round of a lesson
SPY = "() => { const old = window.nextQuestion; if (old && !old.spy) { window.nextQuestion = (...a) => window.__q = old(...a); window.nextQuestion.spy = 1; } }" # the test sees the right answer
with sync_playwright() as p:
    b = p.chromium.launch(); size = {'width': 390, 'height': 664} if PHONE else {'width': 1280, 'height': 760}; errs = []
    def room(state=None, told=True, clock=None): # a browser of its own, with this memory
        ctx = b.new_context(viewport=size, screen=size, has_touch=PHONE, is_mobile=PHONE); wire(ctx, REAL); ctx.add_init_script("try { if (!localStorage.getItem('robot-road-speed')) localStorage.setItem('robot-road-speed', '8'); } catch {}"); ctx.add_init_script(f"{{ const spy = {SPY}, t = setInterval(() => {{ spy(); if (window.nextQuestion) clearInterval(t); }}, 5); }}")
        if clock: ctx.add_init_script(clock)
        pg = ctx.new_page(); errs.append(listen(pg)); pg.goto(URL.replace('index.html', 'README.md')); pg.evaluate("([s, t]) => { if (s) localStorage.setItem('robot-road-1', JSON.stringify(s)); if (t) localStorage.setItem('robot-road-told', 'true'); }", [state, told]); return ctx, pg
    def go(pg, h='#sandbox'): pg.goto('about:blank'); pg.goto(URL + h); pg.wait_for_selector('.stage.on', timeout=20000); pg.wait_for_timeout(250); pg.evaluate(SPY)
    def edit(pg, js): # changes the memory from another page, so that the game does not write over it
        pg.goto(URL.replace('index.html', 'README.md')); pg.evaluate("js => { const s = JSON.parse(localStorage.getItem('robot-road-1')); new Function('s', js)(s); localStorage.setItem('robot-road-1', JSON.stringify(s)); }", js)
    where = lambda pg: 'question' if pg.query_selector('#question') else 'closed' if 'Time for a lesson' in pg.inner_text('#app') else 'open' if pg.query_selector('#desks') else 'home' if pg.query_selector('.home') else 'lesson'
    def seconds(pg): # what is left, as it is written in the browser
        return pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('robot-road-1')), c = JSON.parse(localStorage.getItem('robot-road-play') || 'null'); return Object.values(s.play.got).reduce((a, b) => a + b, 0) - Math.max(s.play.used, c && c[0] === (s.epoch || 0) ? c[1] : 0); }")
    def coming(pg): c = pg.evaluate("JSON.parse(localStorage.getItem('robot-road-play'))"); return c[2]
    clock = lambda pg: pg.inner_text('#clock').strip()
    def wait(pg, what, sec=9): pg.wait_for_function({'closed': "document.querySelector('#app').innerText.includes('Time for a lesson')", 'question': "!!document.querySelector('#question')", 'open': "!!document.querySelector('#desks') && !document.querySelector('#question')"}[what], timeout=sec * 1000)
    def last_round(pg, id='1-1'): go(pg, '#lesson-' + id); pg.fill('#code', LAST[id]); pg.click('#run'); pg.wait_for_selector('.res.win', timeout=30000)
    toast = lambda pg: pg.inner_text('#toast') if pg.query_selector('#toast:not([hidden])') else ''

    # ---- a new robot, or a secret window of the browser: no lesson, no sandbox
    ctx, pg = room(); go(pg, ''); eq('without a lesson the sandbox has a lock', (pg.inner_text('.go >> text=Sandbox'), pg.query_selector('.go .line svg') is not None), ('Sandbox', True)); pg.click('.go >> text=Sandbox'); wait(pg, 'closed'); eq('the way goes through the first lesson', (pg.inner_text('.task p:last-child'), pg.inner_text('.two .btn')), ('Do the first lesson, and the sandbox opens for 3 minutes.', 'Next: Hello, Robot!'))
    go(pg); eq('the address does not help', where(pg), 'closed'); edit(pg, "s.at = { '1-1': 2 }")
    last_round(pg); eq('the lesson brings minutes', ('And 3 more minutes in the sandbox!' in pg.inner_text('.res.win'), [x.inner_text() for x in pg.query_selector_all('.res.win a')]), (True, ['Next lesson', 'Sandbox'])); pg.click('.res.win a[href="#sandbox"]'); wait(pg, 'open'); eq('and opens the sandbox', (clock(pg), '3 minutes here' in pg.inner_text('.res')), ('3 min', True))
    s = seconds(pg); last_round(pg); eq('the same lesson again brings nothing', ('more minutes' in pg.inner_text('.res.win'), seconds(pg) <= s), (False, True)); ctx.close()

    # ---- he has played before there was a clock: one portion, only once
    ctx, pg = room(memory(4), told=False); go(pg); eq('one portion for the beginning', (clock(pg), pg.inner_text('.res b')), ('15 min', 'The sandbox has a clock now')); go(pg); eq('not again', (seconds(pg) <= 900, pg.query_selector('.res')), (True, None))
    # ---- closing and opening
    pg.wait_for_timeout(3200); s = seconds(pg); eq('the clock runs', s, lambda x: 893 < x < 898); pg.close(); pg = ctx.new_page(); errs.append(listen(pg)); go(pg); t = seconds(pg); eq('closing the window brings nothing back', t, lambda x: s - 2.5 < x <= s)
    for k in range(6): go(pg); pg.wait_for_timeout(600)
    u = seconds(pg); eq('opening it again and again costs time too', u, lambda x: x < t - 2); go(pg, ''); pg.wait_for_timeout(2300); eq('on the road the clock stands still', (abs(seconds(pg) - u) < 1.1, pg.inner_text('.go >> text=Sandbox')), (True, 'Sandbox: 15 min')); ctx.close()

    # ---- an old page from the time before the clock is still open somewhere and writes over the memory
    ctx, pg = room(memory(8, 400, 250, rules={'per': 30, 'ask': 3, 'code': mixed('9090'), 't': 5})); go(pg); s = seconds(pg); edit(pg, 'delete s.play; delete s.rules'); go(pg); eq('the minutes and the settings are still known', (seconds(pg), pg.evaluate("Object.values(JSON.parse(localStorage.getItem('robot-road-1')).rules)")), lambda x: s - 3 < x[0] <= s and x[1] == [30, 3, mixed('9090'), 5])
    # ---- a program without a pause does not stop the clock
    pg.fill('#code', 'var x: integer;\nbegin\n  while x >= 0 do\n    x := (x + 1) mod 1000;\nend.'); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(300); pg.click('#run'); pg.wait_for_timeout(300); s = seconds(pg); pg.wait_for_timeout(5000); eq('a busy program does not stop the clock', (pg.inner_text('#run'), s - seconds(pg)), lambda x: x[0] == 'Stop' and 3.5 < x[1] < 6.5); ctx.close()

    # ---- a quarter of an hour in a moment: the browser gets a clock that we turn
    ctx, pg = room(memory(8, 900, 260)); pg.clock.install(); go(pg); heard = []
    def busy(sec): # he plays: moves the mouse, types a letter now and then
        came = 0
        for k in range(sec // 4):
            if pg.query_selector('#question'):
                came += 1
                while pg.query_selector('#question'):
                    if pg.query_selector('.why .btn'): pg.click('.why .btn')
                    r = pg.evaluate("() => { const h = document.querySelector('#question h2').textContent, c = Object.values(CARDS).find(x => x[0] === h); return document.querySelector('#question .sample') ? c[1] : window.__q.right; }")
                    if pg.query_selector('.options'): [x for x in pg.query_selector_all('.options button') if x.inner_text() == r][0].click()
                    else: pg.fill('#reply1 input', r); pg.click('#reply1 button')
            if pg.query_selector('#code'): pg.evaluate("window.dispatchEvent(new Event('pointermove'))")
            pg.clock.fast_forward(4000)
            if 'Then a new lesson gives you 15 more' in toast(pg): heard.append((round(seconds(pg)), pg.get_attribute('#clock', 'class')))
        return came
    n = busy(300); eq('five minutes of play', (n, round(seconds(pg) / 60)), (1, 10)); [pg.clock.fast_forward(4000) for _ in range(24)]; s = seconds(pg); [pg.clock.fast_forward(4000) for _ in range(40)]; eq('he has gone away: the clock waits', seconds(pg) >= s - 5, True)
    n = busy(465); m = busy(200); eq('two minutes before the end he hears about it', heard[:1], lambda x: x and 110 < x[0][0] <= 120 and x[0][1] == 'clock soon'); eq('after a quarter of an hour it is over', where(pg), 'closed'); eq('some questions came', 1 <= n + m <= 3, True); ctx.close()

    # ---- the time is over
    ctx, pg = room(memory(4, 12 if REAL else 3)); go(pg); eq('the last seconds', (clock(pg)[-1], 'last' in pg.get_attribute('#clock', 'class')), ('s', True)); pg.click('#run' if PHONE else '#code'); pg.evaluate("() => { const t = document.querySelector('#code'); t.value = 'begin\\n  repeat turnLeft until false;\\nend.'; t.dispatchEvent(new Event('input')); }"); pg.click('#run')
    wait(pg, 'closed', 25); eq('the program stops, the desk is kept', (pg.inner_text('.task p:last-child'), pg.inner_text('.two .btn'), pg.evaluate("JSON.parse(localStorage.getItem('robot-road-1')).desks.d1.c").count('turnLeft')), ('Your desk is safe. Do the next project, and the sandbox opens for 15 more minutes.', 'Next: project Roll Out', 1))
    for name, do in (('opening it again', lambda: go(pg)), ('a new window', lambda: (pg.close(), globals().__setitem__('pg', ctx.new_page()), go(pg))), ('going there from the road', lambda: (go(pg, ''), pg.click('.go >> text=Sandbox'), pg.wait_for_timeout(300))), ('back and forward', lambda: (pg.go_back(), pg.wait_for_timeout(200), pg.go_forward(), pg.wait_for_timeout(300)))): do(); eq(f'{name} does not help', where(pg), 'closed')
    keep = pg.evaluate("() => [localStorage.getItem('robot-road-1'), localStorage.getItem('robot-road-play')]"); ctx.close()
    for days in (1, 400, -400): # tomorrow, next year, or the clock of the computer turned back
        c2, p2 = room(None, clock=f"{{ const D = Date, d = {days} * 864e5; window.Date = class extends D {{ constructor(...a) {{ if (a.length) super(...a); else super(D.now() + d); }} static now() {{ return D.now() + d; }} }}; }}"); p2.evaluate("([a, b]) => { localStorage.setItem('robot-road-1', a); localStorage.setItem('robot-road-play', b); }", keep); go(p2); eq(f'{days} days later: still closed', where(p2), 'closed'); c2.close()

    # ---- two windows: they share one clock, and an old window does not wipe out a new lesson
    ctx, pg = room(memory(0, 0, desks={}, at={'1-1': 2})); go(pg); eq('closed in the first window', where(pg), 'closed'); two = ctx.new_page(); errs.append(listen(two)); last_round(two); wait(pg, 'open'); eq('a lesson in the second window opens the first one', clock(pg), '3 min')
    pg.bring_to_front(); pg.click('#code') if not PHONE else None; pg.fill('#code', 'begin end.'); pg.wait_for_timeout(200); eq('the lesson is still there', pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('robot-road-1')).done)"), ['1-1']); go(two); pg.wait_for_timeout(1500); eq('both windows show one time', abs(seconds(pg) - seconds(two)) < 1.5, True); ctx.close()

    # ---- questions
    ctx, pg = room(memory(8, 900, -1)); go(pg); wait(pg, 'question'); eq('a question comes', where(pg), 'question'); s = seconds(pg); pg.wait_for_timeout(1500); eq('the clock waits', seconds(pg), s)
    pg.evaluate("document.querySelector('#run').focus()"); pg.keyboard.press('Tab'); eq('nothing behind it can be reached', pg.evaluate("document.querySelector('#question').contains(document.activeElement) || document.activeElement === document.body"), True); pg.mouse.click(60, size['height'] - 30); eq('no way around with a click', where(pg), 'question'); pg.keyboard.press('Escape'); eq('or with Escape', where(pg), 'question')
    go(pg); wait(pg, 'question'); eq('it comes back after closing', where(pg), 'question'); pg.click('#question .quiet'); pg.wait_for_selector('.home'); pg.click('.go >> text=Sandbox'); wait(pg, 'question'); eq('and after a walk on the road', where(pg), 'question')
    def kind(pg): return 'choose' if pg.query_selector('.options') else 'command' if pg.query_selector('#question .sample') else 'type'
    def right(pg): return pg.evaluate("() => { const h = document.querySelector('#question h2').textContent; const c = Object.values(CARDS).find(x => x[0] === h); return document.querySelector('#question .sample') ? c[1] : window.__q.right; }")
    def answer(pg, ok=True):
        r = right(pg)
        if kind(pg) == 'choose': [x for x in pg.query_selector_all('.options button') if (x.inner_text() == r) == ok][0].click()
        else: pg.fill('#reply1 input', r if ok else '777' if r.isdigit() else 'go(0);'); pg.click('#reply1 button')
        pg.wait_for_timeout(60)
    seen = {}
    for k in range(40): # right answers of every kind
        if len(seen) == 3: break
        go(pg); wait(pg, 'question')
        if kind(pg) in seen: continue
        seen[kind(pg)] = 1; answer(pg); eq(f'right answer ({list(seen)[-1]}): he plays on', (where(pg), toast(pg), 200 < coming(pg) < 395), ('open', 'Right! Play on.', True)); edit(pg, "const c = JSON.parse(localStorage.getItem('robot-road-play')); localStorage.setItem('robot-road-play', JSON.stringify([c[0], c[1] + 9, -1]))")
    eq('all three kinds came', sorted(seen), ['choose', 'command', 'type']); go(pg); wait(pg, 'question')
    while kind(pg) == 'command': go(pg); wait(pg, 'question')
    answer(pg, False); eq('a wrong answer: why, and one more question', (where(pg), 'Not quite. The right answer is' in pg.inner_text('.why')), ('question', True)); pg.click('.why .btn'); eq('one more', (pg.inner_text('#question .left'), pg.query_selector('.why')), ('One more question', None))
    if kind(pg) != 'command': answer(pg, False); pg.click('.why .btn')
    eq('after two mistakes: type a command', kind(pg), 'command'); eq('the answer is hidden', pg.is_visible('#question .sample'), False); answer(pg, False); eq('then he copies it', (pg.is_visible('#question .sample'), where(pg)), (True, 'question')); answer(pg, False); eq('and really types it', 'Compare every sign' in pg.inner_text('#say1'), True); answer(pg); eq('then he plays on', where(pg), 'open')
    eq('the command comes back in the warm-up', pg.evaluate("Object.values(JSON.parse(localStorage.getItem('robot-road-1')).cards).filter(c => c.t > 1).length"), lambda n: n >= 1); ctx.close()
    if PHONE: # the keyboard takes half of the screen: the box he types into stays in sight
        ctx, pg = room(memory(20, 900, 1)); go(pg); pg.evaluate("window.nextQuestion = () => window.__q = makeQuestion(51, () => 0.6); Math.random = () => 0.9;"); wait(pg, 'question'); pg.focus('#reply1 input'); pg.set_viewport_size({'width': 390, 'height': 330}); pg.wait_for_timeout(300)
        eq('the box is above the keyboard', pg.evaluate("(() => { const r = document.querySelector('#reply1 input').getBoundingClientRect(), d = document.querySelector('#question>div').getBoundingClientRect(); return [r.top >= d.top, r.bottom <= d.bottom, d.bottom <= innerHeight]; })()"), [True] * 3); pg.screenshot(path=f'{SHOTS}/keyboard.png'); ctx.close()
    # ---- a program waits for the answer
    ctx, pg = room(memory(8, 900, 4)); go(pg); pg.fill('#code', 'var n: integer;\nbegin\n  repeat\n    n := n + 1;\n    writeln(n);\n    wait(1);\n  until n = 99;\nend.'); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(300); pg.click('#run'); wait(pg, 'question', 12); pg.wait_for_timeout(700)
    count = lambda: pg.evaluate("document.querySelector('#log li:last-child').textContent"); a = count(); pg.wait_for_timeout(1500); eq('the program waits', (count(), pg.inner_text('#run')), (a, 'Stop')); answer(pg)
    while where(pg) == 'question':
        if pg.query_selector('.why .btn'): pg.click('.why .btn')
        answer(pg)
    pg.wait_for_timeout(1800); eq('and goes on', int(count()) > int(a), True); pg.click('#run'); eq('Stop still works', pg.inner_text('#run'), 'Run'); ctx.close()

    # ---- the settings: only with the code
    ctx, pg = room(memory(8, 900, rules={'per': 15, 'ask': 5, 'code': mixed('4711'), 't': 5})); go(pg, ''); pg.click('#grown'); eq('the settings are closed', [pg.query_selector(x) is None for x in ('#mins', '#all', '#reset', '#give')], [True] * 4)
    def code(t): pg.fill('#pin', t); pg.press('#pin', 'Enter'); pg.wait_for_timeout(80)
    code('1234'); eq('a wrong code', (toast(pg), pg.query_selector('#mins')), ('This is not the code.', None)); code('0000'); code('1111'); code('4711'); eq('three wrong ones: he has to wait', (toast(pg), pg.query_selector('#mins')), ('Too many tries. Wait a minute.', None))
    go(pg, ''); pg.click('#grown'); code('4711'); eq('the right code', [pg.query_selector(x) is not None for x in ('#mins', '#all', '#reset', '#give')], [True] * 4); pg.select_option('#mins', '30'); pg.select_option('#every', '3'); pg.click('#give'); eq('15 minutes as a gift', (round(seconds(pg) / 60), pg.inner_text('.rules + p b')), (30, '30')); pg.click('#take'); eq('all minutes away', (round(seconds(pg)), pg.inner_text('.rules + p b')), (0, '0'))
    pg.fill('#pin', '12'); pg.press('#pin', 'Enter'); eq('the new code is too short', toast(pg), 'At least four signs, please.'); code('9090'); eq('the new code', toast(pg), 'The new code is saved. Do not forget it!'); pg.click('.over .shut'); eq('no minutes: a lock on the road', pg.query_selector('.go .line svg') is not None, True)
    go(pg, ''); pg.click('#grown'); code('4711'); eq('the old code does not work any more', pg.query_selector('#mins'), None); code('9090'); eq('the settings are kept', (pg.input_value('#mins'), pg.input_value('#every')), ('30', '3')); pg.click('#give'); pg.click('#reset'); pg.click('#reset'); pg.wait_for_selector('.home')
    eq('start over: no lessons, but the minutes and the code stay', (pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('robot-road-1')).done).length"), round(seconds(pg) / 60), pg.evaluate("JSON.parse(localStorage.getItem('robot-road-1')).rules.per")), (0, 15, 30))
    go(pg, '#parents-new-code'); eq('a forgotten code', (pg.query_selector('#gate') is not None, pg.evaluate("JSON.parse(localStorage.getItem('robot-road-1')).rules.code"), 'parents' in pg.url), (True, '', False)); code('9090'); eq('the first code works again, this one does not', pg.query_selector('#mins'), None)
    edit(pg, "s.rules = { per: 0, ask: 0, code: '', t: 9e15 }"); go(pg); eq('without a limit there is no clock', (where(pg), pg.is_visible('#clock')), ('open', False)); ctx.close()
    # ---- the whole course is done: no clock, but still questions
    ctx, pg = room(memory(len(STEPS), 0, -1)); go(pg); wait(pg, 'question'); eq('the whole course is done: questions, but no clock', (pg.is_visible('#clock'), len(STEPS)), (False, 49)); go(pg, ''); eq('no minutes on the button', pg.inner_text('.go >> text=Sandbox'), 'Sandbox'); ctx.close()
    eq('nothing went wrong on the page', [e for l in errs for e in l if 'README' not in e], []); b.close()
print('problems:', bad); sys.exit(bad > 0)
