# Real keys: typing, no pasting, peeking, stopping, bumping, warm-up over several days
import sys
from ui import *
import datetime
bad = 0
def eq(name, got, want):
    global bad; ok = got == want; bad += not ok
    print('ok ' if ok else 'BAD', name, '' if ok else f'\n   got:  {got!r}\n   want: {want!r}')
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 800}); ctx.grant_permissions(['clipboard-read', 'clipboard-write']); wire(ctx)
    pg = ctx.new_page(); errs = listen(pg)
    remember(pg, {'rules': RULES}, 6); pg.clock.install(time=datetime.datetime(2027, 1, 10, 15, 0))
    tick = lambda ms=400: (pg.clock.run_for(ms), None)[1]
    def until(js, arg=None, n=400):
        for _ in range(n):
            if pg.evaluate(js, arg): return True
            pg.clock.run_for(60)
        raise Exception('waited too long: ' + js)
    code = lambda: pg.input_value('#code'); res = lambda: until("!!document.querySelector('.res')")
    pg.goto(URL); until("!!document.querySelector('.stage.on')"); pg.click('.go .btn'); until("!!document.querySelector('#page')"); eq('first the rule', pg.inner_text('#page h2'), 'New today'); pg.click('#page .btn'); eq('then the editor has the focus', pg.evaluate('document.activeElement.id'), 'code')
    # the steps of a lesson open only one after another
    here = lambda: pg.inner_text('.tabs .on'); eq('two steps are locked', pg.eval_on_selector_all('.tabs .lock', 'a => a.map(x => x.textContent)'), ['Change it', 'From memory'])
    pg.click('.tabs button >> nth=1', force=True); eq('a locked step stays closed', (here(), pg.inner_text('#toast')), ('Type it', 'First finish “Type it”.'))
    # typing by hand: indents come by themselves, end. jumps to the left edge
    pg.click('#code'); pg.keyboard.type("begin\nwriteln('Hello!');\nend."); eq('typed program', code(), "begin\n  writeln('Hello!');\nend.")
    eq('the whole sample is coloured', pg.inner_text('#smp .got >> nth=1').strip(), "writeln('Hello!');"); eq('no red letter', pg.query_selector('.look'), None)
    pg.keyboard.press('Control+Enter'); res(); eq('round 1 passed', pg.inner_text('.res b'), 'Your fingers did it!'); eq('one step is still locked', pg.eval_on_selector_all('.tabs .lock', 'a => a.map(x => x.textContent)'), ['From memory'])
    pg.click('#more'); until("document.querySelector('.tabs .on')?.textContent === 'Change it'"); eq('empty again', code(), '')
    pg.click('.tabs button >> nth=0', force=True); eq('no way back in the middle of a lesson', (here(), 'Finish the lesson' in pg.inner_text('#toast')), ('Change it', True))
    # no pasting
    pg.evaluate("navigator.clipboard.writeText('begin end.')"); pg.click('#code'); pg.keyboard.press('Control+v'); eq('paste is blocked', (code(), pg.is_visible('#toast')), ('', True))
    # a wrong letter shows in the sample only in "Type it"
    pg.keyboard.type("begin\nwriteln('Good morning!')\nend."); eq('the missing ; does not matter before end', code().count(';'), 0); pg.click('#run'); res(); eq('round 2 passed', bool(pg.query_selector('.res.win')), True); pg.click('#more')
    until("document.querySelector('.tabs .on')?.textContent === 'From memory'"); eq('no sample', pg.query_selector('#smp'), None)
    # peek: look, then type once more
    pg.click('#peek'); eq('peek covers the editor', pg.is_visible('.glance'), True); eq('cannot type while looking', pg.evaluate("document.querySelector('#code').readOnly"), True); pg.clock.run_for(6500); eq('peek is over', pg.query_selector('.glance'), None)
    pg.click('#code'); pg.keyboard.type("begin\nwriteln('I am ready!');\nend."); pg.click('#run'); res(); eq('one more time after peeking', 'one more time' in pg.inner_text('.res'), True); pg.click('#more'); eq('empty after peeking', code(), '')
    pg.keyboard.type("begin\nwriteln('I am ready!');\nend."); pg.click('#run'); until("!!document.querySelector('.res a')"); eq('lesson done', 'Next lesson' in pg.inner_text('.res'), True)
    eq('now all steps are open', pg.query_selector('.tabs .lock'), None); pg.click('.tabs button >> nth=0'); until("document.querySelector('.tabs .on')?.textContent === 'Type it'"); eq('back to the first step', bool(pg.query_selector('#smp')), True); pg.click('.tabs button >> nth=1'); pg.keyboard.type("begin\nwriteln('I am ready!');\nend."); pg.click('#run'); until("!!document.querySelector('.res a')")
    # lesson 2: the warm-up asks the old commands; a mistake shows the answer
    pg.click('.res .btn'); until("!!document.querySelector('#line')"); eq('warm-up first', pg.inner_text('.what'), 'Open the program.'); pg.keyboard.type('begin'); pg.keyboard.press('Enter'); until("document.querySelector('.what')?.textContent === 'Close the program.'")
    pg.keyboard.type('end;'); pg.keyboard.press('Enter'); eq('a mistake shows the answer', (pg.inner_text('.sample pre'), 'Not yet' in pg.inner_text('#res')), ('end.', True)); pg.keyboard.type('end.'); pg.keyboard.press('Enter'); until("document.querySelector('.what')?.textContent === 'The robot says: Hello'")
    pg.keyboard.type("writeln('Hello')"); pg.keyboard.press('Enter'); eq('only ; is missing', 'semicolon' in pg.inner_text('#res'), True); pg.keyboard.type("writeln( 'hello' ) ;"); pg.keyboard.press('Enter'); until("!!document.querySelector('#page')"); pg.click('#page .btn')
    # too far, then an endless program
    pg.click('#code'); pg.keyboard.type('begin\ngo(5);\nend.'); pg.click('#run'); res(); eq('too far', (pg.inner_text('.res b'), 'line 2' in pg.inner_text('.res')), ('Stop!', True))
    pg.fill('#code', 'begin\n  while true do go(0);\nend.'); pg.click('#run'); res(); eq('endless program', 'never stops' in pg.inner_text('.res') or 'never ends' in pg.inner_text('.res'), True)
    pg.fill('#code', 'begin\n  go(3)\nend'); pg.click('#run'); res(); eq('bug message', ' '.join(pg.inner_text('.res').split()), 'Bug in line 3 Put a dot after the last end.')
    pg.fill('#code', 'begin\n' + "  writeln('a long long talk');\n" * 30 + 'end.'); pg.click('#run'); pg.clock.run_for(200); eq('Run became Stop', pg.inner_text('#run'), 'Stop'); pg.click('#run'); eq('stopped', (pg.inner_text('#run'), 'stopped' in pg.inner_text('.res')), ('Run', True))
    pg.fill('#code', 'begin\n  go(3);\nend.'); pg.click('#clear'); eq('clear', code(), ''); pg.click('#clear'); eq('bring it back', code(), 'begin\n  go(3);\nend.')
    pg.wait_for_timeout(500); pg.reload(); until("!!document.querySelector('.stage.on')"); eq('the program is still here', code(), 'begin\n  go(3);\nend.')
    # memory cards over days
    due = lambda: pg.evaluate("(()=>{const t=[...document.querySelectorAll('.go .btn')].find(b=>/Warm/.test(b.textContent));return t?t.textContent.replace(/\\s/g,' '):''})()")
    home = lambda: (pg.goto(URL + '#robot'), pg.wait_for_timeout(500), pg.reload(), until("!!document.querySelector('.home') && !!document.querySelector('.stage.on')"))
    home(); eq('nothing to repeat today', due(), '')
    ANS = {'Open the program.': 'begin', 'Close the program.': 'end.', 'The robot says: Hello': "writeln('Hello');"}
    def day(n): pg.clock.set_system_time(datetime.datetime(2027, 1, 10, 15, 0) + datetime.timedelta(days=n)); home()
    def drill():
        [b.click() for b in pg.query_selector_all('.go .btn') if 'Warm' in b.inner_text()]; until("!!document.querySelector('#line')"); n = 0
        while pg.query_selector('#line'): pg.fill('#line', ANS[pg.inner_text('.what')]); pg.press('#line', 'Enter'); n += 1
        return n
    day(1); eq('day 1: three commands', due(), 'Warm-up: 3 commands'); eq('drill 1', drill(), 3); eq('after the drill', pg.inner_text('.what'), 'Warm-up done!')
    day(3); eq('day 3: nothing', due(), ''); day(4); eq('day 4 (3 days later)', due(), 'Warm-up: 3 commands'); drill(); day(10); eq('day 10: nothing', due(), ''); day(11); eq('day 11 (7 days later)', due(), 'Warm-up: 3 commands'); drill()
    day(26); eq('day 26: nothing', due(), ''); day(27); eq('day 27 (16 days later)', due(), 'Warm-up: 3 commands'); drill(); day(200); eq('learned for good', due(), '')
    eq('letters are counted', int(pg.inner_text('.score b >> nth=1').replace(',', '')) > 150, True)
    pg.mouse.click(300, 400); pg.clock.run_for(300); eq('the robot answers a click', pg.inner_text('.say') != '', True)
    pg.click('#grown'); eq('the settings are behind a code', (pg.query_selector('#all'), pg.query_selector('#reset')), (None, None)); pg.fill('#pin', PIN); pg.press('#pin', 'Enter'); pg.click('#all'); pg.click('.over .shut'); pg.evaluate("location.hash = 'lesson-2-1'"); until("!!document.querySelector('.tabs')"); eq('all lessons open, but their steps are locked', pg.eval_on_selector_all('.tabs .lock', 'a => a.length'), 3)
    home(); pg.click('#grown'); pg.fill('#pin', PIN); pg.press('#pin', 'Enter'); pg.click('#reset'); pg.click('#reset'); until("!!document.querySelector('.go .btn')"); eq('start over', pg.inner_text('.go .btn'), 'Start')
    eq('no errors on the page', errs, []); b.close()
print('problems:', bad)
