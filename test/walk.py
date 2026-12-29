# Go through everything like a child: warm-ups, three rounds in every lesson, projects, new parts, Big Run
import sys, subprocess
from ui import *
C = json.loads(subprocess.check_output(['node', '-e', """const {CHAPTERS,CARDS}=require(process.argv[1]);console.log(JSON.stringify({cards:CARDS,steps:CHAPTERS.filter(c=>!c.soon).flatMap(c=>[...c.lessons.map(l=>({id:l.id,t:l.title,rounds:l.rounds.map(r=>({kind:r.kind,answer:r.answer,inp:r.answers?r.answers(r.vary?r.vary[0]:undefined).map(String):null}))})),{id:c.project.id,t:c.project.title,project:c.project.answer,n:c.n,inp:c.project.answers?c.project.answers(c.project.vary?c.project.vary[0]:undefined).map(String):null}])}))""", f'{ROOT}/src/course.js']))
phone = 'phone' in sys.argv; flat = 'flat' in sys.argv; tag = ('m' if phone else 'd') + ('f' if flat else '')
def answer(pg, given):
    n = 0
    while True:
        pg.wait_for_function("!document.querySelector('#ask').hidden || document.querySelector('.res')", timeout=60000)
        if pg.query_selector('.res'): return
        if given: v = given[n]
        else: v = str(pg.evaluate("window.__v")[n])
        pg.fill('#reply', v); pg.press('#reply', 'Enter'); n += 1; pg.wait_for_timeout(60)
def shot(pg, name, full=False): pg.screenshot(path=f'{SHOTS}/{tag}-{name}.png', full_page=full)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 800}, has_touch=phone, is_mobile=phone, device_scale_factor=2 if phone else 1); wire(ctx, not flat)
    pg = ctx.new_page(); errs = listen(pg)
    pg.add_init_script("localStorage.setItem('robot-road-speed','7'); Math.random = () => 0")
    pg.goto(URL); pg.wait_for_selector('.stage.on', timeout=20000); pg.click('.go .btn')
    for s in C['steps']:
        if 'project' in s:
            pg.wait_for_function("t => document.querySelector('.bar h1')?.textContent.includes(t) && document.querySelector('#page')", arg=s['t']); shot(pg, f"story{s['n']}"); pg.click('#page .btn'); pg.fill('#code', s['project']); 
            pg.click('#run')
            if s['inp']: answer(pg, s['inp'])
            pg.wait_for_function("document.querySelector('#res')?.textContent.includes('New part')", timeout=40000); pg.wait_for_timeout(300); shot(pg, f"part{s['n']}"); print(s['id'], pg.inner_text('.res b'), '|', pg.inner_text('.say'))
            pg.click('.res .btn >> text=Back to the road'); pg.wait_for_selector('.home'); pg.wait_for_timeout(700); shot(pg, f"home{s['n']}")
            if pg.query_selector('.go > .btn:not(.line)'): pg.click('.go > .btn:not(.line)')
            continue
        pg.wait_for_function("t => document.querySelector('.bar h1')?.textContent === t && (document.querySelector('#code') || document.querySelector('#line'))", arg=s['t'])
        if pg.query_selector('#line'):
            n = 0
            if s['id'] == '1-3': shot(pg, 'warm')
            while pg.query_selector('#line'):
                what = pg.inner_text('.what'); code = next(v[1] for v in C['cards'].values() if v[0] == what); pg.fill('#line', code); pg.press('#line', 'Enter'); n += 1; pg.wait_for_timeout(40)
            print(s['id'], 'warm-up cards:', n)
        pg.wait_for_selector('#page'); pg.click('#page .btn'); assert [e.inner_text() for e in pg.query_selector_all('.tabs .lock')] == ['Change it', 'From memory'], 'the next steps must be locked'
        for k, r in enumerate(s['rounds']):
            pg.wait_for_selector('#code'); assert pg.input_value('#code') == '', (s['id'], k, 'editor is not empty')
            pg.fill('#code', r['answer']); 
            if s['id'] == '1-3' and k == 2: pg.wait_for_timeout(500); shot(pg, 'mem')
            pg.click('#run')
            if r['inp']: answer(pg, r['inp'])
            pg.wait_for_selector('.res', timeout=40000)
            assert pg.query_selector('.res.win'), (s['id'], k, pg.inner_text('.res'))
            if s['id'] == '1-3' and k == 1: pg.wait_for_timeout(300); shot(pg, 'win')
            pg.click('.res .btn')
        assert pg.evaluate('document.scrollingElement.scrollHeight <= innerHeight'), 'the page scrolls'
    print('home:', pg.inner_text('.go')[:300].replace('\n', ' / '))
    pg.click('.go >> text=Big Run'); pg.wait_for_selector('.big'); 
    for k in range(4): pg.wait_for_timeout(1300); shot(pg, f'run{k}')
    pg.wait_for_function("document.querySelector('.res')?.textContent.includes('That was your code')", timeout=90000); print('Big Run:', pg.inner_text('.res').replace('\n', ' / ')); shot(pg, 'runend')
    pg.reload(); pg.wait_for_timeout(500); pg.goto(URL + '#robot'); pg.wait_for_selector('.home'); print('after reload:', pg.text_content('.score') or '')
    print('errors:', errs); b.close()
