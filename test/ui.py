# Helpers for the browser tests: a small web server, and fonts and three.js from node_modules instead of the internet
import functools, http.server, json, pathlib, re, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'test' / 'shots'; SHOTS.mkdir(exist_ok=True)
LIB = ROOT / 'node_modules'
FONTS = {'Golos Text': 'golos-text', 'JetBrains Mono': 'jetbrains-mono', 'Shantell Sans': 'shantell-sans'}
CSS = ''.join(f"@font-face{{font-family:'{f}';font-weight:100 900;font-display:block;src:url(https://fonts.gstatic.com/{d}/latin.woff2) format('woff2')}}\n" for f, d in FONTS.items())

def wire(ctx, net=True):
    ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=CSS, headers={'Access-Control-Allow-Origin': '*'}))
    def woff(r):
        d = re.search(r'gstatic\.com/([\w-]+)/', r.request.url)[1]
        r.fulfill(content_type='font/woff2', body=(LIB / f'@fontsource-variable/{d}/files/{d}-latin-wght-normal.woff2').read_bytes(), headers={'Access-Control-Allow-Origin': '*'})
    ctx.route('https://fonts.gstatic.com/**', woff)
    three = (LIB / 'three/build/three.min.js').read_text()
    for u in ('https://cdn.jsdelivr.net/**', 'https://unpkg.com/**'): ctx.route(u, (lambda r: r.fulfill(content_type='text/javascript', body=three)) if net else (lambda r: r.abort()))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/index.html'

PIN = '4711' # the code of the parents in these tests
def mixed(t): # like in the page: only this is written down, never the code
    h = 2166136261
    for c in 'road' + t: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    s = ''
    while h: s = '0123456789abcdefghijklmnopqrstuvwxyz'[h % 36] + s; h //= 36
    return s
RULES = {'per': 15, 'ask': 5, 'code': mixed(PIN), 't': 1} # the settings of the parents
FREE = {**RULES, 'per': 0, 'ask': 0} # the sandbox without a clock and without questions
def remember(pg, state, speed=8): # begin with this memory: from another page, so that the game does not write over it
    pg.goto(URL.replace('index.html', 'README.md')); pg.evaluate("([s, v]) => { localStorage.clear(); localStorage.setItem('robot-road-speed', v); localStorage.setItem('robot-road-1', JSON.stringify(s)); }", [state, str(speed)])
def unlock(pg): pg.fill('#pin', PIN); pg.click('#gate button'); pg.wait_for_selector('#mins')

def listen(pg): # collects everything that goes wrong on the page
    errs = []
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:400]))
    return errs
