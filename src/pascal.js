// ===== Pascal in the browser: reads a program and runs it step by step =====
// Pascal.compile(src) -> { note, start(io) }, or throws PasError { line, message }.
// start() is a generator. It yields { out } (text), { act, n } (robot moves), { need } (waits for an answer), { tick }.
// A "box" is a variable: that is the word the lessons use.
const Pascal = (() => {
  class PasError extends Error {
    constructor(line, msg, col = 0) { super(msg); this.line = line; this.col = col; }
  }

  const KW = new Set(('program uses const type var begin end if then else case of for to downto do while repeat until ' +
    'procedure function array record set file div mod and or not xor in with nil').split(' '));
  const PROCS = 'write writeln read readln randomize inc dec insert delete str val halt exit break continue'.split(' ');
  const FUNCS = ('abs sqr sqrt round trunc int frac odd random length copy pos upcase uppercase lowercase concat ' +
    'chr ord succ pred inttostr strtoint sin cos pi low high').split(' ');
  const TYPES = {
    integer: 'integer', longint: 'integer', int64: 'integer', byte: 'integer', word: 'integer', shortint: 'integer',
    smallint: 'integer', cardinal: 'integer', real: 'real', double: 'real', single: 'real', extended: 'real',
    string: 'string', ansistring: 'string', char: 'char', boolean: 'boolean',
  };
  const TYPE_SLIPS = { int: 'integer', number: 'integer', num: 'integer', str: 'string', text: 'string', float: 'real', bool: 'boolean' };
  const NAMES = { integer: 'a number', real: 'a number with a dot', string: 'words', char: 'words', boolean: 'a yes-or-no answer', array: 'a list' };
  // robot commands: name -> does it take a number?
  const ROBOT = { go: true, turnleft: false, turnright: false };
  const SPELL = { go: 'go', turnleft: 'turnLeft', turnright: 'turnRight' };
  // words children try first -> what they need
  const ALIAS = { left: 'turnLeft', right: 'turnRight', turn: 'turnLeft or turnRight', forward: 'go', move: 'go', drive: 'go', walk: 'go', run: 'go', step: 'go', say: 'writeln', print: 'writeln', println: 'writeln', talk: 'writeln', ask: 'readln', input: 'readln', listen: 'readln' };
  const MAXINT = 2147483647;

  // ---------- "did you mean..." ----------
  function distance(a, b) {
    const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function near(word, list) {
    let best = null, bd = word.length <= 3 ? 1.5 : word.length <= 4 ? 2 : 3;
    for (const w of list) { const x = distance(word, w); if (x > 0 && x < bd) { bd = x; best = w; } }
    return best;
  }

  // ---------- Russian letters outside quotes ----------
  const KEYS_RU = 'йцукенгшщзфывапролдячсмить', KEYS_EN = 'qwertyuiopasdfghjklzxcvbnm';
  const TWINS = { а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i' };
  const CYR = /[А-Яа-яЁёІі]/;
  function russianWord(raw, src, before, rest) {
    const low = raw.toLowerCase();
    const known = new Set([...KW, ...PROCS, ...Object.keys(ROBOT), ...FUNCS, ...Object.keys(TYPES), ...(src.toLowerCase().match(/[a-z_][a-z_0-9]*/g) || [])]);
    const typed = [...low].map(c => KEYS_RU.includes(c) ? KEYS_EN[KEYS_RU.indexOf(c)] : c).join('');
    if (known.has(typed) && typed.length > 1) return `Your keyboard is in Russian: «${raw}» is ${typed}. Switch it to English.`;
    const twin = [...low].map(c => TWINS[c] || c).join('');
    if (!CYR.test(twin) && known.has(twin)) return `A Russian letter is hiding in the word ${twin}. Type this word again in English.`;
    if (/^\S+\s*:/.test(rest) || /\bvar\s+$/i.test(before)) return `Box names use English letters. Instead of «${raw}» try another name, for example: name`;
    if (/write(ln)?\s*\($|,\s*$/i.test(before)) {
      const text = rest.split(/\)\s*;?\s*$/)[0].replace(/'/g, '').trim();
      if (text && text.length <= 40) return `Text needs quotes, like this: '${text}'`;
    }
    return `The word «${raw}» has no quotes. If it is text, put it in quotes: '${raw}'`;
  }

  // ---------- cutting the text into pieces ----------
  function lex(source) {
    const s = source.replace(/\r\n?/g, '\n').replace(/[\u2018\u2019\u201A\u201B\u2032\u00B4`]/g, "'").replace(/[\u00A0\u2009\u202F]/g, ' ');
    const out = [];
    let i = 0, line = 1, bol = 0;
    const digit = c => c >= '0' && c <= '9';
    const push = (k, v, st) => out.push({ k, v, raw: s.slice(st, i), line, col: st - bol, pos: st, end: i });
    const fail = (msg, st) => out.push({ k: 'err', v: '', raw: '', line, col: st - bol, pos: st, end: s.length, err: new PasError(line, msg, st - bol) });
    const lineAt = st => { const e = s.indexOf('\n', st); return s.slice(bol, e < 0 ? s.length : e); };
    while (i < s.length) {
      const c = s[i], st = i;
      if (c === '\n') { i++; line++; bol = i; continue; }
      if (c === ' ' || c === '\t') { i++; continue; }
      if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (c === '{' || (c === '(' && s[i + 1] === '*')) {
        const close = c === '{' ? '}' : '*)', e = s.indexOf(close, i + 1);
        if (e < 0) { fail(`The comment is not closed. Put ${close} at the end.`, st); return out; }
        for (; i < e; i++) if (s[i] === '\n') { line++; bol = i + 1; }
        i = e + close.length; continue;
      }
      if (c === "'" || (c === '#' && digit(s[i + 1] || ''))) {
        let v = '';
        for (;;) {
          if (s[i] === "'") {
            i++;
            for (;;) {
              if (i >= s.length || s[i] === '\n') {
                const extra = (lineAt(st).match(/'/g) || []).length >= 3 ? " If you need ' inside the text, type it two times: ''" : '';
                fail(`The text is not closed. Put ' right after the last word.${extra}`, st); return out;
              }
              if (s[i] === "'") { if (s[i + 1] === "'") { v += "'"; i += 2; continue; } i++; break; }
              v += s[i++];
            }
          } else if (s[i] === '#' && digit(s[i + 1] || '')) {
            i++; let n = ''; while (digit(s[i] || '')) n += s[i++];
            v += String.fromCharCode(+n);
          } else break;
        }
        push('str', v, st); continue;
      }
      if (/[A-Za-z_]/.test(c) || CYR.test(c)) {
        while (i < s.length && (/[A-Za-z_0-9]/.test(s[i]) || CYR.test(s[i]))) i++;
        const raw = s.slice(st, i), low = raw.toLowerCase();
        if (CYR.test(raw)) { const l = lineAt(st); fail(russianWord(raw, s.slice(0, st), l.slice(0, st - bol), l.slice(st - bol)), st); return out; }
        push(KW.has(low) ? 'kw' : 'id', low, st); continue;
      }
      if (digit(c)) {
        let real = false;
        while (digit(s[i] || '')) i++;
        if (s[i] === '.' && digit(s[i + 1] || '')) { real = true; i++; while (digit(s[i] || '')) i++; }
        if (/[eE]/.test(s[i] || '') && /^[eE][+-]?\d/.test(s.slice(i, i + 3))) { real = true; i += 2; while (digit(s[i] || '')) i++; }
        if (/[A-Za-z_]/.test(s[i] || '')) { fail('A name cannot start with a number. Start with a letter.', st); return out; }
        push(real ? 'real' : 'int', +s.slice(st, i), st); continue;
      }
      const two = s.slice(i, i + 2);
      if ([':=', '<=', '>=', '<>', '..'].includes(two)) { i += 2; push('sym', two, st); continue; }
      const slip = { '==': 'In Pascal we compare with just one =', '!=': 'In Pascal "not equal" looks like this: <>', '=>': 'Turn it around: >=', '=<': 'Turn it around: <=', '+=': 'Write it the long way: x := x + 1', '-=': 'Write it the long way: x := x - 1' }[two];
      if (slip) { fail(slip, st); return out; }
      if ('+-*/=<>()[],;:.^@'.includes(c)) { i++; push('sym', c, st); continue; }
      if ('−–—'.includes(c)) { i++; push('sym', '-', st); continue; }
      if ('"«»“”„'.includes(c)) { fail("Pascal uses single quotes: 'text'", st); return out; }
      if ('!?'.includes(c)) { fail(`The sign ${c} can only be inside the quotes.`, st); return out; }
      if (c === '%') { fail('For what is left after sharing, use the word mod.', st); return out; }
      fail(`The computer does not know the sign ${c} here. Check this line.`, st); return out;
    }
    out.push({ k: 'eof', v: '', raw: '', line, col: i - bol, pos: i, end: i });
    return out;
  }

  // ---------- kinds of values ----------
  const T = { integer: { k: 'integer' }, real: { k: 'real' }, string: { k: 'string' }, char: { k: 'char' }, boolean: { k: 'boolean' }, none: { k: 'none' } };
  const isNum = t => t.k === 'integer' || t.k === 'real';
  const isText = t => t.k === 'string' || t.k === 'char';
  const zero = t => t.k === 'array' ? { lo: t.lo, hi: t.hi, a: Array.from({ length: t.hi - t.lo + 1 }, () => zero(t.of)) }
    : t.k === 'string' ? '' : t.k === 'char' ? ' ' : t.k === 'boolean' ? false : 0;
  const clone = v => v && v.a ? { lo: v.lo, hi: v.hi, a: v.a.map(clone) } : v;
  const sameType = (a, b) => a.k === b.k && (a.k !== 'array' || (a.lo === b.lo && a.hi === b.hi && sameType(a.of, b.of)));
  const fits = (to, from) => sameType(to, from) || (to.k === 'real' && from.k === 'integer') || (to.k === 'string' && from.k === 'char');

  // ---------- building runnable pieces ----------
  // A piece is a function (env) => value. If it can pause (talk, move, wait, loop), it is a generator and has gen = true.
  function lift(kids, t, fn) {
    let f;
    if (kids.every(k => !k.gen)) {
      const [a, b] = kids;
      f = kids.length === 0 ? env => fn(env)
        : kids.length === 1 ? env => fn(a(env), env)
        : kids.length === 2 ? env => fn(a(env), b(env), env)
        : env => fn(...kids.map(k => k(env)), env);
    } else {
      f = function* (env) { const v = []; for (const k of kids) v.push(k.gen ? yield* k(env) : k(env)); return fn(...v, env); };
      f.gen = true;
    }
    f.t = t; return f;
  }
  const gen = (f, t = T.none) => { f.gen = true; f.t = t; return f; };
  const NOP = Object.assign(() => {}, { t: T.none, nop: true });
  function seq(list) {
    if (list.length === 1) return list[0];
    if (list.every(s => !s.gen)) return Object.assign(env => { for (const s of list) s(env); }, { t: T.none });
    return gen(function* (env) { for (const s of list) { if (s.gen) yield* s(env); else s(env); } });
  }
  const atLine = (line, s) => s.gen
    ? gen(function* (env) { env.rt.line = line; return yield* s(env); })
    : Object.assign(env => { env.rt.line = line; return s(env); }, { t: s.t, nop: s.nop });

  const BREAK = { signal: 'break' }, CONTINUE = { signal: 'continue' }, EXIT = { signal: 'exit' }, HALT = { signal: 'halt' };
  const oops = (env, msg) => new PasError(env.rt.line, msg);
  const bigCheck = (v, env) => { if (v > MAXINT || v < -MAXINT - 1) throw oops(env, 'This number is too big for an integer box.'); return v; };

  function show(v, t) {
    if (t.k === 'boolean') return v ? 'True' : 'False';
    if (t.k === 'real') return Number.isFinite(v) ? String(+v.toPrecision(15)) : 'too big';
    return String(v);
  }

  // ---------- reading the program ----------
  function compile(src) {
    const toks = lex(src);
    let p = 0, note = null, loopDepth = 0;
    const err = (t, msg) => new PasError(t.line, msg, t.col);
    const cur = () => { const t = toks[p]; if (t.k === 'err') throw t.err; return t; };
    const peek = n => toks[Math.min(p + n, toks.length - 1)];
    const prev = () => toks[Math.max(0, p - 1)];
    const is = v => { const t = toks[p]; return (t.k === 'sym' || t.k === 'kw') && t.v === v; };
    const isAny = l => l.some(is);
    const next = () => { const t = cur(); if (t.k !== 'eof') p++; return t; };
    const addNote = (line, msg) => { note = note || { line, msg }; };

    // --- which names exist here ---
    let scope = null;
    const open = fn => { scope = { names: new Map(), slots: [], up: scope, fn }; return scope; };
    const close = () => { const s = scope; scope = scope.up; return s; };
    const find = name => { let d = 0; for (let s = scope; s; s = s.up, d++) if (s.names.has(name)) return { ...s.names.get(name), d }; return null; };
    const allNames = kind => { const l = []; for (let s = scope; s; s = s.up) for (const [n, x] of s.names) if (!kind || x.kind === kind) l.push(n); return l; };
    const rawNames = new Map(toks.filter(t => t.k === 'id').map(t => [t.v, t.raw]).reverse());
    const label = n => rawNames.get(n) || n;
    function declare(tok, entry) {
      if (tok.k === 'kw') throw err(tok, `Pascal already uses the word ${tok.raw}. Choose another name.`);
      if (scope.names.has(tok.v)) throw err(tok, `The name ${tok.raw} is already taken. Choose another one.`);
      scope.names.set(tok.v, entry); return entry;
    }
    const addVar = (tok, t, ref = false) => declare(tok, { kind: 'var', t, slot: scope.slots.push({ t, ref }) - 1, ref });
    const newEnv = (sc, up, rt) => ({ v: sc.slots.map(s => s.ref ? null : zero(s.t)), up, rt });
    const envUp = (env, d) => { while (d--) env = env.up; return env; };

    // --- "something is missing" ---
    function needSemi() {
      const a = prev(), b = toks[p];
      const after = msg => new PasError(a.line, msg, a.col + a.raw.length);
      if (b.k === 'sym' && b.v === ')') return err(b, 'There is one ) too many.');
      if (b.k === 'sym' && ':,.'.includes(b.v) && b.line === a.line) return err(b, `Here is ${{ ':': 'a colon :', ',': 'a comma ,', '.': 'a dot .' }[b.v]} but we need a semicolon ;`);
      if (b.k === 'eof') return noEnd();
      if (b.line > a.line) return after('This line needs a semicolon ; at the end.');
      return b.k === 'err' ? b.err : err(b, 'Put a semicolon ; between the commands.');
    }
    const noEnd = () => new PasError(prev().line, 'The program is not finished. The last line must be end. with a dot.');
    function need(word, msg) {
      if (is(word)) return next();
      const t = toks[p];
      if (t.k === 'err' && t.line === prev().line) throw t.err;
      if (t.k === 'id' && near(t.v, [word])) throw err(t, `Did you mean ${word}?`);
      throw new PasError(prev().line, msg, prev().col + prev().raw.length);
    }
    function argEnd() {
      if (is(',')) { p++; return false; }
      if (is(')')) { p++; return true; }
      const t = toks[p], a = prev();
      if (t.line === a.line) {
        if (a.k === 'str' && t.pos === a.end) throw err(t, "This ' closes the text too early. If you need it inside the text, type it two times: ''");
        if (t.k === 'err') throw t.err;
        if (['str', 'id', 'int', 'real'].includes(t.k)) throw err(t, 'Put a comma between the parts.');
      }
      throw new PasError(a.line, 'The bracket is open. Close it with ) before the semicolon.', a.col + a.raw.length);
    }

    // --- math, questions and text ---
    const what = e => NAMES[e.t.k];
    function assignable(to, e, tok, box) {
      if (fits(to, e.t)) return;
      const where = `The box ${label(box || '')}`;
      if (box && to.k === 'integer' && isText(e.t)) throw err(tok, `${where} is for numbers, but you put words into it.` + (e.lit !== undefined && /^\s*-?\d+\s*$/.test(e.lit) ? ' Take the quotes away: numbers have no quotes.' : ''));
      if (box && to.k === 'string' && isNum(e.t)) throw err(tok, `${where} is for words, but you put a number into it. Use quotes, or make the box integer.`);
      if (to.k === 'integer' && e.t.k === 'real') throw err(tok, `${box ? where + ' is for whole numbers' : 'We need a whole number here'}, but this gives a number with a dot. To share evenly, use div.`);
      throw err(tok, box ? `You cannot put ${what(e)} into the box ${label(box)}.` : `We need ${NAMES[to.k]} here, but this is ${what(e)}.`);
    }
    const conv = t => t.k === 'array' ? clone : v => v;

    function expr() {
      let l = simple();
      while (isAny(['=', '<>', '<', '>', '<=', '>='])) {
        const op = next(), r = simple();
        if (!((isNum(l.t) && isNum(r.t)) || (isText(l.t) && isText(r.t)) || (l.t.k === 'boolean' && r.t.k === 'boolean'))) {
          if (l.t.k === 'boolean' || r.t.k === 'boolean') throw err(op, 'Put each question in its own brackets, like this: (a > 1) and (b < 5)');
          throw err(op, `You cannot compare ${what(l)} and ${what(r)}.`);
        }
        const f = { '=': (a, b) => a === b, '<>': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b }[op.v];
        l = lift([l, r], T.boolean, f);
      }
      if (is(':=')) throw err(cur(), 'To compare, use just = without the colon.');
      return l;
    }
    function simple() {
      let sign = null;
      if (is('+') || is('-')) sign = next();
      let l = term();
      if (sign) {
        if (!isNum(l.t)) throw err(sign, 'A minus can only stand before a number.');
        if (sign.v === '-') l = lift([l], l.t, a => -a || 0);
      }
      while (isAny(['+', '-', 'or', 'xor'])) {
        const op = next(), r = term();
        if (op.v === 'or' || op.v === 'xor') l = logic(op, l, r);
        else if (op.v === '+' && isText(l.t) && isText(r.t)) l = lift([l, r], T.string, (a, b) => a + b);
        else if (isNum(l.t) && isNum(r.t)) l = arith(l, r, op.v === '+' ? (a, b) => a + b : (a, b) => a - b);
        else if (op.v === '+') throw err(op, 'You cannot add words and a number. Inside writeln, put a comma between them.');
        else throw err(op, 'You can only take away numbers.');
      }
      return l;
    }
    function term() {
      let l = factor();
      while (isAny(['*', '/', 'div', 'mod', 'and'])) {
        const op = next(), r = factor();
        if (op.v === 'and') { l = logic(op, l, r); continue; }
        if (!isNum(l.t) || !isNum(r.t)) throw err(op, `The sign ${op.raw} works only with numbers. ` + (l.lit !== undefined || r.lit !== undefined ? 'Numbers have no quotes.' : 'Check what is in the boxes.'));
        if (op.v === '*') l = arith(l, r, (a, b) => a * b);
        else if (op.v === '/') l = lift([l, r], T.real, (a, b, env) => { if (b === 0) throw oops(env, 'You cannot divide by zero.'); return a / b; });
        else {
          if (l.t.k === 'real' || r.t.k === 'real') throw err(op, `${op.v} works only with whole numbers.`);
          const f = op.v === 'div' ? (a, b) => Math.trunc(a / b) || 0 : (a, b) => (a % b) || 0;
          l = lift([l, r], T.integer, (a, b, env) => { if (b === 0) throw oops(env, 'You cannot divide by zero.'); return f(a, b); });
        }
      }
      return l;
    }
    function arith(l, r, f) {
      return l.t.k === 'integer' && r.t.k === 'integer' ? lift([l, r], T.integer, (a, b, env) => bigCheck(f(a, b), env)) : lift([l, r], T.real, f);
    }
    function logic(op, l, r) {
      if (l.t.k !== 'boolean' || r.t.k !== 'boolean') throw err(op, `Put each question in its own brackets, like this: (a > 1) ${op.v} (b < 5)`);
      if (op.v === 'xor') return lift([l, r], T.boolean, (a, b) => a !== b);
      const stop = op.v === 'or';
      if (!l.gen && !r.gen) return Object.assign(env => l(env) === stop ? stop : r(env), { t: T.boolean });
      return gen(function* (env) { const a = l.gen ? yield* l(env) : l(env); return a === stop ? stop : r.gen ? yield* r(env) : r(env); }, T.boolean);
    }
    const lit = (v, t) => Object.assign(lift([], t, () => v), { lit: v });
    function factor() {
      const t = cur();
      if (t.k === 'int') { p++; if (t.v > MAXINT) throw err(t, 'This number is too big for an integer box.'); return Object.assign(lift([], T.integer, () => t.v), { num: t.v }); }
      if (t.k === 'real') { p++; return lift([], T.real, () => t.v); }
      if (t.k === 'str') { p++; return lit(t.v, t.v.length === 1 ? T.char : T.string); }
      if (is('(')) { p++; const e = expr(); need(')', 'The bracket is open. Close it with )'); return lift([e], e.t, v => v); }
      if (is('not')) { p++; const e = factor(); if (e.t.k !== 'boolean') throw err(t, 'After not, put the question in brackets, like this: not (a = 5)'); return lift([e], T.boolean, v => !v); }
      if (is('-') || is('+')) { p++; const e = factor(); if (!isNum(e.t)) throw err(t, 'A minus can only stand before a number.'); return t.v === '-' ? lift([e], e.t, v => -v || 0) : e; }
      if (t.k === 'id') return idValue();
      if (t.k === 'sym' && [')', ';', ','].includes(t.v)) throw err(t, `Something is missing before ${t.v}`);
      if (t.k === 'eof') throw noEnd();
      throw err(t, `${t.raw} does not belong here. Check this line.`);
    }

    // a box, a constant or a function inside an expression
    function idValue() {
      const t = next(), s = find(t.v);
      if (s && s.kind === 'const') return Object.assign(lift([], s.t, () => s.v), typeof s.v === 'string' ? { lit: s.v } : {});
      if (s && s.kind === 'var') return place(t, s).get;
      if (s && s.kind === 'func') return callUser(t, s);
      if (s && s.kind === 'proc') throw err(t, `${t.raw} is a command. Give it its own line.`);
      if (t.v === 'true' || t.v === 'false') return lift([], T.boolean, () => t.v === 'true');
      if (t.v === 'maxint') return lift([], T.integer, () => MAXINT);
      if (FUNCS.includes(t.v)) return builtinFunc(t);
      if (PROCS.includes(t.v)) throw err(t, `${t.raw} is a command. Give it its own line.`);
      const box = near(t.v, allNames()), fn = near(t.v, FUNCS);
      if (is('(')) throw err(t, `The computer does not know ${t.raw}.` + (fn ? ` Did you mean ${fn}?` : ''));
      throw err(t, `There is no box ${t.raw}.` + (box ? ` Did you mean ${label(box)}?` : ` If this is text, put it in quotes: '${t.raw}'`));
    }

    // a place in memory: x, a[i], s[i]
    function place(t, s) {
      const { d, slot } = s;
      let ty = s.t, simpleVar = true, name = t.v;
      let get = s.ref ? lift([], ty, env => envUp(env, d).v[slot].get()) : d === 0 ? lift([], ty, env => env.v[slot]) : lift([], ty, env => envUp(env, d).v[slot]);
      let ref = lift([], ty, env => { const e = envUp(env, d); return s.ref ? e.v[slot] : { get: () => e.v[slot], set: v => { e.v[slot] = v; } }; });
      while (is('[')) {
        simpleVar = false;
        const br = next();
        do {
          const i = expr();
          if (i.t.k !== 'integer') throw err(br, 'In the square brackets we need a whole number.');
          if (ty.k === 'array') {
            const a = get, at = (arr, n, env) => { if (n < arr.lo || n > arr.hi) throw oops(env, `The list ${label(name)} has no number ${n}. It goes from ${arr.lo} to ${arr.hi}.`); return n - arr.lo; };
            ty = ty.of;
            get = lift([a, i], ty, (arr, n, env) => arr.a[at(arr, n, env)]);
            ref = lift([a, i], ty, (arr, n, env) => { const k = at(arr, n, env); return { get: () => arr.a[k], set: v => { arr.a[k] = v; } }; });
          } else if (ty.k === 'string') {
            const a = get, r = ref, at = (str, n, env) => { if (n < 1 || n > str.length) throw oops(env, `There is no letter number ${n}: the text has only ${str.length}.`); return n - 1; };
            ty = T.char;
            get = lift([a, i], ty, (str, n, env) => str[at(str, n, env)]);
            ref = lift([r, i], ty, (rr, n, env) => { const k = at(rr.get(), n, env); return { get: () => rr.get()[k], set: v => { const q = rr.get(); rr.set(q.slice(0, k) + v + q.slice(k + 1)); } }; });
          } else throw err(br, `${label(name)} is not a list, so it has no numbers in brackets.`);
        } while (is(',') && p++ >= 0);
        need(']', 'Close the square bracket with ]');
      }
      const set = simpleVar && !s.ref ? (d === 0 ? (env, v) => { env.v[slot] = v; } : (env, v) => { envUp(env, d).v[slot] = v; }) : null;
      return { t: ty, get, ref, set };
    }

    function callArgs() {
      const args = [];
      if (!is('(')) return args;
      p++;
      if (is(')')) { p++; return args; }
      for (;;) {
        const tok = cur(), start = p, e = expr();
        // "var" parameters need the box itself, not its value
        let ref = null;
        if (tok.k === 'id') { const end = p; p = start; const t = next(), s = find(t.v); if (s && s.kind === 'var') { const pl = place(t, s); if (p === end) ref = pl; } p = end; }
        args.push({ e, tok, ref });
        if (argEnd()) return args;
      }
    }
    function callUser(t, s) {
      const args = callArgs(), f = s.fn;
      if (args.length !== f.params.length) throw err(t, `${t.raw} needs ${count(f.params.length, 'value', 'values')} in brackets, but here we have ${args.length}.`);
      const kids = args.map((a, i) => {
        const q = f.params[i];
        if (q.ref) { if (!a.ref) throw err(a.tok, 'We need a box here, not a ready value.'); if (!sameType(q.t, a.ref.t)) throw err(a.tok, `We need a box with ${NAMES[q.t.k]} here.`); return a.ref.ref; }
        assignable(q.t, a.e, a.tok); return a.e;
      });
      const { d } = s;
      return gen(function* (env) {
        const rt = env.rt, vals = [], line = rt.line;
        for (const k of kids) vals.push(k.gen ? yield* k(env) : k(env));
        if (++rt.depth > 1200) throw oops(env, `${t.raw} calls itself again and again.`);
        const e = newEnv(f.scope, envUp(env, d), rt);
        f.params.forEach((q, i) => { e.v[q.slot] = q.ref ? vals[i] : clone(vals[i]); });
        try { if (f.body.gen) yield* f.body(e); else f.body(e); } catch (x) { if (x !== EXIT) throw x; }
        rt.depth--; rt.line = line;
        return f.result ? e.v[f.resultSlot] : undefined;
      }, f.result || T.none);
    }

    // --- ready-made functions ---
    function builtinFunc(t) {
      const n = t.v, a = callArgs(), A = a.map(x => x.e);
      const want = (lo, hi = lo) => { if (a.length < lo || a.length > hi) throw err(t, `${t.raw} needs ${count(lo, 'value', 'values')} in brackets.`); };
      const chk = (i, ok, msg) => { if (!ok(A[i].t)) throw err(a[i].tok, msg); };
      const num = i => chk(i, isNum, `${t.raw} works with numbers.`), int = i => chk(i, x => x.k === 'integer', `${t.raw} works with whole numbers.`), txt = i => chk(i, isText, `${t.raw} works with text.`);
      switch (n) {
        case 'random': want(0, 1); if (!a.length) return lift([], T.real, env => env.rt.random()); int(0); return lift(A, T.integer, (m, env) => { if (m < 1) return 0; return env.rt.random(m); });
        case 'abs': want(1); num(0); return lift(A, A[0].t, Math.abs);
        case 'sqr': want(1); num(0); return A[0].t.k === 'integer' ? lift(A, T.integer, (x, env) => bigCheck(x * x, env)) : lift(A, T.real, x => x * x);
        case 'sqrt': want(1); num(0); return lift(A, T.real, (x, env) => { if (x < 0) throw oops(env, 'sqrt does not work with numbers below zero.'); return Math.sqrt(x); });
        case 'round': want(1); num(0); return lift(A, T.integer, x => { const f = Math.floor(x), r = x - f; return r > 0.5 || (r === 0.5 && f % 2 !== 0) ? f + 1 : f; });
        case 'trunc': want(1); num(0); return lift(A, T.integer, x => Math.trunc(x) || 0);
        case 'int': want(1); num(0); return lift(A, T.real, x => Math.trunc(x) || 0);
        case 'frac': want(1); num(0); return lift(A, T.real, x => x - Math.trunc(x));
        case 'sin': want(1); num(0); return lift(A, T.real, x => Math.sin(x));
        case 'cos': want(1); num(0); return lift(A, T.real, x => Math.cos(x));
        case 'pi': want(0); return lift([], T.real, () => Math.PI);
        case 'odd': want(1); int(0); return lift(A, T.boolean, x => x % 2 !== 0);
        case 'length': want(1); if (A[0].t.k === 'array') return lift(A, T.integer, x => x.a.length); txt(0); return lift(A, T.integer, x => x.length);
        case 'low': case 'high': want(1); if (A[0].t.k !== 'array') throw err(t, `${t.raw} works with a list.`); return lift(A, T.integer, x => n === 'low' ? x.lo : x.hi);
        case 'copy': want(3); txt(0); int(1); int(2); return lift(A, T.string, (s, i, k) => { const st = Math.max(1, i); return k <= 0 ? '' : s.slice(st - 1, st - 1 + k); });
        case 'pos': want(2); txt(0); txt(1); return lift(A, T.integer, (x, s) => x === '' ? 0 : s.indexOf(x) + 1);
        case 'upcase': case 'uppercase': want(1); txt(0); return lift(A, A[0].t, s => s.toUpperCase());
        case 'lowercase': want(1); txt(0); return lift(A, A[0].t, s => s.toLowerCase());
        case 'concat': a.forEach((_, i) => txt(i)); return lift(A, T.string, (...v) => v.slice(0, -1).join(''));
        case 'chr': want(1); int(0); return lift(A, T.char, x => String.fromCharCode(x));
        case 'ord': want(1); if (A[0].t.k === 'char') return lift(A, T.integer, c => c.charCodeAt(0)); if (A[0].t.k === 'boolean') return lift(A, T.integer, b => +b); int(0); return lift(A, T.integer, x => x);
        case 'succ': case 'pred': { want(1); const k = n === 'succ' ? 1 : -1; if (A[0].t.k === 'char') return lift(A, T.char, c => String.fromCharCode(c.charCodeAt(0) + k)); int(0); return lift(A, T.integer, x => x + k); }
        case 'inttostr': want(1); int(0); return lift(A, T.string, String);
        case 'strtoint': want(1); txt(0); return lift(A, T.integer, (s, env) => { if (!/^\s*[+-]?\d+\s*$/.test(s)) throw oops(env, `The text "${s}" is not a number.`); return +s; });
      }
      throw err(t, `The computer does not know ${t.raw} yet.`);
    }

    // --- the robot moves ---
    function robotMove(t) {
      const x = toks[p], name = SPELL[t.v];
      if (!ROBOT[t.v]) {
        if (is('(')) throw err(x, `${name} needs no number. Just write: ${name};`);
        return gen(function* (env) { yield { act: t.v, line: env.rt.line }; });
      }
      if (!is('(')) {
        if (x.k === 'err' && x.line === t.line) throw x.err;
        throw err(t, `Tell the robot how far: ${name}(${x.k === 'int' && x.line === t.line ? x.raw : 3});`);
      }
      const args = callArgs();
      if (args.length !== 1) throw err(t, `${name} needs one number: ${name}(3);`);
      const n = args[0].e;
      if (n.t.k !== 'integer') throw err(args[0].tok, isText(n.t) ? `${name} needs a number, not words.` + (n.lit !== undefined && /^\d+$/.test(n.lit) ? ' Take the quotes away.' : '') : `${name} needs a whole number.`);
      return gen(function* (env) { const v = n.gen ? yield* n(env) : n(env); yield { act: t.v, n: v, line: env.rt.line }; });
    }

    // --- ready-made commands ---
    const talk = text => gen(function* (env) { const s = text.gen ? yield* text(env) : text(env); yield { out: s, line: env.rt.line }; });
    function builtinProc(t) {
      const n = t.v;
      if (n === 'write' || n === 'writeln') {
        const nl = n === 'writeln' ? '\n' : '';
        const x = toks[p];
        if (!is('(')) {
          if (n === 'write' && x.v === 'ln' && x.k === 'id') throw err(x, 'writeln is one word, without a space.');
          if (x.k === 'str' || (['id', 'int', 'real'].includes(x.k) && x.line === t.line)) throw err(x, `${n} needs a bracket: ${n}(${x.k === 'str' ? "'...'" : x.raw});`);
          if (x.k === 'err' && x.line === t.line) throw x.err;
          return talk(lift([], T.string, () => nl));
        }
        p++;
        if (is(')')) { p++; return talk(lift([], T.string, () => nl)); }
        const parts = [];
        for (;;) {
          const tok = cur(), e = expr();
          if (e.t.k === 'array') throw err(tok, 'You cannot show the whole list. Show it one by one.');
          if (e.t.k === 'none') throw err(tok, 'This command gives no answer, so there is nothing to show.');
          let w = null, dd = null;
          if (is(':')) { const c = next(); w = expr(); if (w.t.k !== 'integer') throw err(c, 'After the colon we need a whole number.'); if (is(':')) { next(); dd = expr(); } }
          const ty = e.t;
          parts.push(w === null ? lift([e], T.string, v => show(v, ty)) : lift([e, w, dd || lift([], T.integer, () => null)], T.string, (v, ww, k) => (k !== null && isNum(ty) ? v.toFixed(k) : show(v, ty)).padStart(ww)));
          if (argEnd()) break;
        }
        return talk(lift(parts, T.string, (...v) => v.slice(0, -1).join('') + nl));
      }
      if (n === 'read' || n === 'readln') {
        const args = callArgs();
        for (const a of args) {
          if (!a.ref) throw err(a.tok, a.e.lit !== undefined ? `${n} only listens. Ask the question with writeln one line above.` : `In the brackets after ${n} write the name of the box for the answer.`);
          if (a.ref.t.k === 'array' || a.ref.t.k === 'boolean') throw err(a.tok, 'The robot can only listen to numbers and words.');
        }
        return gen(function* (env) {
          const rt = env.rt;
          for (const a of args) {
            const r = a.ref.ref.gen ? yield* a.ref.ref(env) : a.ref.ref(env), k = a.ref.t.k;
            if (k === 'string') { if (rt.buf === null) rt.buf = yield { need: k, line: rt.line }; r.set(rt.buf); rt.buf = ''; continue; }
            if (k === 'char') { while (!rt.buf) rt.buf = yield { need: k, line: rt.line }; r.set(rt.buf[0]); rt.buf = rt.buf.slice(1); continue; }
            for (;;) {
              while (rt.buf === null || !rt.buf.trim()) rt.buf = yield { need: k, line: rt.line };
              const m = rt.buf.match(/^\s*(\S+)/), w = m[1].replace(',', '.');
              if (k === 'integer' ? /^[+-]?\d+$/.test(w) && Math.abs(+w) <= MAXINT : /^[+-]?\d+(\.\d+)?$/.test(w)) { r.set(+w); rt.buf = rt.buf.slice(m[0].length); break; }
              rt.buf = yield { need: k, bad: m[1], line: rt.line };
            }
          }
          if (n === 'readln') { if (!args.length && rt.buf === null) yield { need: 'enter', line: rt.line }; rt.buf = null; }
        });
      }
      const args = callArgs();
      const want = (lo, hi = lo) => { if (args.length < lo || args.length > hi) throw err(t, `${t.raw} needs ${count(lo, 'value', 'values')} in brackets.`); };
      const box = (i, ok, msg) => { if (!args[i].ref || !ok(args[i].ref.t)) throw err(args[i].tok, msg); return args[i].ref.ref; };
      switch (n) {
        case 'randomize': want(0); return Object.assign(() => {}, { t: T.none });
        case 'inc': case 'dec': {
          want(1, 2); const r = box(0, x => x.k === 'integer', `${t.raw} works with an integer box.`), k = n === 'inc' ? 1 : -1;
          if (args[1]) assignable(T.integer, args[1].e, args[1].tok);
          return lift([r, args[1] ? args[1].e : lift([], T.integer, () => 1)], T.none, (rr, by, env) => rr.set(bigCheck(rr.get() + k * by, env)));
        }
        case 'insert': want(3); return lift([args[0].e, box(1, x => x.k === 'string', 'We need a box with words here.'), args[2].e], T.none, (x, r, i) => { const s = r.get(), k = Math.min(Math.max(i, 1), s.length + 1) - 1; r.set(s.slice(0, k) + x + s.slice(k)); });
        case 'delete': want(3); return lift([box(0, x => x.k === 'string', 'We need a box with words here.'), args[1].e, args[2].e], T.none, (r, i, k) => { const s = r.get(); if (i >= 1 && k > 0) r.set(s.slice(0, i - 1) + s.slice(i - 1 + k)); });
        case 'str': { want(2); const ty = args[0].e.t; return lift([args[0].e, box(1, x => x.k === 'string', 'We need a box with words here.')], T.none, (x, r) => r.set(show(x, ty))); }
        case 'val': want(3); return lift([args[0].e, box(1, isNum, 'We need a box for a number here.'), box(2, x => x.k === 'integer', 'We need an integer box here.')], T.none, (s, r, c) => { const ok = /^\s*[+-]?\d+(\.\d+)?$/.test(s) && (args[1].ref.t.k === 'real' || /^\s*[+-]?\d+$/.test(s)); r.set(ok ? +s : 0); c.set(ok ? 0 : 1); });
        case 'halt': return Object.assign(() => { throw HALT; }, { t: T.none });
        case 'exit': return Object.assign(() => { throw EXIT; }, { t: T.none });
        case 'break': case 'continue': if (!loopDepth) throw err(t, `${t.raw} works only inside a loop.`); return Object.assign(() => { throw n === 'break' ? BREAK : CONTINUE; }, { t: T.none });
      }
      throw err(t, `The robot does not know ${t.raw} yet.`);
    }

    // --- commands ---
    function stmtList(end) {
      const list = [];
      for (;;) {
        while (is(';')) p++;
        if (is(end)) return list;
        if (toks[p].k === 'eof') throw noEnd();
        if (is('else')) throw new PasError(prev().line, 'No semicolon before else. Take it away.', prev().col);
        list.push(statement());
        if (is(';')) { p++; continue; }
        if (is(end)) return list;
        throw needSemi();
      }
    }
    function inner(word) { // the command after then, else, do
      const line = prev().line;
      if (is(';')) addNote(line, `There is a semicolon right after ${word}, so the next command does not belong to it. The semicolon is probably extra.`);
      if (is(';') || is('end') || is('until') || (word === 'then' && is('else'))) return NOP;
      return statement();
    }
    function condition(word) {
      const t = cur(), e = expr();
      if (e.t.k !== 'boolean') throw err(t, `After ${word} we need a yes-or-no question, for example: a > 5`);
      return e;
    }
    function loop(body, step) { // step is a generator that decides whether to go on
      return gen(function* (env) {
        const rt = env.rt;
        yield* step(env, function* () {
          if (++rt.steps % 4000 === 0) yield { tick: true };
          try { if (body.gen) yield* body(env); else body(env); } catch (x) { if (x === BREAK) return false; if (x !== CONTINUE) throw x; }
          return true;
        });
      });
    }
    function loopBody(read) { loopDepth++; try { return read(); } finally { loopDepth--; } }

    function statement() {
      const t = cur();
      if (t.k === 'id') return atLine(t.line, idStatement());
      if (t.k === 'kw') switch (t.v) {
        case 'begin': { p++; const l = stmtList('end'); p++; return seq(l.length ? l : [NOP]); }
        case 'if': {
          p++;
          const c = condition('if'); need('then', 'After the question we need the word then.');
          const a = inner('then'); let b = NOP;
          if (is('else')) { p++; b = inner('else'); }
          if (!c.gen && !a.gen && !b.gen) return atLine(t.line, Object.assign(env => { if (c(env)) a(env); else b(env); }, { t: T.none }));
          return atLine(t.line, gen(function* (env) { const s = (c.gen ? yield* c(env) : c(env)) ? a : b; if (s.gen) yield* s(env); else s(env); }));
        }
        case 'while': {
          p++;
          const c = condition('while'); need('do', 'After the question we need the word do.');
          const b = loopBody(() => inner('do'));
          return atLine(t.line, loop(b, function* (env, once) { while (c.gen ? yield* c(env) : c(env)) if (!(yield* once())) break; }));
        }
        case 'repeat': {
          p++;
          const b = seq([NOP, ...loopBody(() => stmtList('until'))]); p++;
          const c = condition('until');
          return atLine(t.line, loop(b, function* (env, once) { for (;;) { if (!(yield* once())) break; if (c.gen ? yield* c(env) : c(env)) break; } }));
        }
        case 'for': {
          p++;
          const v = next(), s = v.k === 'id' && find(v.v);
          if (v.k !== 'id') throw err(v, 'After for we need a box name, like this: for i := 1 to 10 do');
          if (!s || s.kind !== 'var') throw err(v, `There is no box ${v.raw}. Make it in the var part: ${v.raw}: integer;`);
          if (s.t.k !== 'integer' && s.t.k !== 'char') throw err(v, 'To count, we need an integer box.');
          const pl = place(v, s);
          if (is('=')) throw err(cur(), 'We need := here (colon and equals).');
          need(':=', 'We need := here (colon and equals).');
          const at = cur(), from = expr(); assignable(s.t, from, at);
          if (!is('to') && !is('downto')) need('to', 'We need the word to here, like this: for i := 1 to 10 do');
          else p++;
          const down = prev().v === 'downto', bt = cur(), to = expr(); assignable(s.t, to, bt);
          need('do', 'After the numbers we need the word do.');
          const b = loopBody(() => inner('do')), ch = s.t.k === 'char', N = x => ch ? x.charCodeAt(0) : x, C = x => ch ? String.fromCharCode(x) : x;
          return atLine(t.line, loop(b, function* (env, once) {
            const r = pl.ref(env), a = N(from.gen ? yield* from(env) : from(env)), z = N(to.gen ? yield* to(env) : to(env));
            for (let i = a; down ? i >= z : i <= z; down ? i-- : i++) { r.set(C(i)); if (!(yield* once())) break; }
          }));
        }
        case 'case': {
          p++;
          const at = cur(), sel = expr();
          if (sel.t.k !== 'integer' && sel.t.k !== 'char') throw err(at, 'After case we need a whole number or one letter.');
          need('of', 'After case we need the word of.');
          const arms = []; let other = NOP;
          const constant = () => { const k = cur(), e = simple(); if (e.gen || e.t.k !== sel.t.k) throw err(k, 'We need a ready value here, like 1 or 2.'); return e({ rt: { line: k.line } }); };
          while (!is('end')) {
            if (cur().k === 'eof') throw noEnd();
            if (is('else')) { p++; other = seq([NOP, ...stmtList('end')]); break; }
            const tests = [];
            do { const lo = constant(); let hi = lo; if (is('..')) { p++; hi = constant(); } tests.push([lo, hi]); } while (is(',') && p++ >= 0);
            need(':', 'After the value we need a colon.');
            const b = is(';') ? NOP : statement(); arms.push({ tests, b });
            if (is(';')) p++; else if (!is('end') && !is('else')) throw needSemi();
          }
          p++;
          return atLine(t.line, gen(function* (env) {
            const v = sel.gen ? yield* sel(env) : sel(env), arm = arms.find(x => x.tests.some(([lo, hi]) => v >= lo && v <= hi)), b = arm ? arm.b : other;
            if (b.gen) yield* b(env); else b(env);
          }));
        }
        case 'var': throw err(t, 'Boxes are made above: the var part goes before begin.');
        case 'procedure': case 'function': throw err(t, 'Your own commands go above, before the main begin.');
        case 'then': case 'do': case 'of': case 'until': case 'to': case 'else': throw err(t, `The word ${t.raw} does not belong here. Check the line above.`);
        default: throw err(t, `The word ${t.raw} does not belong here.`);
      }
      if (t.k === 'str') throw err(t, "To make the robot talk, write: writeln('...');");
      if (t.k === 'int' || t.k === 'real') throw err(t, 'A command cannot start with a number.');
      if (t.k === 'eof') throw noEnd();
      throw err(t, `The sign ${t.raw} does not belong here.`);
    }

    function idStatement() {
      const t = next(), s = find(t.v), x = toks[p];
      // «my name := ...»
      if (x.k === 'id' && x.line === t.line && peek(1).k === 'sym' && [':=', '=', ':'].includes(peek(1).v) && !PROCS.includes(t.v)) throw err(t, `A box name is one word, without a space: ${t.raw}_${x.raw}`);
      if (!s && t.v === 'turn' && x.k === 'id' && x.line === t.line && ALIAS[x.v]) throw err(t, `${ALIAS[x.v]} is one word, without a space.`);
      if (s && s.kind === 'const') throw err(t, `You cannot change ${t.raw}: it is a constant.`);
      const result = s && s.kind === 'func' && scope.fn === s.fn && (is(':=') || is('=')) ? { kind: 'var', t: s.fn.result, slot: s.fn.resultSlot, d: 0 } : null;
      if ((s && s.kind === 'var') || result) {
        const pl = place(t, result || s);
        if (is('=')) throw err(cur(), 'To put something into a box, use := (colon and equals).');
        if (is(':') && peek(1).v === '=') throw err(cur(), 'Write := together, without a space.');
        if (!is(':=')) {
          if (toks[p].k === 'err' && toks[p].line === t.line) throw toks[p].err;
          throw err(t, `What should the robot do with the box ${t.raw}? To say it, write: writeln(${t.raw});`);
        }
        p++;
        const at = cur(), e = expr();
        if (e.t.k === 'none') throw err(at, 'This command gives no answer, so there is nothing to put into the box.');
        assignable(pl.t, e, at, t.v);
        const cv = conv(pl.t);
        return pl.set ? lift([e], T.none, (v, env) => pl.set(env, cv(v))) : lift([pl.ref, e], T.none, (r, v) => r.set(cv(v)));
      }
      if (s && s.kind === 'proc') return callUser(t, s);
      if (s && s.kind === 'func') { callUser(t, s); throw err(t, `${t.raw} gives an answer, but there is no box for it. Write, for example: x := ${t.raw}(...);`); }
      if (t.v in ROBOT) return robotMove(t);
      if (PROCS.includes(t.v)) return builtinProc(t);
      if (FUNCS.includes(t.v)) throw err(t, `${t.raw} gives an answer, but there is no box for it. Write, for example: x := ${t.raw}${t.v === 'random' ? '(6)' : '(...)'};`);
      if (is(':=') || is('=') || is('[')) {
        const b = near(t.v, allNames('var'));
        throw err(t, `There is no box ${t.raw} yet.` + (b ? ` Did you mean ${label(b)}?` : ' Make it in the var part, before begin.'));
      }
      const b = ALIAS[t.v] || near(t.v, [...PROCS, ...Object.keys(ROBOT), 'begin', 'end', 'if', 'for', 'while', 'repeat', ...allNames()]);
      throw err(t, `The robot does not know the command ${t.raw}.` + (b ? ` Did you mean ${SPELL[b] || label(b)}?` : ''));
    }

    // --- var, const, type, procedure ---
    function typeRef() {
      const t = next();
      if (t.k === 'kw' && t.v === 'array') {
        need('[', 'After array we need the numbers, like this: array[1..10] of integer');
        const dims = [];
        do {
          const at = cur(), bound = () => { const e = simple(); if (e.gen || e.t.k !== 'integer') throw err(at, 'We need whole numbers here, like 1..10'); return e({ rt: { line: at.line } }); };
          const lo = bound(); need('..', 'Put two dots between the numbers, like 1..10'); const hi = bound();
          if (hi < lo) throw err(at, 'The second number must be bigger.');
          if (hi - lo > 200000) throw err(at, 'This list is too long.');
          dims.push([lo, hi]);
        } while (is(',') && p++ >= 0);
        need(']', 'Close the square bracket with ]'); need('of', 'After the brackets we need the word of.');
        let ty = typeRef();
        for (const [lo, hi] of dims.reverse()) ty = { k: 'array', lo, hi, of: ty };
        return ty;
      }
      if (t.k === 'kw' && ['record', 'set', 'file'].includes(t.v)) throw err(t, `${t.raw} comes later on the road.`);
      const s = t.k === 'id' && find(t.v);
      if (s && s.kind === 'type') return s.t;
      if (t.k === 'id' && TYPES[t.v]) {
        if (t.v === 'string' && is('[')) { p++; next(); need(']', 'Close the square bracket with ]'); }
        return T[TYPES[t.v]];
      }
      const b = t.k === 'id' && (TYPE_SLIPS[t.v] || near(t.v, ['integer', 'string', 'real', 'char', 'boolean']));
      throw err(t, b ? `There is no such box: ${t.raw}. Did you mean ${b}?` : 'Say what lives in the box: string (words) or integer (numbers).');
    }
    function varSection(stop) {
      let any = false;
      while (toks[p].k === 'id' || toks[p].k === 'err' || (toks[p].k === 'kw' && [':', ','].includes(peek(1).v))) {
        const names = [next()];
        if (names[0].k === 'kw') declare(names[0]);
        if (!is(':') && !is(',') && near(names[0].v, ['begin'])) throw err(names[0], 'Did you mean begin?');
        if (is(':=') || is('(')) throw any || is('(')
          ? err(names[0], 'Before the commands we need the word begin.')
          : err(names[0], `First say what lives in the box: ${names[0].raw}: string; or ${names[0].raw}: integer; Fill the box after begin.`);
        if (is('=')) throw err(cur(), 'After the box name we need a colon, like this: name: string;');
        while (is(',')) { p++; const t = cur(); if (t.k !== 'id' && t.k !== 'kw') throw err(t, 'After the comma we need a box name.'); names.push(next()); }
        if (toks[p].k === 'id' && toks[p].line === names[0].line && !TYPES[toks[p].v]) throw err(names[0], `A box name is one word, without a space: ${names[0].raw}_${toks[p].raw}`);
        need(':', `After the box name we need a colon and its kind, like this: ${names[0].raw}: integer;`);
        const ty = typeRef();
        if (is('=') || is(':=')) throw err(cur(), 'Here we only make the box. Fill it after begin.');
        for (const n of names) addVar(n, ty);
        any = true;
        if (stop && is(stop)) return;
        if (!is(';')) throw needSemi();
        p++;
      }
      if (!any) throw err(toks[p], 'After var we need to make a box, for example: name: string;');
    }
    function routine() {
      const kind = next().v, name = cur(), isFn = kind === 'function';
      if (name.k !== 'id') throw err(name, `After ${kind} we need a name for the command.`);
      p++;
      const f = { params: [], result: null };
      declare(name, { kind: isFn ? 'func' : 'proc', fn: f });
      f.scope = open(f);
      if (is('(')) {
        p++;
        while (!is(')')) {
          const ref = is('var'); if (ref || is('const')) p++;
          const names = [next()];
          while (is(',')) { p++; names.push(next()); }
          need(':', 'After the name we need a colon and its kind, like this: (n: integer)');
          const ty = typeRef();
          for (const n of names) { const v = addVar(n, ty, ref); f.params.push({ t: ty, ref, slot: v.slot }); }
          if (is(';')) p++; else if (!is(')')) throw err(cur(), 'We need a semicolon or a closing bracket here.');
        }
        p++;
      }
      if (isFn) {
        need(':', 'After the function we need a colon and the kind of answer, like this: integer');
        f.result = typeRef(); f.resultSlot = scope.slots.push({ t: f.result }) - 1;
        if (!scope.names.has('result')) scope.names.set('result', { kind: 'var', t: f.result, slot: f.resultSlot });
      }
      if (!is(';')) throw needSemi(); p++;
      const depth = loopDepth; loopDepth = 0;
      f.body = block(); loopDepth = depth;
      close();
      if (!is(';')) throw new PasError(prev().line, 'After end of your own command we need a semicolon: end;');
      p++;
    }
    function block() {
      for (;;) {
        if (is('var')) { p++; varSection(); }
        else if (is('const')) {
          p++;
          while (toks[p].k === 'id') {
            const n = next(); need('=', 'After the name we need the sign =');
            const at = cur(), e = simple(); if (e.gen) throw err(at, 'We need a ready value here.');
            declare(n, { kind: 'const', t: e.t, v: e({ rt: { line: at.line } }) });
            if (!is(';')) throw needSemi(); p++;
          }
        } else if (is('type')) {
          p++;
          while (toks[p].k === 'id') { const n = next(); need('=', 'After the name we need the sign ='); declare(n, { kind: 'type', t: typeRef() }); if (!is(';')) throw needSemi(); p++; }
        } else if (is('procedure') || is('function')) routine();
        else break;
      }
      const t = toks[p];
      if (!is('begin')) {
        if (t.k === 'err') throw t.err;
        if (t.k === 'eof') throw err(prev(), 'There are no commands yet. Write begin, then the commands, then end.');
        if (t.k === 'id' && near(t.v, ['begin'])) throw err(t, 'Did you mean begin?');
        if (t.k === 'id' && near(t.v, ['var', 'const', 'program', 'procedure', 'function']) && !PROCS.includes(t.v)) throw err(t, `Did you mean ${near(t.v, ['var', 'const', 'program', 'procedure', 'function'])}?`);
        throw err(t, 'Before the commands we need the word begin.');
      }
      p++;
      const l = stmtList('end'); p++;
      return seq(l.length ? l : [NOP]);
    }

    // --- the whole program ---
    if (toks[0].k === 'eof') throw new PasError(1, 'Nothing here yet. A program starts with begin.');
    if (is('program')) { p++; next(); if (is('(')) { while (!is(')')) next(); p++; } if (!is(';')) throw needSemi(); p++; }
    if (is('uses')) { p++; while (!is(';')) { if (cur().k === 'eof') throw needSemi(); next(); } p++; }
    const main = open(null);
    const body = block();
    if (!is('.')) {
      const a = prev(), b = toks[p];
      if (is(';') && peek(1).k === 'eof') throw err(b, 'The last end has a dot: end.');
      if (b.k === 'eof') throw err(a, 'Put a dot after the last end.');
      throw err(a, 'The program is closed here, but there are more commands below. Maybe there is one end too many.');
    }
    p++;
    if (toks[p].k !== 'eof') addNote(toks[p].line, 'The computer does not read anything after the last end.');

    return {
      note,
      *start(io = {}) {
        const rt = { line: 1, buf: null, steps: 0, depth: 0, random: io.random || (n => n === undefined ? Math.random() : Math.floor(Math.random() * n)) };
        const env = newEnv(main, null, rt);
        try { if (body.gen) yield* body(env); else body(env); } catch (x) {
          if (x === HALT || x === EXIT) return;
          if (x instanceof RangeError) throw new PasError(rt.line, 'This command calls itself too many times.');
          throw x;
        }
      },
    };
  }

  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // A quiet run for tests: text only, robot moves are listed. inputs: array of answers or (number, kind) => answer
  function test(src, { inputs = [], random, maxTicks = 250, maxOut = 20000 } = {}) {
    const res = { out: '', reads: 0, acts: [], error: null, starved: false };
    let ticks = 0, v;
    try {
      const it = compile(src).start({ random });
      for (let r = it.next(); !r.done; r = it.next(v)) {
        const e = r.value; v = undefined;
        if (e.out !== undefined) { res.out += e.out; if (res.out.length > maxOut) throw new PasError(0, 'The robot talks and talks and never stops.'); }
        else if (e.act) { res.acts.push(e); if (res.acts.length > 5000) throw new PasError(0, 'The robot drives and drives and never stops.'); }
        else if (e.tick) { if (++ticks > maxTicks) throw new PasError(0, 'The program never ends.'); }
        else {
          if (e.bad !== undefined) { res.starved = true; break; }
          const a = typeof inputs === 'function' ? inputs(res.reads, e.need) : inputs[res.reads];
          if (a === undefined) { res.starved = true; break; }
          res.reads++; v = String(a);
        }
      }
    } catch (x) { if (!(x instanceof PasError)) throw x; res.error = x; }
    return res;
  }

  // The words and numbers of a program without the quoted text: to check which commands were used
  const words = src => lex(src).filter(t => ['id', 'kw', 'sym', 'int', 'real'].includes(t.k));

  return { compile, test, words, count, PasError, KW, PROCS, FUNCS, TYPES, ROBOT };
})();
if (typeof module !== 'undefined') module.exports = Pascal;
