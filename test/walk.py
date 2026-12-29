# Go through the course like a child: warm-ups, three rounds in every lesson, projects, new parts, Big Run.
# python test/walk.py [phone] [flat] [4 5 6]   numbers: only these chapters, the ones before them are done already
import sys, subprocess, time
from ui import *
C = json.loads(subprocess.check_output(['node', '-e', """const {CHAPTERS,CARDS}=require(process.argv[1]);const str=x=>x&&x.map(String);console.log(JSON.stringify({cards:CARDS,steps:CHAPTERS.flatMap(c=>[...c.lessons.map(l=>({id:l.id,n:c.n,t:l.title,cards:l.cards,rounds:l.rounds.map(r=>({kind:r.kind,answer:r.answer,keys:!!r.keys,inp:r.answers?str(r.answers(r.vary?r.vary[0]:undefined)):null}))})),{id:c.project.id,n:c.n,t:c.project.title,part:c.partName,project:c.project.answer,keys:!!c.project.keys,v:c.project.vary?c.project.vary[0]:null,inp:c.project.answers?str(c.project.answers(c.project.vary?c.project.vary[0]:undefined)):null}])}))""", f'{ROOT}/src/course.js']))
phone = 'phone' in sys.argv; flat = 'flat' in sys.argv; tag = ('m' if phone else 'd') + ('f' if flat else ''); only = [int(a) for a in sys.argv[1:] if a.isdigit()] or list(range(1, 11))
def before(n): # everything up to chapter n is done
    old = [s for s in C['steps'] if s['n'] < n]; t = int(time.time() * 1000)
    return {'epoch': 0, 'typed': 900, 'done': {s['id']: t for s in old}, 'at': {}, 'cards': {c: {'l': 1, 'd': '2090-01-01', 't': t} for s in old for c in s.get('cards', [])}, 'runs': {str(s['n']): {'code': s['project'], 'inputs': s['inp'] or [], 'v': s['v'], 't': t} for s in old if 'project' in s}, 'code': {}, 'robot': {'name': 'Bolt', 'friend': 'Sam', 't': t}}
def answer(pg, given, keys): # what a child types or which keys he presses
    if keys:
        pg.wait_for_selector('#keys:not([hidden])', timeout=60000)
        for k in given:
            pg.wait_for_function("stage => document.querySelector('.res') || !document.querySelector('.ed .now') || true"); pg.keyboard.press(k); pg.wait_for_timeout(150 if flat else 400)
            if pg.query_selector('.res'): return
        return
    n = 0
    while True:
        pg.wait_for_function("!document.querySelector('#ask').hidden || document.querySelector('.res')", timeout=60000)
        if pg.query_selector('.res') or n >= len(given): return
        pg.fill('#reply', given[n]); pg.press('#reply', 'Enter'); n += 1; pg.wait_for_timeout(60)
def shot(pg, name): pg.screenshot(path=f'{SHOTS}/{tag}-{name}.png')
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 800}, has_touch=phone, is_mobile=phone, device_scale_factor=2 if phone else 1); wire(ctx, not flat)
    pg = ctx.new_page(); errs = listen(pg); pg.add_init_script("Math.random = () => 0"); pg.goto(URL)
    pg.evaluate("s => { localStorage.setItem('robot-road-speed', '7'); if (s) localStorage.setItem('robot-road-1', JSON.stringify(s)); }", before(only[0]) if only[0] > 1 else None); pg.reload(); pg.wait_for_selector('.stage.on', timeout=20000); pg.wait_for_timeout(500); shot(pg, 'start'); pg.click('.go .btn')
    for s in [s for s in C['steps'] if only[0] <= s['n'] <= only[-1]]:
        t0 = time.time()
        if 'project' in s:
            pg.wait_for_function("t => document.querySelector('.bar h1')?.textContent.includes(t) && document.querySelector('#page')", arg=s['t']); shot(pg, f"story{s['n']}"); pg.click('#page .btn'); pg.fill('#code', s['project']); shot(pg, f"code{s['n']}")
            pg.click('#run')
            if s['inp']: answer(pg, s['inp'], s['keys'])
            pg.wait_for_function("document.querySelector('#res')?.textContent.includes('New part') || document.querySelector('.res.err,.res:not(.win)')", timeout=120000); assert pg.query_selector('.res.win'), (s['id'], pg.inner_text('.res')); pg.wait_for_timeout(300); shot(pg, f"part{s['n']}"); print(s['id'], pg.inner_text('.res b'), '|', pg.inner_text('.say'), f'| {time.time() - t0:.0f} s', flush=True)
            pg.click('.res .btn >> text=Back to the road'); pg.wait_for_selector('.home'); pg.wait_for_timeout(700); shot(pg, f"home{s['n']}")
            if pg.query_selector('.go > .btn:not(.line)') and s['n'] < only[-1]: pg.click('.go > .btn:not(.line)')
            continue
        pg.wait_for_function("t => document.querySelector('.bar h1')?.textContent === t && (document.querySelector('#code') || document.querySelector('#line'))", arg=s['t'])
        n = 0
        while pg.query_selector('#line'):
            what = pg.inner_text('.what'); code = next(v[1] for v in C['cards'].values() if v[0] == what); pg.fill('#line', code); pg.press('#line', 'Enter'); n += 1; pg.wait_for_timeout(40)
        pg.wait_for_selector('#page'); shot(pg, f"rule{s['id']}"); pg.click('#page .btn'); assert [e.inner_text() for e in pg.query_selector_all('.tabs .lock')] == ['Change it', 'From memory'], 'the next steps must be locked'
        for k, r in enumerate(s['rounds']):
            pg.wait_for_selector('#code'); assert pg.input_value('#code') == '', (s['id'], k, 'editor is not empty')
            pg.fill('#code', r['answer']); pg.click('#run')
            if r['inp']: answer(pg, r['inp'], r['keys'])
            pg.wait_for_selector('.res', timeout=120000)
            assert pg.query_selector('.res.win'), (s['id'], k, pg.inner_text('.res'))
            if k == 1: pg.wait_for_timeout(200); shot(pg, f"win{s['id']}")
            pg.click('.res .btn')
        assert pg.evaluate('document.scrollingElement.scrollHeight <= innerHeight'), 'the page scrolls'
        print(s['id'], f"warm-up cards: {n}, {time.time() - t0:.0f} s", flush=True)
    print('home:', pg.inner_text('.go')[:300].replace('\n', ' / '))
    if 'nobig' not in sys.argv:
        pg.click('.go >> text=Big Run'); pg.wait_for_selector('.big'); done = 0
        for k in range(600):
            pg.wait_for_timeout(500)
            if k % 5 == 0 and k < 60: shot(pg, f'run{k // 5}')
            if 'That was your code' in (pg.text_content('#res') or ''): done = 1; break
        assert done, 'Big Run does not end'; print('Big Run:', pg.inner_text('.res').replace('\n', ' / ')); shot(pg, 'runend')
    pg.reload(); pg.wait_for_timeout(500); pg.goto(URL + '#robot'); pg.wait_for_selector('.home'); print('after reload:', pg.text_content('.score') or '')
    print('errors:', errs); b.close()
