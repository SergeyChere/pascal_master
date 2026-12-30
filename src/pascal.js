// ===== Pascal in the browser: reads a program and runs it step by step =====
// Pascal.compile(src, { units }) -> { note, unit, start(io) }, or throws PasError { line, message }.
// start({ random, files }) is a generator. It yields { out } (text), { act, ... } (robot commands), { need } (waits for an answer or a key),
// { sense } (the robot looks around and waits for what it sees), { book, name, text } (text files), { unit } (a toolbox is ready), { tick }.
// files: { 'trip.txt': 'text' }, it is changed when the program closes a file.
// A "box" is a variable: that is the word the lessons use.
const Pascal = (() => {
  class PasError extends Error {
    constructor(line, msg, col = 0) { super(msg); this.line = line; this.col = col; }
  }

  const KW = new Set(('program uses const type var begin end if then else case of for to downto do while repeat until ' +
    'procedure function array record set file div mod and or not xor in with nil class constructor destructor unit interface implementation').split(' '));
  const PROCS = 'write writeln read readln randomize inc dec insert delete str val halt exit break continue assign rewrite reset append close assignfile closefile delay'.split(' ');
  const FUNCS = ('abs sqr sqrt round trunc int frac odd random length copy pos upcase uppercase lowercase concat ' +
    'chr ord succ pred inttostr strtoint sin cos pi low high eof').split(' ');
  const TYPES = {
    integer: 'integer', longint: 'integer', int64: 'integer', byte: 'integer', word: 'integer', shortint: 'integer',
    smallint: 'integer', cardinal: 'integer', real: 'real', double: 'real', single: 'real', extended: 'real',
    string: 'string', ansistring: 'string', char: 'char', boolean: 'boolean', text: 'text', textfile: 'text',
  };
  const TYPE_SLIPS = { int: 'integer', number: 'integer', num: 'integer', str: 'string', word: 'string', float: 'real', bool: 'boolean' };
  const NAMES = { integer: 'a number', real: 'a number with a dot', string: 'words', char: 'words', boolean: 'a yes-or-no answer', array: 'a list', record: 'a box with drawers', text: 'a file', class: 'an object', nil: 'nothing' };
  // robot commands: name -> what stands in the brackets: n is a number, s is a word
  const ROBOT = { go: 'n', turnleft: '', turnright: '', grab: '', press: '', wait: 'n', pixel: 'nn', color: 's', clrscr: '', fly: '' };
  // what the robot can see and hear: name -> the kind of answer
  const SENSES = { light: 'string', arrow: 'string', signal: 'string', look: 'string', cango: 'boolean', readkey: 'char', keypressed: 'boolean' };
  const COLORS = { red: '#ee4650', orange: '#ff8a2a', yellow: '#ffd23a', green: '#42c26b', blue: '#2f9df4', purple: '#9b6bf0', pink: '#ff8fb8', white: '#ffffff', brown: '#a8673a', grey: '#9aa3c7', gray: '#9aa3c7', black: '' };
  const SCREEN = [12, 8]; // dots in a row, rows
  const SPELL = { turnleft: 'turnLeft', turnright: 'turnRight', cango: 'canGo', readkey: 'readKey', keypressed: 'keyPressed', clrscr: 'clrScr' };
  // words children try first -> what they need
  const ALIAS = { left: 'turnLeft', right: 'turnRight', turn: 'turnLeft or turnRight', forward: 'go', move: 'go', drive: 'go', walk: 'go', run: 'go', step: 'go', say: 'writeln', print: 'writeln', println: 'writeln', talk: 'writeln', ask: 'readln', input: 'readln', listen: 'readln', take: 'grab', pick: 'grab', get: 'grab', push: 'press', click: 'press', dot: 'pixel', point: 'pixel', colour: 'color', sleep: 'wait', pause: 'wait', jump: 'fly', cls: 'clrscr', clear: 'clrscr', clearscreen: 'clrscr' };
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
    const known = new Set([...KW, ...PROCS, ...Object.keys(ROBOT), ...Object.keys(SENSES), ...FUNCS, ...Object.keys(TYPES), ...(src.toLowerCase().match(/[a-z_][a-z_0-9]*/g) || [])]);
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
    out.src = s;
    return out;
  }

  // ---------- kinds of values ----------
  const T = { integer: { k: 'integer' }, real: { k: 'real' }, string: { k: 'string' }, char: { k: 'char' }, boolean: { k: 'boolean' }, none: { k: 'none' }, text: { k: 'text' }, nil: { k: 'nil' } };
  const isNum = t => t.k === 'integer' || t.k === 'real';
  const isText = t => t.k === 'string' || t.k === 'char';
  const zero = t => t.k === 'array' ? { lo: t.lo, hi: t.hi, a: Array.from({ length: t.hi - t.lo + 1 }, () => zero(t.of)) }
    : t.k === 'record' ? { r: t.fields.map(f => zero(f.t)) } : t.k === 'text' ? { name: null, mode: null, text: '', lines: [], at: 0, col: 0 }
    : t.k === 'class' ? null : t.k === 'string' ? '' : t.k === 'char' ? ' ' : t.k === 'boolean' ? false : 0;
  const clone = v => v && v.a ? { lo: v.lo, hi: v.hi, a: v.a.map(clone) } : v && v.r ? { r: v.r.map(clone) } : v;
  const sameType = (a, b) => a === b || (a.k === b.k && a.k !== 'record' && a.k !== 'class' && (a.k !== 'array' || (a.lo === b.lo && a.hi === b.hi && sameType(a.of, b.of))));
  const isChild = (c, up) => { for (; c; c = c.up) if (c === up) return true; return false; };
  const member = (cls, name) => { for (let c = cls; c; c = c.up) if (c.methods.has(name)) return { kind: 'method', m: c.methods.get(name) }; const i = cls.fields.findIndex(f => f.name === name); return i < 0 ? null : { kind: 'var', field: i, t: cls.fields[i].t }; };
  const fits = (to, from) => sameType(to, from) || (to.k === 'class' && (from.k === 'nil' || (from.k === 'class' && isChild(from, to)))) || (to.k === 'real' && from.k === 'integer') || (to.k === 'string' && from.k === 'char');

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
  function compile(src, { units = {} } = {}) {
    let toks = lex(src);
    let p = 0, note = null, loopDepth = 0, inBox = false; // inBox: reading a toolbox (unit), its lines are not the lines of the program
    const plans = [], ahead = [], read = new Set(); // classes, commands promised before they are written, toolboxes already read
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
    const find = name => { let d = 0; for (let s = scope; s; s = s.up, d++) { if (s.names.has(name)) return { ...s.names.get(name), d }; const m = s.cls && member(s.cls, name); if (m) return { ...m, d, slot: s.self, inside: true }; } return null; };
    const onLine = (line, s) => inBox ? s : atLine(line, s);
    const allNames = kind => { const l = []; for (let s = scope; s; s = s.up) for (const [n, x] of s.names) if (!kind || x.kind === kind) l.push(n); return l; };
    const rawNames = new Map(toks.filter(t => t.k === 'id').map(t => [t.v, t.raw]).reverse());
    const label = n => rawNames.get(n) || SPELL[n] || n;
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
      if (b.k === 'sym' && b.v === '.' && a.k === 'kw' && a.v === 'end') return err(a, 'One end is missing. Every begin and every case needs its own end.');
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
      if (t.k === 'id' && !(t.v in ROBOT) && !PROCS.includes(t.v) && near(t.v, [word])) throw err(t, `Did you mean ${word}?`);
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
      if (fits(to, e.t) && to.k !== 'text') return;
      const where = `The box ${label(box || '')}`;
      if (to.k === 'text') throw err(tok, `${where} is for a file. To keep words, make it string.`);
      if (box && to.k === 'array') throw err(tok, `${label(box)} is a row of boxes. Say which one: ${label(box)}[${to.lo}]`);
      if (box && to.k === 'record') throw err(tok, `${where} has drawers. Open one of them with a dot: ${label(box)}.${to.fields[0].raw}`);
      if (box && to.k === 'class') throw err(tok, `${where} is for an object. Build it from the plan: ${label(box)} := ${to.name}.Create;`);
      if (to.k === 'integer' && e.t.k === 'boolean') throw err(tok, box ? `${where} is for numbers, but this is a yes-or-no answer.` : 'We need a number here, but this is a yes-or-no answer.');
      if (box && to.k === 'integer' && isText(e.t)) throw err(tok, `${where} is for numbers, but you put words into it.` + (e.lit !== undefined && /^\s*-?\d+\s*$/.test(e.lit) ? ' Take the quotes away: numbers have no quotes.' : ''));
      if (box && to.k === 'string' && isNum(e.t)) throw err(tok, `${where} is for words, but you put a number into it. Use quotes, or make the box integer.`);
      if (to.k === 'integer' && e.t.k === 'real') throw err(tok, `${box ? where + ' is for whole numbers' : 'We need a whole number here'}, but this gives a number with a dot. To share evenly, use div.`);
      throw err(tok, box ? `You cannot put ${what(e)} into the box ${label(box)}.` : `We need ${NAMES[to.k]} here, but this is ${what(e)}.`);
    }
    const conv = t => t.k === 'array' || t.k === 'record' ? clone : v => v;

    function expr() {
      let l = simple();
      while (isAny(['=', '<>', '<', '>', '<=', '>='])) {
        const op = next(), r = simple(), obj = t => t.k === 'class' || t.k === 'nil';
        if (!((isNum(l.t) && isNum(r.t)) || (obj(l.t) && obj(r.t)) || (isText(l.t) && isText(r.t)) || (l.t.k === 'boolean' && r.t.k === 'boolean'))) {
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
      if (is('nil')) { p++; return lift([], T.nil, () => null); }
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
      if (s && s.kind === 'var') { const e = place(t, s).get; if (e.command) throw err(t, `${e.command} is a command. Give it its own line.`); return e; }
      if (s && s.kind === 'method') { const e = callMethod(t, s.m, self(s)); if (!s.m.fn.result) throw err(t, `${t.raw} is a command. Give it its own line.`); return e; }
      if (s && s.kind === 'type') return build(t, s.t);
      if (s && s.kind === 'func') return callUser(t, s);
      if (s && s.kind === 'proc') throw err(t, `${t.raw} is a command. Give it its own line.`);
      if (t.v in SENSES) { if (is('(') && peek(1).v === ')') p += 2; const k = t.v; return gen(function* (env) { return yield k === 'readkey' ? { need: 'key', line: env.rt.line } : { sense: k, line: env.rt.line }; }, T[SENSES[k]]); }
      if (t.v in ROBOT) throw err(t, `${SPELL[t.v] || t.v} is a command. Give it its own line.`);
      if (t.v === 'true' || t.v === 'false') return lift([], T.boolean, () => t.v === 'true');
      if (t.v === 'maxint') return lift([], T.integer, () => MAXINT);
      if (FUNCS.includes(t.v)) return builtinFunc(t);
      if (PROCS.includes(t.v)) throw err(t, `${t.raw} is a command. Give it its own line.`);
      const box = near(t.v, [...allNames(), ...Object.keys(SENSES)]), fn = near(t.v, FUNCS);
      if (is('(')) throw err(t, `The computer does not know ${t.raw}.` + (fn ? ` Did you mean ${fn}?` : ''));
      throw err(t, `There is no box ${t.raw}.` + (box ? ` Did you mean ${label(box)}?` : ` If this is text, put it in quotes: '${t.raw}'`));
    }

    // a place in memory: x, a[i], s[i], pet.name; or a call: dog.bark
    function place(t, s) {
      const { d, slot, field } = s, mine = field !== undefined; // mine: a field of the object whose command we are in
      let ty = s.t, simpleVar = !mine, name = t.v;
      let get = mine ? lift([], ty, env => envUp(env, d).v[slot].v[field]) : s.ref ? lift([], ty, env => envUp(env, d).v[slot].get()) : d === 0 ? lift([], ty, env => env.v[slot]) : lift([], ty, env => envUp(env, d).v[slot]);
      let ref = lift([], ty, env => { const e = envUp(env, d); if (mine) { const o = e.v[slot].v; return { get: () => o[field], set: v => { o[field] = v; } }; } return s.ref ? e.v[slot] : { get: () => e.v[slot], set: v => { e.v[slot] = v; } }; });
      while (is('[') || (is('.') && peek(1).k === 'id' && peek(1).line === toks[p].line)) {
        if (is('.')) {
          simpleVar = false; const dot = next(), f = next(), a = get, who = label(name);
          if (ty.k === 'record') {
            const i = ty.fields.findIndex(x => x.name === f.v), b = i < 0 && near(f.v, ty.fields.map(x => x.name));
            if (i < 0) throw err(f, `The box ${who} has no drawer ${f.raw}.` + (b ? ` Did you mean ${label(b)}?` : ` It has: ${ty.fields.map(x => x.raw).join(', ')}.`));
            ty = ty.fields[i].t; get = lift([a], ty, v => v.r[i]); ref = lift([a], ty, v => ({ get: () => v.r[i], set: x => { v.r[i] = x; } })); name = f.v; continue;
          }
          if (ty.k !== 'class') throw err(dot, `${who} has no drawers, so there is nothing after the dot.`);
          const cls = ty, m = member(cls, f.v), ready = (o, env) => { if (!o) throw oops(env, `The object ${who} is not built yet. First write: ${who} := ${cls.name}.Create;`); return o; };
          if (f.v === 'free' && !m) return { t: T.none, get: Object.assign(lift([a], T.none, () => {}), { command: 'Free' }), call: true };
          if (f.v === 'create') throw err(f, `Build the object from the plan, like this: ${who} := ${cls.name}.Create;`);
          if (!m) { const b = near(f.v, [...cls.fields.map(x => x.name), ...[...cls.methods.keys()]]); throw err(f, `The plan ${cls.name} has no ${f.raw}.` + (b ? ` Did you mean ${label(b)}?` : '')); }
          if (m.kind === 'method') { const e = callMethod(f, m.m, lift([a], cls, ready)); if (!m.m.fn.result) e.command = f.raw; return { t: e.t, get: e, call: true }; }
          const i = m.field; ty = m.t; get = lift([a], ty, (o, env) => ready(o, env).v[i]); ref = lift([a], ty, (o, env) => { const v = ready(o, env).v; return { get: () => v[i], set: x => { v[i] = x; } }; }); name = f.v; continue;
        }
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
        if (tok.k === 'id') { const end = p; p = start; const t = next(), s = find(t.v); if (s && s.kind === 'var') { const pl = place(t, s); if (p === end && !pl.call) ref = pl; } p = end; }
        args.push({ e, tok, ref });
        if (argEnd()) return args;
      }
    }
    const callUser = (t, s) => call(t, () => s.fn, s.fn, s.d, null);
    const self = s => lift([], s.m.cls, env => envUp(env, s.d).v[s.slot]);
    const rootAt = () => { let d = 0; for (let s = scope; s.up; s = s.up) d++; return d; };
    // The object knows best how it does the command: a child plan may have its own way
    const callMethod = (t, m, obj) => call(t, o => member(o.cls, m.name).m.fn, m.fn, rootAt(), obj);
    function build(t, cls) { // TDog.Create
      if (cls.k !== 'class') throw err(t, `${t.raw} is a kind of box, not a box. Use the name of your box.`);
      if (!is('.')) throw err(t, `${t.raw} is only a plan. To build an object, write: ${cls.name}.Create`);
      p++; const f = next(), m = member(cls, f.v);
      if (f.v !== 'create') throw err(f, m ? `${cls.name} is only a plan. First build an object from it: ${cls.name}.Create. Then the object can do ${f.raw}.` : `To build an object, write: ${cls.name}.Create`);
      const fresh = lift([], cls, () => ({ cls, v: cls.fields.map(x => zero(x.t)) }));
      if (m) return Object.assign(callMethod(f, m.m, fresh), { t: cls });
      if (is('(')) { const a = callArgs(); if (a.length) throw err(f, `The plan ${cls.name} has no constructor, so Create needs no brackets.`); }
      return fresh;
    }
    function call(t, how, sample, d, obj) {
      const args = callArgs();
      if (args.length !== sample.params.length) throw err(t, sample.params.length ? `${t.raw} needs ${count(sample.params.length, 'value', 'values')} in brackets, but here we have ${args.length}.` : `${t.raw} needs nothing in brackets. Just write: ${t.raw};`);
      const kids = args.map((a, i) => {
        const q = sample.params[i];
        if (q.ref) { if (!a.ref) throw err(a.tok, 'We need a box here, not a ready value.'); if (!sameType(q.t, a.ref.t)) throw err(a.tok, `We need a box with ${NAMES[q.t.k]} here.`); return a.ref.ref; }
        assignable(q.t, a.e, a.tok); return a.e;
      });
      return gen(function* (env) {
        const rt = env.rt, vals = [], line = rt.line, o = obj && (obj.gen ? yield* obj(env) : obj(env));
        for (const k of kids) vals.push(k.gen ? yield* k(env) : k(env));
        if (++rt.depth > 1200) throw oops(env, `${t.raw} calls itself again and again.`);
        const f = how(o), e = newEnv(f.scope, envUp(env, d), rt);
        f.params.forEach((q, i) => { e.v[q.slot] = q.ref ? vals[i] : clone(vals[i]); }); if (obj) e.v[f.scope.self] = o;
        try { if (f.body.gen) yield* f.body(e); else f.body(e); } catch (x) { if (x !== EXIT) throw x; }
        rt.depth--; rt.line = line;
        return f.maker ? o : f.result ? e.v[f.resultSlot] : undefined;
      }, sample.result || T.none);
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
        case 'eof': { want(1); chk(0, x => x.k === 'text', 'eof looks at a file: eof(f)'); return lift(A, T.boolean, (f, env) => { if (f.mode !== 'r') throw oops(env, 'First open the file to read: reset(f);'); return f.at >= f.lines.length; }); }
        case 'inttostr': want(1); int(0); return lift(A, T.string, String);
        case 'strtoint': want(1); txt(0); return lift(A, T.integer, (s, env) => { if (!/^\s*[+-]?\d+\s*$/.test(s)) throw oops(env, `The text "${s}" is not a number.`); return +s; });
      }
      throw err(t, `The computer does not know ${t.raw} yet.`);
    }

    // --- the robot moves ---
    const HOW = { go: ['how far', '3'], wait: ['how long', '1'], pixel: ['which dot', '6, 4'], color: ['which color', "'red'"] };
    const palette = Object.keys(COLORS).filter(c => c !== 'gray');
    function robotMove(t) {
      const x = toks[p], name = SPELL[t.v] || t.v, kinds = ROBOT[t.v], act = t.v;
      if (!kinds) {
        if (is('(') && peek(1).v === ')') p += 2;
        if (is('(')) throw err(x, `${name} needs no number. Just write: ${name};`);
        return gen(function* (env) { yield { act, line: env.rt.line }; });
      }
      const [ask, example] = HOW[act];
      if (!is('(')) {
        if (x.k === 'err' && x.line === t.line) throw x.err;
        throw err(t, `Tell the robot ${ask}: ${name}(${x.k === 'int' && x.line === t.line && kinds === 'n' ? x.raw : example});`);
      }
      const args = callArgs();
      if (args.length !== kinds.length) throw err(t, `${name} needs ${{ n: 'one number', nn: 'two numbers', s: 'one word' }[kinds]}: ${name}(${example});`);
      if (kinds === 's') {
        const e = args[0].e, known = (c, fail) => { if (!(c.toLowerCase() in COLORS)) { const b = near(c.toLowerCase(), palette); throw fail(`The robot has no color '${c}'.` + (b ? ` Did you mean '${b}'?` : ` Try: ${palette.slice(0, 8).join(', ')}.`)); } return c.toLowerCase(); };
        if (!isText(e.t)) throw err(args[0].tok, `${name} needs a word in quotes: ${name}(${example});`);
        if (e.lit !== undefined) known(e.lit, m => err(args[0].tok, m));
        return gen(function* (env) { const c = e.gen ? yield* e(env) : e(env); yield { act, c: known(c, m => oops(env, m)), line: env.rt.line }; });
      }
      for (const { e, tok } of args) if (e.t.k !== 'integer') throw err(tok, isText(e.t) ? `${name} needs a number, not words.` + (e.lit !== undefined && /^\d+$/.test(e.lit) ? ' Take the quotes away.' : '') : `${name} needs a whole number.`);
      return gen(function* (env) {
        const v = []; for (const { e } of args) v.push(e.gen ? yield* e(env) : e(env));
        if (act !== 'pixel') { yield { act, n: v[0], line: env.rt.line }; return; }
        if (v[0] < 1 || v[0] > SCREEN[0] || v[1] < 1 || v[1] > SCREEN[1]) throw oops(env, `There is no dot (${v[0]}, ${v[1]}). The screen has ${SCREEN[0]} dots in a row and ${SCREEN[1]} rows.`);
        yield { act, x: v[0], y: v[1], line: env.rt.line };
      });
    }

    // --- text files: a notebook that remembers after the program ends ---
    const isFile = t => { const s = t.k === 'id' && find(t.v); return s && s.kind === 'var' && s.t.k === 'text'; };
    const opened = (env, f, who, mode) => {
      if (f.name === null) throw oops(env, `First give the file a name: assign(${who}, 'trip.txt');`);
      if (f.mode !== mode) throw oops(env, mode === 'r' ? `First open the file to read: reset(${who});` : f.mode ? `This file is open to read, not to write. To write, use rewrite(${who}) or append(${who}).` : `First open the file to write: rewrite(${who});`);
      return f;
    };
    const writeInto = (file, who, text) => gen(function* (env) {
      const f = opened(env, file(env), who, 'w'), s = text.gen ? yield* text(env) : text(env);
      f.text += s; yield { book: 'write', name: f.name, text: s, line: env.rt.line };
    });
    const readFrom = (file, who, args, whole) => gen(function* (env) {
      const f = opened(env, file(env), who, 'r'), boxes = [];
      for (const a of args) boxes.push([a.ref.ref.gen ? yield* a.ref.ref(env) : a.ref.ref(env), a.ref.t.k]);
      if (f.at >= f.lines.length) throw oops(env, `The file is finished, there are no more lines. Before you read, ask: not eof(${who})`);
      const n = f.at, all = f.lines[n];
      for (const [r, k] of boxes) {
        const rest = all.slice(f.col);
        if (k === 'string') { r.set(rest); f.col = all.length; } else if (k === 'char') { r.set(rest[0] || ' '); f.col++; } else {
          const m = rest.match(/^\s*(\S+)/), w = m ? m[1] : '';
          if (!(k === 'integer' ? /^[+-]?\d+$/ : /^[+-]?\d+(\.\d+)?$/).test(w)) throw oops(env, `This box is for a number, but the line in the file says: ${rest || '(nothing)'}`);
          r.set(+w); f.col += m[0].length;
        }
      }
      if (whole) { f.at++; f.col = 0; }
      yield { book: 'read', name: f.name, text: all, n, line: env.rt.line };
    });
    function fileProc(t, args) {
      const who = args[0] ? args[0].tok.raw : 'f', n = t.v.replace('file', '');
      if (!args[0] || !args[0].ref || args[0].ref.t.k !== 'text') throw err(args[0] ? args[0].tok : t, `${t.raw} needs a file box: f: text;`);
      const file = args[0].ref.get;
      if (args.length !== (n === 'assign' ? 2 : 1)) throw err(t, n === 'assign' ? `assign needs the box and the name of the file: assign(${who}, 'trip.txt');` : `${t.raw} needs just the box of the file: ${t.raw}(${who});`);
      if (n === 'assign') {
        if (!isText(args[1].e.t)) throw err(args[1].tok, "The name of the file is a text in quotes, like 'trip.txt'.");
        return lift([file, args[1].e], T.none, (f, name, env) => { if (!name.trim()) throw oops(env, 'The file needs a name.'); f.name = name.trim(); f.mode = null; });
      }
      return gen(function* (env) {
        const f = file(env), rt = env.rt, key = f.name === null ? '' : f.name.toLowerCase();
        if (f.name === null) throw oops(env, `First give the file a name: assign(${who}, 'trip.txt');`);
        if (n === 'close') {
          if (!f.mode) throw oops(env, `The file is not open, so there is nothing to close.`);
          if (f.mode === 'w') rt.files[key] = f.text;
          f.mode = null; rt.open.delete(f); yield { book: 'close', name: f.name, text: rt.files[key], line: rt.line }; return;
        }
        if (n !== 'rewrite' && !(key in rt.files)) throw oops(env, `There is no file ${f.name} yet. Make it with rewrite(${who});`);
        f.mode = n === 'reset' ? 'r' : 'w'; f.text = n === 'append' ? rt.files[key] : ''; f.at = f.col = 0;
        if (f.mode === 'r') { f.lines = rt.files[key].split('\n'); if (f.lines[f.lines.length - 1] === '') f.lines.pop(); } else rt.open.set(f, [rt.line, who]);
        yield { book: n, name: f.name, text: n === 'rewrite' ? '' : rt.files[key], line: rt.line };
      });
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
        let out = talk;
        if (isFile(toks[p]) && [',', ')'].includes(peek(1).v)) { const f = next(), file = place(f, find(f.v)).get; out = text => writeInto(file, f.raw, text); if (is(',')) p++; }
        if (is(')')) { p++; return out(lift([], T.string, () => nl)); }
        const parts = [];
        for (;;) {
          const tok = cur(), e = expr();
          if (e.t.k === 'array') throw err(tok, 'You cannot show the whole list. Show it one by one.');
          if (e.t.k === 'none') throw err(tok, 'This command gives no answer, so there is nothing to show.');
          if (e.t.k === 'record') throw err(tok, `You cannot show the whole box with drawers. Show one drawer: ${tok.raw}.${e.t.fields[0].raw}`);
          if (e.t.k === 'class' || e.t.k === 'nil' || e.t.k === 'text') throw err(tok, `You cannot show ${what(e)}. Show a number or a word.`);
          let w = null, dd = null;
          if (is(':')) { const c = next(); w = expr(); if (w.t.k !== 'integer') throw err(c, 'After the colon we need a whole number.'); if (is(':')) { next(); dd = expr(); } }
          const ty = e.t;
          parts.push(w === null ? lift([e], T.string, v => show(v, ty)) : lift([e, w, dd || lift([], T.integer, () => null)], T.string, (v, ww, k) => (k !== null && isNum(ty) ? v.toFixed(k) : show(v, ty)).padStart(ww)));
          if (argEnd()) break;
        }
        return out(lift(parts, T.string, (...v) => v.slice(0, -1).join('') + nl));
      }
      if (n === 'read' || n === 'readln') {
        const args = callArgs(), file = args[0] && args[0].ref && args[0].ref.t.k === 'text' ? args.shift() : null;
        for (const a of args) {
          if (!a.ref) throw err(a.tok, a.e.lit !== undefined ? `${n} only listens. Ask the question with writeln one line above.` : `In the brackets after ${n} write the name of the box for the answer.`);
          if (!['integer', 'real', 'string', 'char'].includes(a.ref.t.k)) throw err(a.tok, 'The robot can only listen to numbers and words.');
        }
        if (file) return readFrom(file.ref.get, file.tok.raw, args, n === 'readln');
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
        case 'assign': case 'assignfile': case 'rewrite': case 'reset': case 'append': case 'close': case 'closefile': return fileProc(t, args);
        case 'delay': { want(1); assignable(T.integer, args[0].e, args[0].tok); const e = args[0].e; return gen(function* (env) { yield { act: 'wait', n: (e.gen ? yield* e(env) : e(env)) / 1000, line: env.rt.line }; }); }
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
        if (end === 'until' && is('end')) throw err(toks[p], "The word repeat needs a partner: until and a question, like this: until light = 'green';");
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
      if (e.t.k !== 'boolean' && toks[p].k === 'err' && toks[p].line === t.line) throw toks[p].err;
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
      if (t.k === 'id') return onLine(t.line, idStatement());
      if (t.k === 'kw') switch (t.v) {
        case 'begin': { p++; const l = stmtList('end'); p++; return seq(l.length ? l : [NOP]); }
        case 'if': {
          p++;
          const c = condition('if'); need('then', 'After the question we need the word then.');
          const a = inner('then'); let b = NOP;
          if (is('else')) { p++; b = inner('else'); }
          if (!c.gen && !a.gen && !b.gen) return onLine(t.line, Object.assign(env => { if (c(env)) a(env); else b(env); }, { t: T.none }));
          return onLine(t.line, gen(function* (env) { const s = (c.gen ? yield* c(env) : c(env)) ? a : b; if (s.gen) yield* s(env); else s(env); }));
        }
        case 'while': {
          p++;
          const c = condition('while'); need('do', 'After the question we need the word do.');
          const b = loopBody(() => inner('do'));
          return onLine(t.line, loop(b, function* (env, once) { while (c.gen ? yield* c(env) : c(env)) if (!(yield* once())) break; }));
        }
        case 'repeat': {
          p++;
          const b = seq([NOP, ...loopBody(() => stmtList('until'))]); p++;
          const c = condition('until');
          return onLine(t.line, loop(b, function* (env, once) { for (;;) { if (!(yield* once())) break; if (c.gen ? yield* c(env) : c(env)) break; } }));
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
          return onLine(t.line, loop(b, function* (env, once) {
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
          return onLine(t.line, gen(function* (env) {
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
      const own = s && (s.kind === 'func' ? s.fn : s.kind === 'method' ? s.m.fn : null);
      const result = own && own.result && scope.fn === own && (is(':=') || is('=')) ? { kind: 'var', t: own.result, slot: own.resultSlot, d: 0 } : null;
      const noBox = name => err(t, `${name} gives an answer, but there is no box for it. Write, for example: x := ${name}${name.includes('.') || (own && !own.params.length) ? '' : '(...)'};`);
      if ((s && s.kind === 'var') || result) {
        const first = p - 1, pl = place(t, result || s);
        if (pl.call && !is(':=')) { if (pl.get.command) return pl.get; throw noBox(toks.slice(first, first + 3).map(q => q.raw).join('')); }
        if (pl.call) throw err(t, 'This is a command, not a box: you cannot put anything into it.');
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
      if (s && s.kind === 'method') { const e = callMethod(t, s.m, self(s)); if (s.m.fn.result) throw noBox(t.raw); return e; }
      if (s && s.kind === 'func') { callUser(t, s); throw noBox(t.raw); }
      if (s && s.kind === 'type') { build(t, s.t); throw err(t, `Put the new object into a box, like this: pal := ${s.t.name}.Create;`); }
      if (t.v in SENSES) throw err(t, `${SPELL[t.v] || t.v} gives an answer. Ask about it, like this: ${{ light: "if light = 'red' then", arrow: "if arrow = 'left' then", signal: 's := signal;', look: 'thing := look;', cango: 'if canGo then', readkey: 'k := readKey;', keypressed: 'if keyPressed then' }[t.v]}`);
      if (t.v in ROBOT) return robotMove(t);
      if (PROCS.includes(t.v)) return builtinProc(t);
      if (FUNCS.includes(t.v)) throw err(t, `${t.raw} gives an answer, but there is no box for it. Write, for example: x := ${t.raw}${t.v === 'random' ? '(6)' : '(...)'};`);
      if (is(':=') || is('=') || is('[')) {
        const b = near(t.v, allNames('var'));
        throw err(t, `There is no box ${t.raw} yet.` + (b ? ` Did you mean ${label(b)}?` : ' Make it in the var part, before begin.'));
      }
      const b = ALIAS[t.v] || near(t.v, [...PROCS, ...Object.keys(ROBOT), 'begin', 'end', 'if', 'for', 'while', 'repeat', ...allNames()]);
      const below = toks.findIndex((q, i) => i > p && q.v === t.v && ['procedure', 'function'].includes(toks[i - 1].v)) > 0;
      const box = Object.keys(units).find(u => new RegExp(`\\b(procedure|function)\\s+${t.v}\\b`, 'i').test(units[u]));
      throw err(t, `The robot does not know the command ${t.raw}` + (below ? ' yet. Teach it above, before the main begin.' : box ? `. It is in your toolbox: uses ${(units[box].match(/unit\s+(\w+)/i) || [])[1] || box};` : b ? `. Did you mean ${SPELL[b] || label(b)}?` : '.'));
    }

    // --- var, const, type, procedure ---
    function typeRef(name) {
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
      if (t.k === 'kw' && t.v === 'record') {
        const fields = [];
        while (!is('end')) {
          if (toks[p].k === 'eof' || isAny(['var', 'begin', 'type', 'const', 'procedure', 'function'])) throw err(t, 'The record is not closed. After the last drawer write end;');
          for (const f of drawers('a drawer')) { if (fields.some(x => x.name === f.name)) throw err(f.tok, `There is already a drawer ${f.raw}. Choose another name.`); fields.push(f); }
          if (is(';')) p++; else if (!is('end')) throw needSemi();
        }
        p++;
        if (!fields.length) throw err(t, 'This record has no drawers yet. Make one, for example: name: string;');
        return { k: 'record', fields };
      }
      if (t.k === 'kw' && t.v === 'class') { if (!name) throw err(t, 'Make the plan in the type part, like this: type TDog = class'); return plan(t, name); }
      if (t.k === 'kw' && t.v === 'file') throw err(t, 'For a file with words we write: text');
      if (t.k === 'kw' && t.v === 'set') throw err(t, 'This robot does not use set. A list (array) can do the same.');
      const s = t.k === 'id' && find(t.v);
      if (s && s.kind === 'type') return s.t;
      if (t.k === 'id' && TYPES[t.v]) {
        if (t.v === 'string' && is('[')) { p++; next(); need(']', 'Close the square bracket with ]'); }
        return T[TYPES[t.v]];
      }
      const b = t.k === 'id' && (TYPE_SLIPS[t.v] || near(t.v, ['integer', 'string', 'real', 'char', 'boolean', 'text', ...allNames('type')]));
      throw err(t, b ? `There is no such box: ${t.raw}. Did you mean ${label(b)}?` : 'Say what lives in the box: string (words) or integer (numbers).');
    }
    // names, a colon and what lives there: the drawers of a record, the memory of an object
    function drawers(word) {
      const names = [next()];
      while (is(',')) { p++; names.push(next()); }
      for (const n of names) if (n.k !== 'id') throw err(n, n.k === 'kw' ? `Pascal already uses the word ${n.raw}. Choose another name.` : `We need a name for ${word} here.`);
      need(':', `After the name we need a colon and its kind, like this: ${names[0].raw}: integer;`);
      const t = typeRef();
      return names.map(n => ({ name: n.v, raw: n.raw, t, tok: n }));
    }
    // class … end: what an object remembers and what it can do
    function plan(t, name) {
      if (scope.up) throw err(t, 'Make plans at the top of the program, not inside a command.');
      const cls = { k: 'class', name: name.raw, up: null, fields: [], methods: new Map(), tok: name };
      declare(name, { kind: 'type', t: cls }); plans.push(cls);
      if (is('(')) {
        p++; const u = next(), s = find(u.v); need(')', 'Close the bracket with )');
        if (s && s.kind === 'type' && s.t.k === 'class') { cls.up = s.t; cls.fields.push(...s.t.fields); } else if (u.v !== 'tobject') throw err(u, `There is no plan ${u.raw} yet.`);
      }
      while (!is('end')) {
        const k = toks[p];
        if (k.k === 'eof' || is('begin') || is('var') || is('type')) throw err(name, `The plan ${name.raw} is not closed. After its last line write end;`);
        if (['private', 'public', 'protected', 'published'].includes(k.v)) { p++; continue; }
        if (isAny(['procedure', 'function', 'constructor', 'destructor'])) {
          p++; const n = next(); if (n.k !== 'id') throw err(n, `After ${k.v} we need a name for the command.`);
          if (cls.methods.has(n.v) || cls.fields.some(f => f.name === n.v)) throw err(n, `The plan already has ${n.raw}. Choose another name.`);
          const fn = { params: [], result: null, maker: k.v === 'constructor' }; cls.methods.set(n.v, { name: n.v, raw: n.raw, tok: n, kind: k.v, cls, fn });
          heading(k.v, fn, cls); continue;
        }
        for (const f of drawers('what the object remembers')) { if (cls.methods.has(f.name) || cls.fields.some(x => x.name === f.name)) throw err(f.tok, `The plan already has ${f.raw}. Choose another name.`); cls.fields.push(f); }
        if (is(';')) p++; else if (!is('end')) throw needSemi();
      }
      p++; return cls;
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
    // The first line of a command: (boxes) and the kind of answer. It opens the scope of the command; close() is up to the caller
    function heading(kind, f, cls, stay) {
      const from = toks[p].pos;
      f.scope = open(f);
      if (is('(')) {
        p++;
        while (!is(')')) {
          const ref = is('var'); if (ref || is('const')) p++;
          const names = [next()];
          while (is(',')) { p++; names.push(next()); }
          need(':', 'After the name we need a colon and its kind, like this: (n: integer)');
          const ty = typeRef();
          for (const n of names) { const v = addVar(n, ty, ref); f.params.push({ name: n.v, t: ty, ref, slot: v.slot }); }
          if (is(';')) p++; else if (!is(')')) throw err(cur(), 'We need a semicolon or a closing bracket here.');
        }
        p++;
      }
      if (kind === 'function') {
        need(':', 'After the function we need a colon and the kind of answer, like this: integer');
        f.result = typeRef(); f.resultSlot = scope.slots.push({ t: f.result }) - 1;
        if (!scope.names.has('result')) scope.names.set('result', { kind: 'var', t: f.result, slot: f.resultSlot });
      }
      f.text = toks.src.slice(from, prev().end);
      if (cls) { scope.cls = cls; scope.self = scope.slots.push({ t: cls }) - 1; scope.names.set('self', { kind: 'var', t: cls, slot: scope.self }); }
      if (!is(';')) throw needSemi(); p++;
      while (['virtual', 'override', 'overload', 'reintroduce'].includes(toks[p].v) && peek(1).v === ';') p += 2;
      if (!stay) close();
    }
    // The same first line again, now with the commands below it: check that both lines agree, then go back into the scope
    function headingAgain(f, name, where) {
      const from = toks[p].pos; let depth = 0;
      while (depth || !is(';')) { const t = cur(); if (t.k === 'eof' || is('begin')) throw needSemi(); if (is('(')) depth++; if (is(')')) depth--; p++; }
      const flat = x => x.toLowerCase().replace(/\s+/g, ''), said = toks.src.slice(from, prev().end);
      if (toks[p - 1].pos >= from && flat(said) !== flat(f.text)) throw err(name, `This line must be the same as ${where}: ${name.raw}${f.text};`);
      p++; f.scope.up = scope; scope = f.scope;
    }
    function routine(promise) {
      const kind = next().v, name = cur(), isFn = kind === 'function';
      if (name.k !== 'id') throw err(name, `After ${kind} we need a name for the command.`);
      p++;
      let f = { params: [], result: null };
      if (is('.') || kind === 'constructor' || kind === 'destructor') { // procedure TDog.Bark;
        const s = find(name.v), cls = s && s.kind === 'type' && s.t.k === 'class' ? s.t : null, b = near(name.v, plans.map(c => c.tok.v));
        if (!cls) throw err(name, `There is no plan ${name.raw}.` + (b ? ` Did you mean ${label(b)}?` : ' Make it in the type part.'));
        need('.', `Put a dot after ${name.raw}, like this: ${kind} ${name.raw}.Create;`);
        const n = next(), m = cls.methods.get(n.v), c = near(n.v, [...cls.methods.keys()]);
        if (!m) throw err(n, `The plan ${cls.name} has no ${n.raw}.` + (c ? ` Did you mean ${label(c)}?` : ` Add it to the plan: ${kind} ${n.raw};`));
        if (m.kind !== kind) throw err(n, `In the plan ${n.raw} is a ${m.kind}. Write: ${m.kind} ${cls.name}.${n.raw}`);
        if (m.fn.body) throw err(n, `The commands of ${n.raw} are already written above.`);
        f = m.fn; headingAgain(f, n, 'in the plan');
      } else {
        const old = scope.names.get(name.v), waits = old && ahead.find(x => x.fn === old.fn);
        if (waits) { f = waits.fn; ahead.splice(ahead.indexOf(waits), 1); headingAgain(f, name, 'above'); } else {
          declare(name, { kind: isFn ? 'func' : 'proc', fn: f });
          heading(kind, f, null, true);
          const forward = toks[p].v === 'forward' && peek(1).v === ';';
          if (forward) p += 2;
          if (promise || forward) { close(); ahead.push({ fn: f, tok: name, kind }); return; }
        }
      }
      const depth = loopDepth; loopDepth = 0;
      f.body = block(); loopDepth = depth;
      close();
      if (!is(';')) throw new PasError(prev().line, 'After end of your own command we need a semicolon: end;');
      p++;
    }
    // var, const, type and own commands, in any order
    function parts(promise) {
      for (;;) {
        if (is('var')) { p++; varSection(); }
        else if (is('const')) {
          p++;
          if (toks[p].k !== 'id') throw err(toks[p], 'After const we need a name and a value, like this: size = 5;');
          while (toks[p].k === 'id') {
            const n = next();
            if (is(':=')) throw err(cur(), 'In the const part we write just = without the colon.');
            need('=', 'After the name we need the sign =');
            const at = cur(), e = expr(); if (e.gen) throw err(at, 'We need a ready value here.');
            declare(n, { kind: 'const', t: e.t, v: e({ rt: { line: at.line } }) });
            if (!is(';')) throw needSemi(); p++;
          }
        } else if (is('type')) {
          p++;
          if (toks[p].k !== 'id') throw err(toks[p], 'After type we need a name, like this: TPal = record');
          while (toks[p].k === 'id') {
            const n = next(); if (is(':') || is(':=')) throw err(cur(), 'In the type part we write just the sign ='); need('=', 'After the name we need the sign =');
            const ty = typeRef(n); if (ty.k !== 'class' || ty.tok !== n) declare(n, { kind: 'type', t: ty });
            if (!is(';')) throw prev().v === 'end' ? new PasError(prev().line, 'After this end we need a semicolon: end;', prev().col) : needSemi(); p++;
          }
        } else if (isAny(['procedure', 'function', 'constructor', 'destructor'])) routine(promise);
        else return;
      }
    }
    // Every command from a plan or an interface needs its commands
    function promises() {
      for (const c of plans) for (const m of c.methods.values()) if (!m.fn.body && !(inBox && !m.tok)) throw err(m.tok, `The plan ${c.name} has ${m.raw}, but its commands are not written yet. Below the plan write: ${m.kind} ${c.name}.${m.raw}${m.fn.text};`);
      if (ahead.length) throw err(ahead[0].tok, `${ahead[0].tok.raw} is only promised here. Write its commands below.`);
    }
    function block() {
      parts();
      if (!scope.up) promises();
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

    // --- toolboxes ---
    const READY = ['crt', 'sysutils', 'strutils', 'math', 'classes', 'dos', 'graph', 'robot', 'system', 'windows', 'graphabc', 'graphwpf', 'types'];
    function usesPart() {
      if (!is('uses')) return;
      p++;
      for (;;) {
        const t = cur();
        if (t.k !== 'id') throw err(t, 'After uses we need the name of a toolbox.');
        p++;
        if (units[t.v] !== undefined) openBox(t); else if (!READY.includes(t.v)) { const b = near(t.v, Object.keys(units)); throw err(t, `There is no toolbox ${t.raw}.` + (b ? ` Did you mean ${(units[b].match(/unit\s+(\w+)/i) || [])[1] || b}?` : '')); }
        if (is(',')) { p++; continue; }
        if (!is(';')) throw needSemi();
        p++; return;
      }
    }
    function openBox(t) {
      if (read.has(t.v)) return;
      read.add(t.v);
      const keep = [toks, p, inBox];
      try {
        toks = lex(units[t.v]); p = 0; inBox = true;
        for (const x of toks) if (x.k === 'id' && !rawNames.has(x.v)) rawNames.set(x.v, x.raw);
        unitText();
      } catch (x) { if (x instanceof PasError) throw err(t, `Look into the toolbox ${t.raw}, line ${x.line}: ${x.message}`); throw x; }
      [toks, p, inBox] = keep;
    }
    function unitText() { // unit Name; interface … implementation … end.
      need('unit', 'A toolbox starts with the word unit.');
      const name = next(); if (name.k !== 'id') throw err(name, 'After unit we need a name for the toolbox.');
      if (!is(';')) throw needSemi(); p++;
      const word = (w, msg) => { if (toks[p].k === 'id' && near(toks[p].v, [w])) throw err(toks[p], `Did you mean ${w}?`); if (!is(w)) throw toks[p].k === 'err' ? toks[p].err : err(toks[p], msg); p++; if (is(';')) throw err(cur(), `There is no semicolon after ${w}.`); };
      word('interface', 'After the name of the toolbox we need the word interface.');
      usesPart(); parts(true);
      if (is('begin')) throw err(cur(), 'In the interface we only name the commands. Their begin and end go after the word implementation.');
      word('implementation', 'After the names of the commands we need the word implementation.');
      usesPart(); parts(); promises();
      if (is('begin')) { p++; stmtList('end'); p++; } else if (is('end')) p++; else throw toks[p].k === 'err' ? toks[p].err : err(toks[p].k === 'eof' ? prev() : toks[p], 'The last line of a toolbox is end. with a dot.');
      if (!is('.')) throw err(prev(), 'The last end of a toolbox has a dot: end.');
      p++;
      return name;
    }

    // --- the whole program ---
    if (toks[0].k === 'eof') throw new PasError(1, 'Nothing here yet. A program starts with begin.');
    const main = open(null);
    if (is('unit')) { const n = unitText(); return { note, unit: n.raw, *start() { yield { unit: n.raw, line: n.line }; } }; }
    if (is('program')) { p++; const n = next(); if (n.k !== 'id') throw err(n, 'After program we need a name: one word, English letters.'); if (is('(')) { while (!is(')')) next(); p++; } if (!is(';')) throw needSemi(); p++; }
    usesPart();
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
      note, unit: null,
      *start(io = {}) {
        const rt = { line: 1, buf: null, steps: 0, depth: 0, files: io.files || {}, open: new Map(), random: io.random || (n => n === undefined ? Math.random() : Math.floor(Math.random() * n)) };
        const env = newEnv(main, null, rt);
        try { if (body.gen) yield* body(env); else body(env); } catch (x) {
          if (x === HALT || x === EXIT) return;
          if (x instanceof RangeError) throw new PasError(rt.line, 'This command calls itself too many times.');
          throw x;
        }
        for (const [f, [line, who]] of rt.open) throw new PasError(line, `The file ${f.name} is still open. Close it at the end: close(${who});`);
      },
    };
  }

  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // A quiet run for tests: text only, robot moves are listed. inputs: array of answers or (number, kind) => answer; senses: (name) => what the robot sees
  function test(src, { inputs = [], random, files = {}, units, senses = () => undefined, maxTicks = 250, maxOut = 20000 } = {}) {
    const res = { out: '', reads: 0, acts: [], books: [], files, error: null, starved: false };
    let ticks = 0, v;
    try {
      const it = compile(src, { units }).start({ random, files });
      for (let r = it.next(); !r.done; r = it.next(v)) {
        const e = r.value; v = undefined;
        if (e.out !== undefined) { res.out += e.out; if (res.out.length > maxOut) throw new PasError(0, 'The robot talks and talks and never stops.'); }
        else if (e.act) { res.acts.push(e); if (res.acts.length > 5000) throw new PasError(0, 'The robot drives and drives and never stops.'); }
        else if (e.sense) { v = senses(e.sense); if (v === undefined) { res.starved = true; break; } }
        else if (e.book) { res.books.push(e); if (res.books.length > 2000) throw new PasError(0, 'The robot writes and writes and never stops.'); }
        else if (e.unit) res.unit = e.unit;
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

  // One-letter texts of a program: the keys it listens to
  const letters = src => [...new Set(lex(src).filter(t => t.k === 'str' && t.v.length === 1 && t.v !== ' ').map(t => t.v))];

  const latin = c => KEYS_RU.includes(c) ? KEYS_EN[KEYS_RU.indexOf(c)] : c; // the key with this Russian letter

  return { compile, test, words, letters, latin, count, near, PasError, KW, PROCS, FUNCS, TYPES, ROBOT, SENSES, COLORS, SCREEN };
})();
if (typeof module !== 'undefined') module.exports = Pascal;
