# Every screen in windows of many sizes: nothing scrolls, nothing sticks out, every button can be reached
import subprocess, sys
from ui import *
SIZES = [(1920, 950), (1440, 780), (1366, 650), (1280, 600), (1024, 690), (1000, 560), (768, 950), (700, 600), (430, 780), (390, 664), (360, 560), (844, 330)]
if len(sys.argv) > 1 and 'x' in sys.argv[1]: SIZES = [tuple(map(int, a.split('x'))) for a in sys.argv[1:] if 'x' in a]
ALL = json.loads(subprocess.check_output(['node', '-e', "const {CHAPTERS}=require(process.argv[1]);console.log(JSON.stringify(CHAPTERS.flatMap(c=>[...c.lessons.map(l=>({id:l.id,sample:l.sample,change:l.rounds[1].answer})),{id:c.project.id,n:String(c.n),code:c.project.answer,v:c.project.vary?c.project.vary[0]:null,inp:c.project.answers?c.project.answers(c.project.vary?c.project.vary[0]:undefined).map(String):[]}])))", f'{ROOT}/src/course.js']))
BY = {x['id']: x for x in ALL}; IDS = [x['id'] for x in ALL]
def state(n, due): return {'epoch': 0, 'rules': RULES, 'typed': 1812, 'done': {k: 1 for k in IDS[:n]}, 'at': {}, 'cards': {c: {'l': 1, 'd': '2020-01-01' if due else '2090-01-01', 't': 1} for c in (['begin', 'end', 'say', 'go'] if n else [])}, 'runs': {x['n']: {'code': x['code'], 'inputs': x['inp'], 'v': x['v'], 't': 1} for x in ALL[:n] if 'code' in x}, 'code': {}, 'robot': {'name': 'Bolt', 't': 1} if n > 4 else {}}
CHECK = """() => {
  const W = innerWidth, H = innerHeight, bad = [], see = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden'; }, d = document.scrollingElement;
  if (d.scrollHeight > H + 1 || d.scrollWidth > W + 1) bad.push(`the page scrolls: ${d.scrollWidth}x${d.scrollHeight}`);
  const app = document.querySelector('#app'); if (app.scrollHeight > app.clientHeight + 1 || app.scrollWidth > app.clientWidth + 1) bad.push(`the game does not fit: ${app.scrollWidth}x${app.scrollHeight} in ${app.clientWidth}x${app.clientHeight}`);
  for (const e of document.querySelectorAll('button,a,input,textarea,h1,.stage,.task,.ed,.sample')) { if (!see(e) || e.closest('.ch,.page,.res,.over>div,.scroll')) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`sticks out: ${e.className || e.id || e.tagName} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
  const A = document.querySelector('.stage')?.getBoundingClientRect(), B = document.querySelector('.work,.side,.big aside')?.getBoundingClientRect(); if (A && B && A.width && B.width && Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 2 && !document.querySelector('.party')) bad.push('the stage covers the rest');
  for (const e of document.querySelectorAll('.pad')) if (see(e) && e.scrollHeight > e.clientHeight + 1) bad.push(`lines are cut off: ${e.scrollHeight} in ${e.clientHeight}`);
  const inner = ['.sample', '.scroll', '.page', '.ch', '.res', '.over>div'].flatMap(q => [...document.querySelectorAll(q)].filter(see).map(e => [q, e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth])).filter(x => x[1] > 1 || x[2] > 1).map(x => `${x[0]} +${x[1]}/${x[2]}`);
  const st = document.querySelector('.stage')?.getBoundingClientRect(), ed = document.querySelector('.ed'), v = ed && getComputedStyle(ed);
  return { bad, inner, stage: st && `${Math.round(st.width)}x${Math.round(st.height)}`, code: v && `${v.fontSize}/${v.lineHeight}` };
}"""
total = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in SIZES:
        touch = min(w, h) < 500 or (w, h) in ((768, 950), (1024, 690))
        ctx = b.new_context(viewport={'width': w, 'height': h}, screen={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); wire(ctx, 'flat' not in sys.argv); k = 0
        def look(name, wait=250):
            global total; pg.wait_for_timeout(wait); r = pg.evaluate(CHECK); total += len(r['bad']); pg.screenshot(path=f'{SHOTS}/s{w}-{name}.png'); print(f"  {name:10} stage {r['stage']}  code {r['code']}", '  scrolls inside: ' + ', '.join(r['inner']) if r['inner'] else '', '  BAD ' + '; '.join(r['bad']) if r['bad'] else '')
        def fresh(st):
            pg = ctx.new_page(); errs = listen(pg); pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('robot-road-speed', '7'); if (s) localStorage.setItem('robot-road-1', JSON.stringify(s)); }", st); pg.reload(); pg.wait_for_selector('.stage.on', timeout=20000); return pg, errs
        print(f'{w}x{h}', 'touch' if touch else '')
        pg, errs = fresh(None); look('new', 900); pg.click('.go .btn'); pg.wait_for_selector('#page'); look('rule'); pg.click('#page .btn'); look('first')
        pg.close(); pg, e = fresh(state(9, True)); errs += e; look('home', 900)
        pg.click('.map button >> nth=0'); look('chapter'); pg.close(); pg, e = fresh(state(9, True)); errs += e
        pg.click('#grown'); look('parents'); pg.click('.over .shut')
        pg.goto(URL + '#warm-up'); pg.wait_for_selector('#line'); look('warm-up', 500); pg.fill('#line', 'zz'); pg.press('#line', 'Enter'); look('copy'); pg.close()
        pg, e = fresh(state(13, False)); errs += e; pg.goto(URL + '#lesson-3-4'); pg.wait_for_selector('#code'); look('sample', 600)
        pg.fill('#code', "begin\n  writeln('Hello')\n  go(2);\nend."); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(400); pg.click('#run'); pg.wait_for_selector('.res'); look('bug', 400)
        pg.click('#tip'); look('hint'); pg.goto(URL + '#lesson-3-3'); pg.wait_for_selector('#code'); pg.click('.tabs button >> nth=1'); pg.wait_for_timeout(200)
        pg.goto(URL + '#lesson-1-2'); pg.wait_for_function("document.querySelector('h1').textContent === 'Go!'"); pg.fill('#code', 'begin\n  go(3);\nend.'); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(400); pg.click('#run'); pg.wait_for_selector('.res.win', timeout=30000); look('win', 700)
        pg.goto(URL + '#project-3'); pg.wait_for_selector('#page'); look('story', 500); pg.click('#page .btn'); pg.fill('#code', "var\n  a, b: integer;\nbegin\n  writeln('How long is bridge one?');\n  readln(a);\n  writeln('How long is bridge two?');\n  readln(b);\n  go(a);\nend."); pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(400); look('project')
        pg.click('#run'); pg.wait_for_selector('#ask:not([hidden])', timeout=20000); look('ask', 500)
        for v in ('2', '3'): pg.wait_for_selector('#ask:not([hidden])', timeout=20000); pg.fill('#reply', v); pg.press('#reply', 'Enter'); pg.wait_for_timeout(100)
        pg.wait_for_selector('.res', timeout=30000); look('fail', 600)
        pg.goto(URL + '#big-run'); pg.wait_for_selector('.big'); look('big', 1500); pg.wait_for_function("document.querySelector('.res')?.textContent.includes('That was your code')", timeout=60000); look('big-end', 600)
        pg.close(); pg, e = fresh(state(48, False)); errs += e; blur = lambda: (pg.evaluate('document.activeElement.blur()'), pg.wait_for_timeout(350)) # the long programs of the last chapters
        for id, name in (('7-3', 'long-7-3'), ('8-3', 'long-8-3'), ('10-3', 'long-10-3')):
            pg.goto(URL + '#lesson-' + id); pg.wait_for_function("t => document.querySelector('#smp')?.textContent === t", arg=BY[id]['sample']); look(name, 400); pg.click('.tabs button >> nth=0'); pg.wait_for_timeout(150); pg.fill('#code', BY[id]['change']); blur(); look(name + 'b')
        pg.goto(URL + '#lesson-9-4'); pg.wait_for_function("document.querySelector('h1').textContent === 'Which Key?'"); pg.fill('#code', BY['9-4']['sample']); blur(); pg.click('#run'); pg.wait_for_selector('#keys:not([hidden])', timeout=20000); look('keys', 500); pg.keyboard.press('q'); pg.wait_for_selector('.res', timeout=20000)
        pg.goto(URL + '#lesson-9-1'); pg.wait_for_function("document.querySelector('h1').textContent === 'Dots of Light'"); look('screen', 500)
        pg.goto(URL + '#project-10'); pg.wait_for_selector('#page'); look('story10', 500); pg.click('#page .btn'); pg.fill('#code', BY['10-p']['code']); blur(); look('project10')
        pg.goto('about:blank'); pg.goto(URL + '#sandbox'); pg.wait_for_selector('.stage.on', timeout=20000); look('sandbox', 700); pg.click('.res .shut'); pg.click('#tabs button'); look('build', 700)
        for t in ('robot', 'thing', 'arrow'): pg.click(f'[data-id={t}]'); look('tool-' + t, 60) # the longest texts about the tools
        pg.click('#tabs button'); pg.fill('#code', BY['9-p']['code']); blur(); look('free'); pg.click('#idea'); look('idea'); pg.click('.res .shut'); pg.click('#book'); look('words'); pg.click('#words .shut'); pg.click('#run'); pg.wait_for_selector('#keys:not([hidden])', timeout=20000); look('free-keys', 600); pg.click('#run')
        for t in ('field', 'maze', 'screen', 'empty'): pg.click('#desks'); pg.click(f'[data-new={t}]'); pg.wait_for_timeout(300)
        look('empty', 500); pg.click('#desks'); look('desks'); pg.click('.over .shut')
        def soon(used, next): pg.evaluate("([u, n]) => { const c = JSON.parse(localStorage.getItem('robot-road-play')); localStorage.setItem('robot-road-play', JSON.stringify([c[0], c[1] + u, n])); dispatchEvent(new StorageEvent('storage', { key: 'robot-road-play' })); }", [used, next])
        for i, name in ((51, 'q-long'), (36, 'q-type'), (38, 'q-choose'), (83, 'q-words'), (None, 'q-command')): # the biggest questions
            pg.evaluate("i => { if (i === null) Math.random = () => 0; else { Math.random = () => 0.9; window.nextQuestion = () => makeQuestion(i, () => 0.6); } }", i); soon(1, -1); pg.wait_for_selector('#question', timeout=9000); look(name)
            if pg.query_selector('.options'): pg.evaluate("[...document.querySelectorAll('.options button')].find(b => b.textContent !== makeQuestion(%s, () => 0.6).right).click()" % i)
            else: pg.fill('#reply1 input', '99999'); pg.click('#reply1 button')
            look(name + '-no'); pg.click('#question .quiet'); pg.wait_for_selector('.home'); soon(1, 300); pg.evaluate("location.hash = 'sandbox'"); pg.wait_for_selector('#desks')
        soon(5000, 300); pg.wait_for_function("document.querySelector('#app').innerText.includes('Time for a lesson')", timeout=9000); look('closed', 500); pg.click('.two .line'); pg.wait_for_selector('.home'); look('home-closed', 500); pg.click('#grown'); unlock(pg); look('settings'); pg.evaluate("document.querySelector('.over>div').scrollTop = 9999"); look('settings2')
        pg.close(); pg, e = fresh(state(len(IDS), False)); errs += e; look('all-done', 900)
        if errs: print('  errors:', errs); total += len(errs)
        ctx.close()
    b.close()
print('problems:', total)
