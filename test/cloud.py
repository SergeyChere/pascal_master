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
    a.click('.go .btn'); a.click('#page .btn')
    for w in ('Hello!', 'Good morning!', 'I am ready!'):
        a.wait_for_selector('#code'); a.fill('#code', f"begin\n  writeln('{w}');\nend."); a.click('#run'); a.wait_for_selector('.res.win', timeout=20000)
        if w != 'I am ready!': a.click('#more')
    a.wait_for_timeout(2500); n = store['sets']; a.wait_for_timeout(4000); print('writes:', n, '| no loop:', store['sets'] == n, '|', list(store['doc']['done']), list(store['doc']['cards']))
    b2, c = device(p); c.wait_for_timeout(800); print('second device:', c.inner_text('.go .btn')); c.click('#grown'); print(c.inner_text('#saved'))
    c.click('#reset'); c.click('#reset'); c.wait_for_timeout(2500); a.goto(URL + '#robot'); a.wait_for_timeout(1500); print('start over reached the first device:', a.inner_text('.go .btn'))
    n = store['sets']; a.wait_for_timeout(3000); print('all writes:', n, '| quiet:', store['sets'] == n); b1.close(); b2.close()
