# Sounds: start after the first click, follow the robot, can be switched off, and nothing breaks without them
from ui import *
bad = 0
def eq(name, got, want):
    global bad; ok = got == want; bad += not ok
    print('ok ' if ok else 'BAD', name, '' if ok else f'\n   got:  {got!r}\n   want: {want!r}')
SPY = """window.made = 0; window.notes = 0; const Real = window.AudioContext;
window.AudioContext = class extends Real { constructor(...a) { super(...a); made++; window.ctx = this; } createOscillator() { notes++; return super.createOscillator(); } };"""
def page(p, init, state=None):
    b = p.chromium.launch(args=['--autoplay-policy=user-gesture-required']); ctx = b.new_context(viewport={'width': 1100, 'height': 800}); wire(ctx); pg = ctx.new_page(); errs = listen(pg); pg.add_init_script(init)
    remember(pg, {'rules': RULES}, 1); pg.goto(URL); pg.wait_for_selector('.stage.on', timeout=20000); return b, pg, errs
def run(pg, lesson, src):
    pg.goto(URL + lesson); pg.wait_for_timeout(600); pg.query_selector('#page') and pg.click('#page .btn'); pg.fill('#code', src)
    pg.evaluate("window.heard = []; if (!window.play0) { window.play0 = Sound.play; Sound.play = function (n, ...a) { heard.push(n + (a.length ? ':' + a[0] : '')); return play0.call(Sound, n, ...a); }; } 0")
    pg.click('#run'); pg.wait_for_selector('.res', timeout=30000); pg.wait_for_timeout(300); return pg.evaluate('heard')
with sync_playwright() as p:
    b, pg, errs = page(p, SPY)
    eq('silent before the first click', pg.evaluate('made'), 0)
    pg.click('#grown'); unlock(pg); pg.click('#all'); pg.click('.over .shut'); pg.wait_for_timeout(300); eq('one sound machine after a click', pg.evaluate('[made, ctx.state]'), [1, 'running'])
    eq('drive, turn, the end of the road', run(pg, '#lesson-1-3', 'begin\n  go(2);\n  turnLeft;\n  go(1);\nend.'), ['step:1', 'step:2', 'turn:-1', 'edge'])
    eq('talk, then "not yet"', run(pg, '#lesson-1-1', "begin\n  writeln('Hi');\nend."), ['talk:Hi', 'no'])
    eq('talk, then hooray', run(pg, '#lesson-1-1', "begin\n  writeln('Hello!');\nend."), ['talk:Hello!', 'cheer'])
    eq('a mistake in the program', run(pg, '#lesson-1-3', 'begin\n  go(2)\nend'), ['no'])
    n = pg.evaluate('notes'); eq('there were real notes', n > 5, True)
    pg.click('.sound'); eq('switched off', (pg.get_attribute('.sound', 'aria-pressed'), pg.evaluate('Sound.on')), ('false', False)); n = pg.evaluate('notes'); run(pg, '#lesson-1-3', 'begin\n  go(1);\nend.'); eq('no notes when it is off', pg.evaluate('notes'), n)
    pg.reload(); pg.wait_for_selector('.stage.on'); eq('still off after a reload', pg.get_attribute('.sound', 'aria-pressed'), 'false'); pg.click('.sound'); pg.wait_for_timeout(300); eq('on again', (pg.get_attribute('.sound', 'aria-pressed'), pg.evaluate('notes') > 0), ('true', True))
    eq('no errors', errs, []); b.close()
    for name, init in (('no sound on the device', 'delete window.AudioContext; delete window.webkitAudioContext;'), ('sound is broken', 'window.AudioContext = class { constructor() { throw new Error("no") } };')):
        b, pg, errs = page(p, init); pg.click('#grown'); unlock(pg); pg.click('#all'); pg.click('.over .shut'); run(pg, '#lesson-1-3', 'begin\n  go(2);\nend.'); eq(name + ': the page still works', (pg.query_selector('.res') is not None, errs), (True, [])); b.close()
print('problems:', bad)
