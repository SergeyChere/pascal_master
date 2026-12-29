# Every screen in windows of many sizes: nothing scrolls, nothing sticks out, every button can be reached
import sys
from ui import *
SIZES = [(1920, 950), (1440, 780), (1366, 650), (1280, 600), (1024, 690), (1000, 560), (768, 950), (700, 600), (430, 780), (390, 664), (360, 560), (844, 330)]
if len(sys.argv) > 1 and 'x' in sys.argv[1]: SIZES = [tuple(map(int, a.split('x'))) for a in sys.argv[1:] if 'x' in a]
CODE = {'1': "begin\n  go(3);\n  turnRight;\n  go(2);\nend.", '2': "var\n  name: string;\nbegin\n  readln(name);\nend.", '3': 'begin\nend.'}
IDS = ['1-1', '1-2', '1-3', '1-4', '1-p', '2-1', '2-2', '2-3', '2-p', '3-1', '3-2', '3-3', '3-4', '3-p']
def state(n, due): return {'epoch': 0, 'typed': 1812, 'done': {k: 1 for k in IDS[:n]}, 'at': {}, 'cards': {c: {'l': 1, 'd': '2020-01-01' if due else '2090-01-01', 't': 1} for c in (['begin', 'end', 'say', 'go'] if n else [])}, 'runs': {c: {'code': CODE[c], 'inputs': ['Max'], 'v': None, 't': 1} for c in '123' if f'{c}-p' in IDS[:n]}, 'code': {}, 'robot': {'name': 'Bolt', 't': 1} if n > 4 else {}}
CHECK = """() => {
  const W = innerWidth, H = innerHeight, bad = [], see = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden'; }, d = document.scrollingElement;
  if (d.scrollHeight > H + 1 || d.scrollWidth > W + 1) bad.push(`the page scrolls: ${d.scrollWidth}x${d.scrollHeight}`);
  const app = document.querySelector('#app'); if (app.scrollHeight > app.clientHeight + 1 || app.scrollWidth > app.clientWidth + 1) bad.push(`the game does not fit: ${app.scrollWidth}x${app.scrollHeight} in ${app.clientWidth}x${app.clientHeight}`);
  for (const e of document.querySelectorAll('button,a,input,textarea,h1,.stage,.task,.ed,.sample')) { if (!see(e) || e.closest('.ch,.page,.res,.over>div,.scroll')) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`sticks out: ${e.className || e.id || e.tagName} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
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
        if errs: print('  errors:', errs); total += len(errs)
        ctx.close()
    b.close()
print('problems:', total)
