# The sandbox like a child uses it: build a desk with the finger, write programs, make new desks. Add "phone" or "3d"
import sys
from ui import *
PHONE, REAL = 'phone' in sys.argv, '3d' in sys.argv; bad = 0
def eq(name, got, want):
    global bad; ok = got == want; bad += not ok; print('ok ' if ok else 'BAD', name, '' if ok else f'\n   got:  {got!r}\n   want: {want!r}')
# Where is the middle of a square on the screen?
FIND = """([x, z]) => { const S = document.querySelector('.stage-in').stage, b = S.el.getBoundingClientRect(); let X = b.left + b.width / 2, Y = b.top + b.height / 2, step = Math.max(b.width, b.height) / 4;
  const far = (a, c) => { const p = S.groundAt(a, c); return p ? Math.hypot(p.x - x, p.z - z) : 1e9; };
  while (step > 0.3) { let m = [far(X, Y), X, Y]; for (const [a, c] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]) { const d = far(X + a * step, Y + c * step); if (d < m[0]) m = [d, X + a * step, Y + c * step]; } if (m[1] === X && m[2] === Y) step /= 2; else { X = m[1]; Y = m[2]; } }
  return [X, Y, far(X, Y)]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); size = {'width': 390, 'height': 664} if PHONE else {'width': 1280, 'height': 760}
    ctx = b.new_context(viewport=size, screen=size, has_touch=PHONE, is_mobile=PHONE); wire(ctx, REAL); pg = ctx.new_page(); errs = listen(pg); cdp = ctx.new_cdp_session(pg)
    def settled(): pg.wait_for_timeout(900 if REAL else 500)
    def spot(x, z): X, Y, d = pg.evaluate(FIND, [x, z]); assert d < 0.12, (x, z, d); return X, Y
    def touch(kind, *at): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': at[0], 'y': at[1]}] if at else []})
    def draw(*cells, up=0): # up: so many points higher, on the picture of a high thing
        way = [spot(*c) for c in cells]; way = [(x, y - up) for x, y in way]
        if PHONE: touch('touchStart', *way[0]); [touch('touchMove', *w) for w in way[1:]]; touch('touchEnd')
        else: pg.mouse.move(*way[0]); pg.mouse.down(); [pg.mouse.move(*w) for w in way[1:]]; pg.mouse.up()
        pg.wait_for_timeout(30)
    pick = lambda t: pg.click(f'[data-id={t}]')
    saved = lambda: pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('robot-road-1')), k = s && s.desks && s.desks[JSON.parse(localStorage.getItem('robot-road-desk'))]; return k ? [...k.m, k.d] : null; }")
    desks = lambda: pg.evaluate("() => Object.values(JSON.parse(localStorage.getItem('robot-road-1')).desks).filter(k => !k.gone).length")
    stage = lambda js: pg.evaluate(f"() => {{ const S = document.querySelector('.stage-in').stage, l = S.here; return {js}; }}")
    mode = lambda: pg.inner_text('#tabs .on'); other = lambda: (pg.click('#tabs button'), settled())
    said = lambda: [x.inner_text() for x in pg.query_selector_all('#log li')]
    def write(code): pg.fill('#code', code); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(320 if PHONE else 30)
    def run(code, wait=True):
        write(code); pg.click('#run')
        if wait: pg.wait_for_function("document.querySelector('#run').textContent === 'Run'", timeout=60000); pg.wait_for_timeout(100)
        return pg.inner_text('.res').split('\n')[0] if pg.query_selector('.res') else ''
    def opened(h): pg.goto('about:blank'); pg.goto(URL + h); pg.wait_for_selector('.stage.on', timeout=20000); settled()

    pg.goto(URL); pg.evaluate("localStorage.clear(); localStorage.setItem('robot-road-speed', '8')"); pg.reload(); pg.wait_for_selector('.stage.on', timeout=20000)
    # ---- the first visit
    pg.click('text=Sandbox'); pg.wait_for_selector('#run'); pg.wait_for_selector('.stage.on', timeout=20000); settled()
    eq('open from the start, with a word of welcome', (pg.inner_text('h1'), mode(), pg.inner_text('.res b')), ('Desk 1', 'Program', 'Your own desk')); eq('only looking saves nothing', saved(), None); pg.click('.res .shut')

    # ---- building
    other(); eq('the tab Build', (mode(), len(pg.query_selector_all('#tools button')), pg.get_attribute('[data-id=road]', 'aria-checked')), ('Build', 12, 'true'))
    draw((7, 5), (7, 6), (0, 6)); eq('he draws a longer road from the flag', saved(), ['         ', '   l     ', ' S..o... ', '       . ', '      1. ', '       F ', '........ ', 'E'])
    draw((1, 2), (1, 0), (4, 0), (4, 2)); eq('a road from the robot, and the pin stays', saved()[:3], [' ....    ', ' . l.    ', ' S..o... ']); pg.click('#undo'); draw((7, 5)); eq('a tap on the flag makes a road of it', saved()[5], '       . ')
    draw((2, 6)); eq('one tap takes the road away', saved()[6], '.. ..... '); draw((2, 6)); eq('one more tap brings it back', saved()[6], '........ ')
    pick('flag'); draw((0, 6)); draw((3, 6)); eq('there is only one flag', saved()[6], '...F.... ')
    pick('ink'); draw((3, 4), (5, 4), (5, 5)); eq('ink with a corner', saved()[4:6], ['   ~~~1. ', '     ~ . '])
    pick('thing'); [draw((6, 4)) for _ in range(3)]; eq('a thing changes with every tap', (saved()[4], pg.inner_text('#about')), ('   ~~~4. ', "Thing. On the road beside it look is 'coin'. Tap again for the next one."))
    pick('arrow'); draw((7, 2)); eq('an arrow', saved()[2], ' S..o..< '); draw((7, 2)); eq('the other arrow', saved()[2], ' S..o..> ')
    pick('light'); draw((5, 6)); pick('lamp'); draw((0, 0), (2, 0)); pick('brick'); draw((8, 0), (8, 2)); pick('eraser'); draw((6, 6)); pick('pin'); draw((2, 2)); eq('all the other tools', saved()[:7], ['lll     X', '   l    X', ' So.o..>X', '       . ', '   ~~~4. ', '     ~ . ', '...F.L#. '])
    pick('lamp'); draw((3, 1), up=0 if not REAL else 14); eq('a tap on the picture of a high lamp means the lamp', saved()[1], '        X')
    pick('away'); draw((8, 0), (8, 2)); eq('empty squares', [r[8] for r in saved()[:3]], [' ', ' ', ' ']); draw((1, 2)); eq('nothing takes the robot away', saved()[2], ' So.o..> '); pg.wait_for_selector('#toast:not([hidden])')
    pick('robot'); draw((1, 2), up=18); eq('a tap on the robot turns him', saved()[7], 'S'); [draw((1, 2)) for _ in range(3)]; eq('four times is a round', saved()[7], 'E')
    draw((3, 2)); eq('he moves and leaves a road', saved()[2], ' .oSo..> '); pg.click('#undo'); eq('Undo', saved()[2], ' So.o..> '); before = saved()
    pg.click('#empty'); eq('Empty desk', ''.join(saved()[:7]).strip(), 'S'); pg.click('#undo'); eq('Undo brings everything back', saved(), before)
    while not pg.is_disabled('#undo'): pg.click('#undo')
    eq('Undo to the beginning', saved(), ['         ', '   l     ', ' S..o... ', '       . ', '      1. ', '       F ', '         ', 'E'])
    if not PHONE:
        pick('road'); pg.focus('#stage'); [pg.keyboard.press(k) for k in ('ArrowDown', 'Enter', 'ArrowDown', ' ')]; eq('building with the keyboard', [r[1] for r in saved()[2:5]], ['S', '.', '.']); pick('road'); pg.click('#undo'); pg.click('#undo')

    # ---- programs
    other(); eq('the tab Program', mode(), 'Program')
    pg.click('#code'); pg.keyboard.type('program Trip;\nbegin\ngo(6);\ngrab;\nturnRight;\ngo(3);\n'); pg.keyboard.type('end.'); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(320)
    eq('the name of the program is the name of the desk', pg.inner_text('h1'), 'Trip'); eq('begin and end stand in their columns', pg.input_value('#code'), 'program Trip;\nbegin\n  go(6);\n  grab;\n  turnRight;\n  go(3);\nend.')
    pg.click('#run'); pg.wait_for_function("document.querySelector('#run').textContent === 'Run'", timeout=30000); eq('he drives to the flag', (stage('[Math.round(S.spot().x), Math.round(S.spot().z)]'), pg.query_selector('.res')), ([7, 5], None))
    eq('a mistake in the program', run('begin\n  go(3)\n  go(2);\nend.'), 'Bug in line 2'); eq('the road ends', run('begin\n  go(9);\nend.'), 'Stop!'); eq('nothing to do', run('begin\nend.'), 'The program is over, but he had nothing to do.')
    eq('no screen yet', bool(stage('!!l.screen')), False); write('begin\n  pixel(3, 4);\nend.'); settled(); eq('with the word pixel the big screen comes', stage('!!l.screen'), True)
    run("var i, j: integer;\nbegin\n  for i := 1 to 12 do for j := 1 to 8 do begin color('red'); pixel(i, j); end;\nend."); eq('96 dots', stage('(l.kit.dots || l.kit.screen.dots).size'), 96)
    run('uses Crt;\nvar i: integer;\nbegin\n  for i := 1 to 12 do pixel(i, 2);\n  clrScr;\n  pixel(1, 1);\nend.'); eq('clrScr', stage('l.kit.dots ? l.kit.dots.size : [...l.kit.screen.dots.values()].filter(m => m.visible).length'), 1)
    run("var name: string;\nbegin\n  writeln('Who are you?');\n  readln(name);\n  writeln('Hi, ', name);\nend.", False); pg.wait_for_selector('#ask:not([hidden])'); pg.fill('#reply', 'Max'); pg.press('#reply', 'Enter'); pg.wait_for_function("document.querySelector('#run').textContent === 'Run'"); eq('he listens', said(), ['Who are you?', 'Hi, Max'])
    game = "uses Crt;\nvar n: integer; k: char;\nbegin\n  k := ' ';\n  repeat\n    n := n + 1;\n    delay(20);\n    if keyPressed then begin k := readKey; writeln(k); end;\n  until k = 'q';\nend."
    run(game, False); pg.wait_for_selector('#keys:not([hidden])'); eq('buttons for a game that does not wait', [x.inner_text() for x in pg.query_selector_all('#keys button')], ['q'])
    pg.keyboard.press('a'); pg.wait_for_timeout(500); pg.click('#keys button'); pg.wait_for_function("document.querySelector('#run').textContent === 'Run'", timeout=9000); eq('keyPressed and readKey', said(), ['a', 'q'])
    for name, loop in (('an empty loop', 'while true do;'), ('empty lines', 'while true do writeln;'), ('turning', 'while true do turnLeft;'), ('looking', 'while true do if canGo then;'), ('dots', 'while true do pixel(1, 1);')):
        run(f'begin\n  {loop}\nend.', False); pg.wait_for_timeout(700); pg.click('#run', timeout=5000); eq(f'Stop: {name}', (pg.inner_text('.res'), pg.inner_text('#run')), ('You stopped the program.', 'Run'))
    pg.click('#clear'); pg.click('#clear'); eq('Clear and Undo', pg.input_value('#code').count('\n'), 2)
    pg.focus('#code'); pg.evaluate("() => { const d = new DataTransfer(); d.setData('text/plain', 'go(1);'); document.querySelector('#code').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }"); eq('no pasting here too', pg.inner_text('#toast'), 'No pasting! Your fingers remember what they type.'); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(320)
    ideas = [(pg.click('#idea'), pg.inner_text('.res p'))[1] for _ in range(3)]; eq('a beginner gets easy ideas', (len(set(ideas)), any('joke' in t for t in ideas)), (2, True)); pg.click('.res .shut')
    pg.click('#book'); eq('the dictionary', (pg.inner_text('#words summary >> nth=0'), len(pg.query_selector_all('#words summary')) >= 10), ('The robot', True)); pg.click('#words .shut'); eq('it closes', pg.query_selector('#words'), None)

    # ---- files and toolboxes stay, and the lessons do not notice
    run("var f: text;\nbegin\n  assign(f, 'trip.txt');\n  rewrite(f);\n  writeln(f, 'sandbox');\n  close(f);\nend."); eq('a toolbox', run('unit Tools;\ninterface\nprocedure hop(n: integer);\nimplementation\nprocedure hop(n: integer);\nbegin\n  go(n);\nend;\nend.'), 'Your toolbox Tools is ready')
    opened('#sandbox'); eq('the desk is still there tomorrow', pg.inner_text('h1'), 'Tools')
    run("program Test;\nuses Tools;\nvar f: text; s: string;\nbegin\n  assign(f, 'trip.txt');\n  reset(f);\n  readln(f, s);\n  close(f);\n  hop(2);\n  writeln(s);\nend."); eq('the file and the toolbox work', (said(), stage('Math.round(S.spot().x)')), (['sandbox'], 3))
    pg.click('#book'); eq('own toolboxes are in the dictionary', (pg.inner_text('#words summary >> nth=0'), pg.inner_text('#words dt >> nth=0'), pg.inner_text('#words dd >> nth=0')), ('My toolboxes', 'uses Tools;', 'hop(n: integer)')); pg.click('#words .shut')
    eq('they are kept away from the lessons', sorted(pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('robot-road-1')).disk)")), ['my-tools.pas', 'my-trip.txt'])

    # ---- many desks
    for t in ('field', 'maze', 'screen'): pg.click('#desks'); pg.click(f'[data-new={t}]'); settled()
    eq('new desks', (desks(), pg.inner_text('h1'), mode()), (4, 'Desk 4', 'Program')); eq('the new screen', stage('!!l.screen'), True)
    pg.click('#desks'); seen = len(pg.query_selector_all('[data-new=maze] rect[width="57"]')), pg.inner_html('[data-new=maze] svg'); pg.click('[data-new=maze]'); settled(); pg.click('#desks'); eq('the maze in the picture is the maze he gets', pg.inner_html('.desks .on svg') == seen[1] and seen[0] > 10, True); [pg.click('.desks .on .gone') for _ in range(2)]; pg.click('.over .shut')
    pg.click('#desks'); pg.click('[data-new=empty]'); settled(); eq('an empty desk opens for building', (pg.inner_text('h1'), mode()), ('Desk 5', 'Build'))
    pg.click('#desks'); eq('all of them', [x.inner_text() for x in pg.query_selector_all('.desks:not(.new) b')], ['Test', 'Desk 2', 'Desk 3', 'Desk 4', 'Desk 5']); pg.click('.desks li >> nth=0 >> .copy'); settled(); eq('a copy', (desks(), pg.inner_text('h1'), saved()[2]), (6, 'Test', ' S..o... '))
    pg.click('#desks'); pg.click('.desks li >> nth=1 >> .gone'); eq('Really?', (desks(), pg.inner_text('.desks li >> nth=1 >> .gone')), (6, 'Really?')); pg.click('.desks li >> nth=1 >> .gone'); eq('deleted', (desks(), len(pg.query_selector_all('.desks:not(.new) li'))), (5, 5))
    [pg.click('.desks .on .gone') for _ in range(2)]; settled(); eq('the open desk is deleted, another one opens', (desks(), len(pg.query_selector_all('.desks .on'))), (4, 1)); pg.click('.desks li >> nth=1 >> .open'); settled(); eq('open another one', (pg.inner_text('h1'), pg.query_selector('#over')), ('Desk 3', None))
    opened('#sandbox'); eq('the last desk opens again', pg.inner_text('h1'), 'Desk 3')

    # ---- starting over
    opened('#robot'); pg.click('#grown'); pg.click('#reset'); pg.click('#reset'); pg.wait_for_timeout(300); eq('start over does not touch the desks', (desks(), sorted(pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('robot-road-1')).disk)"))), (4, ['my-tools.pas', 'my-trip.txt']))
    pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('robot-road-1')); s.desks.broken = { m: ['S'], d: 'E', c: '', t: 1 }; localStorage.setItem('robot-road-1', JSON.stringify(s)); localStorage.setItem('robot-road-desk', '\"broken\"'); }"); opened('#sandbox'); eq('a broken desk is thrown away', (desks(), pg.query_selector('#run') is not None), (5, True)); pg.click('#desks'); eq('it is not in the list', len(pg.query_selector_all('.desks:not(.new) li')), 4); pg.click('.over .shut')
    pg.click('.back'); pg.wait_for_selector('.home'); eq('back on the road', pg.inner_text('h1'), 'Robot Road')
    eq('nothing went wrong on the page', errs, []); b.close()
print('problems:', bad); sys.exit(bad > 0)
