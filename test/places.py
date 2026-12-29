# What is special in chapters 4 to 10: keys, files that stay, own toolboxes, "new every time", words that find their column
import subprocess, time
from ui import *
C = json.loads(subprocess.check_output(['node', '-e', "const {CHAPTERS}=require(process.argv[1]);console.log(JSON.stringify(CHAPTERS.flatMap(c=>[...c.lessons.map(l=>({id:l.id,sample:l.sample,r:l.rounds.map(r=>r.answer)})),{id:c.project.id,n:String(c.n),p:c.project.answer,v:c.project.vary?c.project.vary[0]:null}])))", f'{ROOT}/src/course.js']))
BY = {x['id']: x for x in C}; bad = 0
def eq(name, got, want):
    global bad; ok = got == want; bad += not ok; print('ok ' if ok else 'BAD', name, '' if ok else f'\n   got:  {got!r}\n   want: {want!r}')
def upto(id): t = int(time.time() * 1000); old = []; [old.append(x) for x in C if not any(o['id'] == id for o in old)]; old = old[:next(i for i, x in enumerate(C) if x['id'] == id)]; return {'done': {x['id']: t for x in old}, 'cards': {}, 'at': {}, 'runs': {x['n']: {'code': x['p'], 'inputs': [], 'v': x['v'], 't': t} for x in old if 'p' in x}}
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 760}); wire(ctx, False); pg = ctx.new_page(); errs = listen(pg); pg.add_init_script('Math.random = () => 0')
    def start(id, code=None):
        pg.goto(URL); pg.evaluate("s => { const old = JSON.parse(localStorage.getItem('robot-road-1') || '{}'); localStorage.setItem('robot-road-speed', '8'); localStorage.setItem('robot-road-1', JSON.stringify({ ...s, disk: old.disk })); }", upto(id)); pg.goto('about:blank'); pg.goto(URL + ('#project-' + id[:-2] if id.endswith('-p') else '#lesson-' + id)); pg.wait_for_selector('.stage.on'); pg.wait_for_selector('#page'); pg.click('#page .btn')
        if code is not None: pg.fill('#code', code)
    def run(code=None):
        if code is not None: pg.fill('#code', code)
        pg.click('#run')
    def result(): pg.wait_for_selector('.res', timeout=30000); return pg.inner_text('.res').split('\n')[0]
    disk = lambda: pg.evaluate("Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('robot-road-1')).disk || {}).map(([k, f]) => [k, f.s]))")
    keys = lambda: [x.inner_text() for x in pg.query_selector_all('#keys button')]

    # ---- keys
    start('9-3'); run(BY['9-3']['r'][0]); pg.wait_for_selector('#keys:not([hidden])'); eq('buttons for the letters of the program', keys(), ['w', 'd', 'q'])
    for k in 'www': pg.click(f'#keys button >> text={k}'); pg.wait_for_timeout(200)
    for k in ('в', 'ArrowUp', 'ц'): pg.evaluate("k => dispatchEvent(new KeyboardEvent('keydown', { key: k }))", k); pg.wait_for_timeout(200)
    pg.wait_for_function("document.querySelector('#keys span').textContent.includes('Finish with q')"); eq('he is at the flag', pg.inner_text('#keys span'), 'He is at the flag! Finish with q'); pg.keyboard.press('Q'); eq('steered with buttons, arrows and Russian letters', result(), 'Your fingers did it!'); eq('the keys are gone', pg.is_hidden('#keys'), True)
    pg.click('.res .btn'); run(BY['9-3']['r'][1]); pg.wait_for_selector('#keys:not([hidden])'); pg.click('#run'); pg.wait_for_selector('.res'); eq('Stop while he waits for a key', (pg.inner_text('.res'), pg.is_hidden('#keys'), pg.inner_text('#run')), ('You stopped the program.', True, 'Run'))
    pg.click('#run'); pg.wait_for_selector('#keys:not([hidden])'); pg.goto(URL + '#robot'); pg.wait_for_selector('.home'); pg.keyboard.press('w'); pg.wait_for_timeout(300); eq('leaving in the middle of a game', pg.query_selector('.home') is not None, True)
    start('9-3'); run("var\n  k: char;\nbegin\n  repeat\n    k := readKey;\n    if k = 'w' then go(1);\n  until k = 'x';\nend."); pg.wait_for_selector('#keys:not([hidden])'); [pg.keyboard.press(k) or pg.wait_for_timeout(200) for k in 'wx']; eq('the wrong key ends the game', result(), "The key q must stop the program: until k = 'q';")

    # ---- a program that works only sometimes: the next run shows where it does not
    start('5-4'); run("begin\n  go(4);\n  writeln('The end!');\nend."); eq('go(4) on a road of 4', result(), 'It works! Now do it with while, as the task says.')
    run("var\n  i: integer;\nbegin\n  i := 0;\n  while i < 4 do\n  begin\n    go(1);\n    i := i + 1;\n  end;\n  writeln('The end!');\nend."); first = result(); seen = [first]
    for _ in range(2): run(); pg.wait_for_function("!document.querySelector('.res') || document.querySelector('#run').textContent === 'Run'"); seen.append(result())
    eq('counted, not looked', ('Not at the flag' in ' '.join(seen) or 'Stop!' in ' '.join(seen)), True)
    start('4-2'); run(BY['4-2']['r'][0]); result(); pg.click('.res .btn'); run("begin\n  go(3);\n  turnLeft;\n  go(2);\nend."); eq('only for the left arrow', result(), "It works for one arrow, but not for the other. Ask: if arrow = 'left' then"); run(); eq('the next run shows the other arrow', result()[:24], 'Not at the flag yet. It ')

    # ---- files stay until the next lesson
    start('8-2'); mine = BY['8-2']['r'][0].replace('I saw a gate.', 'I saw a dragon!'); run(mine); eq('the file must be like in the sample', result(), 'Line 2 of the file must be: I saw a gate. But there stands: I saw a dragon!'); eq('nothing is kept yet', disk(), {})
    run(BY['8-2']['r'][0]); result(); eq('the logbook is kept', disk(), {'trip.txt': 'Day 1\nI saw a gate.\n'})
    pg.evaluate("s => { const a = JSON.parse(localStorage.getItem('robot-road-1')); a.disk['trip.txt'].s = 'Day 1\\nMy own line\\n'; localStorage.setItem('robot-road-1', JSON.stringify(a)); }", 0); start('8-3'); run(BY['8-3']['r'][0]); result(); eq('tomorrow he reads my own lines', [x.inner_text() for x in pg.query_selector_all('#log li')], ['Day 1', 'My own line'])
    start('8-4'); run(BY['8-4']['r'][0]); result(); pg.click('.res .btn'); run(BY['8-4']['r'][1]); pg.wait_for_selector('#ask:not([hidden])'); pg.fill('#reply', 'I played chess'); pg.press('#reply', 'Enter'); eq('a new line', result(), 'You changed it by yourself!'); eq('the diary grows', disk()['trip.txt'], 'Day 1\nMy own line\nI played chess\n')

    # ---- toolboxes
    start('10-4'); run("begin\n  go(1);\nend."); eq('a program instead of a toolbox', pg.inner_text('.res p'), 'This is a program, but we need a toolbox. The first line is unit Tools;'); run(BY['10-4']['r'][0].replace('Tools', 'Tool')); eq('another name', pg.inner_text('.res p'), 'The toolbox needs the name Tools.')
    run(BY['10-4']['r'][0].replace('turnBack', 'back')); result(); eq('another command', pg.inner_text('.res p'), 'The toolbox has no command turnBack yet.')
    own = BY['10-4']['r'][0].replace('turnLeft', 'turnRight'); run(own); eq('my own toolbox works', result(), 'Your fingers did it!'); eq('it is kept', disk().get('tools.pas'), own); pg.click('.res .btn')
    pg.evaluate("window.turns = []; const t = StageFlat.prototype.turn; StageFlat.prototype.turn = function (r) { turns.push(r.turn); return t.call(this, r); }; 0"); run(BY['10-4']['r'][1]); eq('a program with my toolbox', result(), 'You changed it by yourself!'); eq('it turned my way', pg.evaluate('turns'), [1, 1])

    # ---- typing: begin, end, else, until find their column
    for id, k in (('4-3', 1), ('4-2', 0), ('9-4', 0), ('8-1', 0), ('6-3', 2), ('10-1', 1), ('10-3', 1), ('10-4', 2), ('8-3', 1)):
        src = BY[id]['r'][k]; start(id); pg.click('#code')
        for line in src.split('\n'): pg.keyboard.type(line.strip()); pg.keyboard.press('Enter') if line != 'end.' else None
        got = pg.input_value('#code'); eq(f'columns in {id}', [(i + 1, a) for i, (a, w) in enumerate(zip(got.split('\n'), src.split('\n'))) if a.rstrip() != w][:4], [])
    pg.set_viewport_size({'width': 844, 'height': 420}); start('10-3'); pg.click('#code'); pg.keyboard.type('type'); top = pg.evaluate("document.querySelector('.sample').scrollTop"); [pg.keyboard.press('Enter') for _ in range(12)]; eq('a long sample goes along', (top, pg.evaluate("document.querySelector('.sample').scrollTop") > 60), (0, True))
    eq('no errors', errs, []); b.close()
print('problems:', bad)
