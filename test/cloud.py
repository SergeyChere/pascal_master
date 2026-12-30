# Two devices with one Claude account: progress must meet, and saving must not go round in circles
import sys
from ui import *
store = {'doc': None, 'sets': 0}
MOCK = """
(() => { let subs = [], last = undefined;
  const snap = d => ({ exists: d !== null, id: 'road', data: () => d === null ? undefined : Object.freeze(d), metadata: { fromCache: false, hasPendingWrites: false } });
  const poll = async () => { const d = await window.__get(); const s = JSON.stringify(d); if (s !== last) { last = s; subs.forEach(f => f(snap(d))); } };
  setInterval(poll, 150);
  const db = { collection: p => { if (p.split('/').length % 2 === 0) throw new TypeError('an even path'); window.__path = p; return { doc: id => ({ set: async d => { await window.__set(d); }, onSnapshot: (n) => { subs.push(n); last = undefined; poll(); return () => {}; } }) }; } };
  window.claude = { use: async n => ({ db, user: { id: async () => 'u_parent' } })[n] ?? null };
})()"""
def get(): return store['doc']
def put(d): store['doc'] = dict(sorted(d.items(), reverse=True)); store['sets'] += 1   # other key order on purpose
def device(p):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 860}); wire(ctx)
    pg = ctx.new_page(); pg.expose_function('__get', get); pg.expose_function('__set', put); pg.add_init_script(MOCK); pg.on('pageerror', lambda e: print('ERROR', e))
    pg.goto(URL); pg.wait_for_selector('.stage.on'); pg.evaluate("localStorage.setItem('robot-road-speed','6')"); pg.wait_for_timeout(500); return b, pg
with sync_playwright() as p:
    b1, a = device(p); a.wait_for_timeout(2500); print('an empty start is not saved:', store['sets'] == 0, '|', a.evaluate('window.__path'))
    remember(a, {'rules': FREE}, 6); a.goto(URL); a.wait_for_selector('.stage.on'); a.click('.go .btn'); a.click('#page .btn') # without the clock: it has a test of its own
    for w in ('Hello!', 'Good morning!', 'I am ready!'):
        a.wait_for_selector('#code'); a.fill('#code', f"begin\n  writeln('{w}');\nend."); a.click('#run'); a.wait_for_selector('.res.win', timeout=20000)
        if w != 'I am ready!': a.click('#more')
    a.wait_for_timeout(2500); n = store['sets']; a.wait_for_timeout(4000); print('writes:', n, '| no loop:', store['sets'] == n, '|', list(store['doc']['done']), list(store['doc']['cards']))
    b2, c = device(p); c.wait_for_timeout(800); print('second device:', c.inner_text('.go .btn')); c.click('#grown'); print(c.inner_text('#saved')); unlock(c); print('the settings came along:', c.eval_on_selector_all('#mins, #every', 'all => all.map(s => s.value)'))
    c.click('#reset'); c.click('#reset'); c.wait_for_timeout(2500); a.goto(URL + '#robot'); a.wait_for_timeout(1500); print('start over reached the first device:', a.inner_text('.go .btn'))
    # the desks of the sandbox: both devices make one, and both have two
    open_ = lambda d: (d.goto('about:blank'), d.goto(URL + '#sandbox'), d.wait_for_selector('.stage.on'), d.wait_for_timeout(700)); names = lambda d: (d.click('#desks'), d.eval_on_selector_all('.desks:not(.new) b', 'all => all.map(b => b.textContent)'), d.click('.over .shut'))[1]
    open_(a); a.fill('#code', 'program Moon;'); a.wait_for_timeout(2500); open_(c); print('the desk of the first device:', names(c)); c.click('#desks'); c.click('[data-new=maze]'); c.wait_for_timeout(500); c.fill('#code', 'program Mars;'); c.wait_for_timeout(2500); print('and both on the first one:', names(a), '| it stays open:', a.inner_text('h1'))
    c.click('#desks'); c.click('.desks li >> nth=0 >> .gone'); c.click('.desks li >> nth=0 >> .gone'); c.click('.over .shut'); c.wait_for_timeout(2500); a.wait_for_timeout(500); print('deleted on the second device, the first one opens another:', a.inner_text('h1'), names(a))
    n = store['sets']; a.wait_for_timeout(6000); print('all writes:', n, '| quiet:', store['sets'] == n)
    # the clock runs every second, but the account hears of it about once a minute
    for d in (a, c): d.goto('about:blank')
    store['doc'] = {**store['doc'], 'rules': {**RULES, 't': 9}, 'done': {'1-1': 1}, 'play': {'got': {'hello': 900}, 'used': 100, 'next': 280}}
    for d in (a, c): d.goto(URL + '#sandbox'); d.wait_for_selector('.stage.on'); d.wait_for_timeout(1500)
    print('one clock on both devices:', [d.inner_text('#clock').strip() for d in (a, c)]); a.wait_for_timeout(3000); n = store['sets']
    for k in range(8): a.mouse.move(300 + k, 300); c.mouse.move(300 + k, 300); a.wait_for_timeout(1000)
    print('writes in eight seconds of play:', store['sets'] - n, '(at most 2)'); a.click('.back'); a.wait_for_timeout(2500); print('used:', store['doc']['play']['used'] > 105); b1.close(); b2.close()
