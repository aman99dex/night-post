// Source text -> syntax tree. Hand written so that error messages can talk to a human.
export class SyntaxErr extends Error { line: number; constructor(msg: string, line: number) { super(msg); this.line = line } }
export type Node = { t: string; line: number; [k: string]: any };
type Tok = { k: string; v: any; line: number; pre?: string };

const KW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const OPS = ['**=', '//=', '>>=', '<<=', '...', '**', '//', '>>', '<<', '<=', '>=', '==', '!=', '->', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ':=', '+', '-', '*', '/', '%', '@', '&', '|', '^', '~', '<', '>', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '='];

function tokenize(src: string, line0 = 1, inline = false): Tok[] {
  const out: Tok[] = []; const ind = [0]; let i = 0, line = line0, depth = 0, bol = !inline;
  src = src.replace(/\r\n?/g, '\n');
  const push = (k: string, v: any = k, pre?: string) => out.push({ k, v, line, pre });
  while (i < src.length) {
    if (bol && !depth) {
      let w = 0, j = i;
      while (src[j] === ' ' || src[j] === '\t') { w += src[j] === '\t' ? 8 - w % 8 : 1; j++ }
      i = j;
      if (src[i] === '\n') { i++; line++; continue }
      if (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; continue }
      if (i >= src.length) break;
      bol = false;
      if (w > ind[ind.length - 1]) { ind.push(w); push('INDENT') }
      while (w < ind[ind.length - 1]) { ind.pop(); push('DEDENT') }
      if (w !== ind[ind.length - 1]) throw new SyntaxErr('This line is indented differently from the block it belongs to.', line);
    }
    const c = src[i];
    if (c === '\n') { if (!depth) { push('NL'); bol = true } i++; line++; continue }
    if (c === ' ' || c === '\t') { i++; continue }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '\\' && src[i + 1] === '\n') { i += 2; line++; continue }
    const sm = /^([rRfFbBuU]{0,2})("""|'''|"|')/.exec(src.slice(i, i + 5));
    if (sm) {
      const pre = sm[1].toLowerCase(), q = sm[2]; let j = i + sm[0].length, s = ''; const start = line;
      if (pre.includes('b')) throw new SyntaxErr('Byte strings are not supported here.', line);
      for (; ;) {
        if (j >= src.length || (q.length === 1 && src[j] === '\n')) throw new SyntaxErr(`This text never closes. Add a ${q} at the end.`, start);
        if (src.startsWith(q, j)) break;
        if (src[j] === '\\' && !pre.includes('r')) {
          const n = src[j + 1], m: any = { n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"', r: '\r', '0': '\0', '\n': '' };
          if (n in m) { s += m[n]; j += 2 } else if (n === 'u') { s += String.fromCharCode(parseInt(src.slice(j + 2, j + 6), 16)); j += 6 } else { s += '\\'; j++ }
          continue;
        }
        if (src[j] === '\n') line++;
        s += src[j++];
      }
      out.push({ k: 'STR', v: s, line: start, pre }); i = j + q.length; continue;
    }
    const nm = /^(0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(\d[\d_]*)?\.\d[\d_]*([eE][+-]?\d+)?|\d[\d_]*\.?([eE][+-]?\d+)?)/.exec(src.slice(i, i + 60));
    if (nm && /[\d.]/.test(c) && nm[0]) {
      const s = nm[0].replace(/_/g, ''); i += nm[0].length;
      if (/[A-Za-z_]/.test(src[i] || '')) throw new SyntaxErr('A name cannot start with a number.', line);
      const isF = !/^0[xXbBoO]/.test(s) && /[.eE]/.test(s);
      if (!isF && Number(s) > Number.MAX_SAFE_INTEGER) throw new SyntaxErr('Whole numbers above 9,007,199,254,740,991 are not supported here.', line);
      push(isF ? 'FLT' : 'INT', Number(s)); continue;
    }
    const id = /^[A-Za-z_\u00a0-\uffff][\w\u00a0-\uffff]*/.exec(src.slice(i, i + 200));
    if (id) { push(KW.has(id[0]) ? id[0] : 'NAME', id[0]); i += id[0].length; continue }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) throw new SyntaxErr(`I do not understand the character ${c}`, line);
    if ('([{'.includes(op)) depth++; if (')]}'.includes(op)) depth = Math.max(0, depth - 1);
    push(op); i += op.length;
  }
  if (!inline) { if (out.length && out[out.length - 1].k !== 'NL') push('NL'); while (ind.length > 1) { ind.pop(); push('DEDENT') } }
  push('EOF'); return out;
}

const AUG = new Set(['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '>>=', '<<=']);
const BINP: Record<string, number> = { '|': 1, '^': 2, '&': 3, '<<': 4, '>>': 4, '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6 };

/** A pattern turns the value it looks at into a true or false test. `star` marks *rest. */
type Pat = ((v: Node) => Node) & { star?: boolean };
class P {
  T: Tok[]; i = 0;
  constructor(t: Tok[]) { this.T = t }
  get k(): any { return this.T[this.i].k }
  get line() { return this.T[this.i].line }
  err(m: string, line = this.line): never { throw new SyntaxErr(m, line) }
  at(k: string) { if (this.k === k) { this.i++; return true } return false }
  show() { const t = this.T[this.i]; return t.k === 'NL' || t.k === 'EOF' ? 'the end of the line' : t.k === 'INDENT' ? 'extra indentation' : t.k === 'DEDENT' ? 'less indentation' : `"${t.v}"` }
  need(k: string, why = '') { if (this.k !== k) this.err(`Expected ${k === 'NAME' ? 'a name' : `"${k}"`}${why} but found ${this.show()}.`, k === ':' && this.k === 'NL' ? this.T[Math.max(0, this.i - 1)].line : this.line); return this.T[this.i++] }

  module() { const b: Node[] = []; while (this.k !== 'EOF') { if (this.k === 'INDENT') this.err('This line is indented but does not belong to a block.'); this.stmt(b) } return b }
  block(what: string): Node[] {
    this.need(':', ` after ${what}`); const b: Node[] = [];
    if (!this.at('NL')) { this.simple(b); return b }
    if (!this.at('INDENT')) this.err(`The code inside ${what} must be indented on the next line.`);
    while (this.k !== 'DEDENT' && this.k !== 'EOF') { if (this.k === 'INDENT') this.err('This line is indented more than the one above it.'); this.stmt(b) }
    this.at('DEDENT'); return b;
  }
  stmt(out: Node[]) {
    const line = this.line;
    switch (this.k) {
      case 'if': { this.i++; const c = this.named(), b = this.block('if'); out.push({ t: 'If', line, c, b, e: this.elifs() }); return }
      case 'while': { this.i++; const c = this.named(), b = this.block('while'); out.push({ t: 'While', line, c, b, e: this.at('else') ? this.block('else') : null }); return }
      case 'for': { this.i++; const v = this.targets(); this.need('in', ' in the for loop'); const it = this.exprs(), b = this.block('for'); out.push({ t: 'For', line, v, it, b, e: this.at('else') ? this.block('else') : null }); return }
      case 'def': out.push(this.def([])); return;
      case 'class': out.push(this.cls([])); return;
      case '@': { const d: Node[] = []; while (this.at('@')) { d.push(this.expr()); this.need('NL') } out.push(this.k === 'class' ? this.cls(d) : this.def(d)); return }
      case 'try': {
        this.i++; const b = this.block('try'), hs: Node[] = [];
        while (this.k === 'except') { const l = this.line; this.i++; let ty = null, as = null; if (this.k !== ':') { ty = this.expr(); if (this.at('as')) as = this.need('NAME').v } hs.push({ t: 'H', line: l, ty, as, b: this.block('except') }) }
        const e = this.at('else') ? this.block('else') : null;
        const f = this.at('finally') ? this.block('finally') : null;
        if (!hs.length && (!f || e)) this.err('A try needs an except or a finally after it.');
        out.push({ t: 'Try', line, b, hs, e, f }); return;
      }
      case 'with': {
        this.i++; const it: { e: Node; v: Node | null }[] = [], p = this.k === '(' && this.withParens(); if (p) this.i++;
        do { if (p && this.k === ')') break; const e = this.expr(); let v = null; if (this.at('as')) { v = this.bin(1); this.tgt(v) } it.push({ e, v }) } while (this.at(',')); if (p) this.need(')');
        out.push(it.reduceRight<Node[]>((b, x) => [{ t: 'With', line, e: x.e, v: x.v, b }], this.block('with'))[0]); return;
      }
      case 'async': case 'await': this.err(`"${this.k}" is not supported here yet.`);
      case 'NAME': if (this.isMatch()) this.match(out); else this.simple(out); return;
      case 'elif': case 'else': case 'except': case 'finally': this.err(`This "${this.k}" does not line up with a block above it.`);
      default: this.simple(out);
    }
  }
  /** with (a as x, b as y): the bracket belongs to "with" only if the line ends right after it closes and there is an "as" or a comma inside. */
  withParens() { let d = 0, j = this.i, as = false; for (; ; j++) { const k = this.T[j].k; if (k === 'EOF' || k === 'NL') return false; if ('([{'.includes(k)) d++; else if (')]}'.includes(k) && !--d) return as && this.T[j + 1].k === ':'; else if (d === 1 && k === 'as') as = true } }
  /** "match" is only a keyword when the line ends in ":" and the block below starts with "case". */
  isMatch() { const T = this.T; let j = this.i; if (T[j].v !== 'match' || ['=', '.', ',', ':', 'NL', ')'].includes(T[j + 1].k)) return false; while (T[j].k !== 'NL' && T[j].k !== 'EOF') j++; return T[j - 1].k === ':' && T[j + 1]?.k === 'INDENT' && T[j + 2].v === 'case' }
  /** match becomes plain if tests on a hidden variable, so the rest of the language does not need to know about it. */
  match(out: Node[]) {
    const line = this.line; this.i++; const x: Node = { t: 'Name', line, n: '.m' + this.m++ }, arms: { c: Node; b: Node[]; line: number }[] = [];
    out.push({ t: 'Assign', line, ts: [x], e: this.exprs() }); this.need(':', ' after match'); this.need('NL'); this.need('INDENT');
    while (this.k !== 'DEDENT' && this.k !== 'EOF') {
      const l = this.line; if (this.T[this.i].v !== 'case') this.err('Only "case" blocks belong inside match.'); this.i++;
      let c = this.patTop()(x); if (this.at('if')) c = { t: 'Bool', line: l, op: 'and', a: c, b: this.named() }; arms.push({ c, line: l, b: this.block('case') });
    }
    this.at('DEDENT'); out.push(arms.reduceRight<Node[] | null>((e, a) => [{ t: 'If', line: a.line, c: a.c, b: a.b, e }], null)![0]);
  }
  m = 0;
  patTop(): Pat { const line = this.line, p = this.patAs(); return this.k === ',' || p.star !== undefined ? this.patSeq(line, p, ':') : p }
  patAs(): Pat { let p = this.patOne(); while (this.at('|')) { const a = p, b = this.patOne(), line = this.line; p = v => ({ t: 'Bool', line, op: 'or', a: a(v), b: b(v) }) } if (this.at('as')) { const a = p, line = this.line, n = this.need('NAME').v; p = v => ({ t: 'Bool', line, op: 'and', a: a(v), b: { t: 'Bind', line, n, e: v } }) } return p }
  patSeq(line: number, first: Pat | null, end: string): Pat {
    const ps = first ? [first] : []; if (!first || this.at(',')) while (this.k !== end && this.k !== 'if') { ps.push(this.patAs()); if (!this.at(',')) break }
    const star = ps.findIndex(p => p.star !== undefined); return this.patCall(line, '.seq', [{ t: 'Int', line, v: ps.length }, { t: 'Int', line, v: star }], ps);
  }
  /** Asks a hidden helper to take the value apart (a tuple of parts, or None), then tests each part. */
  patCall(line: number, f: string, args: Node[], ps: Pat[]): Pat {
    const n = '.m' + this.m++; return v => ps.reduce<Node>((a, p, i) => ({ t: 'Bool', line, op: 'and', a, b: p({ t: 'Index', line, e: { t: 'Name', line, n }, ix: { t: 'Int', line, v: i } }) }),
      { t: 'Cmp', line, a: { t: 'Walrus', line, n, e: { t: 'Call', line, f: { t: 'Name', line, n: f }, args: [v, ...args], kw: [], star: false } }, ops: ['is not'], v: [{ t: 'Const', line, v: null }] });
  }
  patOne(): Pat {
    const line = this.line, k = this.k, is = (e: Node, op = '=='): Pat => v => ({ t: 'Cmp', line, a: v, ops: [op], v: [e] }), bind = (n: string): Pat => v => n === '_' ? { t: 'Const', line, v: true } : { t: 'Bind', line, n, e: v };
    if (k === 'True' || k === 'False' || k === 'None') return is(this.atom(), 'is'); if (k === 'INT' || k === 'FLT' || k === 'STR') return is(this.atom()); if (k === '-') return is(this.unary());
    if (this.at('*')) return Object.assign(bind(this.need('NAME').v), { star: true });
    if (this.at('[')) { const p = this.patSeq(line, null, ']'); this.need(']'); return p }
    if (this.at('(')) { if (this.at(')')) return this.patSeq(line, null, this.k); const a = this.patAs(), p = this.k === ',' || a.star ? this.patSeq(line, a, ')') : a; this.need(')'); return p }
    if (this.at('{')) {
      const ks: Node[] = [], ps: Pat[] = []; let rest = false; while (this.k !== '}') { if (this.at('**')) { rest = true; ps.push(bind(this.need('NAME').v)) } else { ks.push(this.k === 'NAME' ? this.dotted() : this.unary()); this.need(':'); ps.push(this.patAs()) } if (!this.at(',')) break } this.need('}');
      return this.patCall(line, '.map', [{ t: 'Tuple', line, v: ks }, { t: 'Const', line, v: rest }], ps);
    }
    if (k !== 'NAME') return this.err(`I do not understand this pattern: ${this.show()}.`);
    const e = this.dotted(); if (!this.at('(')) return e.t === 'Name' ? bind(e.n) : is(e);
    const ps: Pat[] = [], ks: Node[] = []; while (this.k !== ')') { if (this.k === 'NAME' && this.T[this.i + 1].k === '=') { ks.push({ t: 'Str', line, v: this.need('NAME').v }); this.i++ } else if (ks.length) this.err('Plain patterns must come before named ones.'); ps.push(this.patAs()); if (!this.at(',')) break } this.need(')');
    return this.patCall(line, '.cls', [e, { t: 'Int', line, v: ps.length - ks.length }, { t: 'Tuple', line, v: ks }], ps);
  }
  dotted(): Node { const line = this.line; let e: Node = { t: 'Name', line, n: this.need('NAME').v }; while (this.at('.')) e = { t: 'Attr', line, e, n: this.need('NAME').v }; return e }
  elifs(): Node[] | null {
    if (this.k === 'elif') { const line = this.line; this.i++; const c = this.named(), b = this.block('elif'); return [{ t: 'If', line, c, b, e: this.elifs() }] }
    return this.at('else') ? this.block('else') : null;
  }
  simple(out: Node[]) {
    do { if (this.k === 'NL') break; out.push(this.small()) } while (this.at(';'));
    if (this.k === 'EOF') return;
    if (this.k === '=') this.err('Only one thing can be assigned here. Did you mean "=="?');
    if (!this.at('NL')) this.err(`I did not expect ${this.show()} here.`);
  }
  small(): Node {
    const line = this.line;
    switch (this.k) {
      case 'pass': this.i++; return { t: 'Pass', line };
      case 'break': this.i++; return { t: 'Break', line };
      case 'continue': this.i++; return { t: 'Continue', line };
      case 'return': this.i++; return { t: 'Return', line, v: this.k === 'NL' || this.k === ';' ? null : this.exprs() };
      case 'raise': { this.i++; const v = this.k === 'NL' ? null : this.expr(); const from = this.at('from') ? this.expr() : null; return { t: 'Raise', line, v, from } }
      case 'assert': { this.i++; const c = this.expr(); return { t: 'Assert', line, c, m: this.at(',') ? this.expr() : null } }
      case 'global': case 'nonlocal': { const t = this.k === 'global' ? 'Global' : 'Nonlocal'; this.i++; const n = [this.need('NAME').v]; while (this.at(',')) n.push(this.need('NAME').v); return { t, line, n } }
      case 'del': { this.i++; const v: Node[] = [], add = (n: Node): void => { if (n.t === 'Tuple' || n.t === 'List') n.v.forEach(add); else if (n.t === 'Name' || n.t === 'Attr' || n.t === 'Index') v.push(n); else this.err('You cannot delete this.', n.line) }; do add(this.expr()); while (this.at(',')); return { t: 'Del', line, v } }
      case 'import': { this.i++; const ms: [string, string][] = []; do { const m = this.mod(); ms.push([m, this.at('as') ? this.need('NAME').v : m]) } while (this.at(',')); return { t: 'Import', line, ms } }
      case 'from': {
        this.i++; const m = this.mod(); this.need('import'); const n: [string, string][] = [];
        if (this.at('*')) return { t: 'From', line, m, n: null };
        const p = this.at('('); do { const a = this.need('NAME').v; n.push([a, this.at('as') ? this.need('NAME').v : a]) } while (this.at(',') && this.k !== ')'); if (p) this.need(')');
        return { t: 'From', line, m, n };
      }
    }
    const v = this.exprs();
    if (AUG.has(this.k)) { const op = this.k.slice(0, -1); this.i++; this.tgt(v, true); return { t: 'Aug', line, v, op, e: this.exprs() } }
    if (this.k === ':' && ['Name', 'Attr', 'Index'].includes(v.t)) { this.i++; const h = this.expr(), hn = h.t === 'Index' ? h.e : h, ann = v.t === 'Name' && hn.n !== 'ClassVar' ? v.n : null; return this.at('=') ? { t: 'Assign', line, ts: [v], e: this.exprs(), ann } : { t: 'Pass', line, ann } }
    if (this.k === '=') { const ts = [v]; let e!: Node; while (this.at('=')) { e = this.exprs(); ts.push(e) } ts.pop(); ts.forEach(x => this.tgt(x)); return { t: 'Assign', line, ts, e } }
    return { t: 'Expr', line, e: v };
  }
  tgt(n: Node, aug = false) {
    if (n.t === 'Name' || n.t === 'Attr' || n.t === 'Index') return;
    if (!aug && (n.t === 'Tuple' || n.t === 'List')) { n.v.forEach((x: Node) => this.tgt(x.t === 'Star' ? x.e : x)); return }
    this.err(n.t === 'Call' ? 'You cannot assign to a function call. Did you mean "=="?' : 'You cannot assign to this.', n.line);
  }
  mod(): string { let m = this.need('NAME').v; while (this.at('.')) m += '.' + this.need('NAME').v; return m }
  params(end: string) {
    type A = { n: string; d: Node | null }; const ps: A[] = [], ko: A[] = []; let star: string | null = null, dstar: string | null = null, named = false; const hint = () => { if (end === ')' && this.at(':')) this.expr() };
    while (this.k !== end) {
      if (dstar) this.err('Nothing can come after **' + dstar + '.');
      if (this.at('**')) { dstar = this.need('NAME').v; hint() }
      else if (this.at('*')) { if (named) this.err('Only one * is allowed in a parameter list.'); named = true; if (this.k !== ',') { star = this.need('NAME').v; hint() } }
      else if (!this.at('/')) { const n = this.need('NAME', ' for the parameter').v; if ([...ps, ...ko].some(p => p.n === n)) this.err(`The parameter ${n} is there twice.`); hint(); const d = this.at('=') ? this.expr() : null; if (!d && !named && ps.some(p => p.d)) this.err('A parameter with a default must come after the ones without.'); (named ? ko : ps).push({ n, d }) }
      if (!this.at(',')) break;
    }
    return { ps, ko, star, dstar };
  }
  def(deco: Node[]): Node { const line = this.line; this.need('def'); const n = this.need('NAME', ' for the function').v; this.need('('); const p = this.params(')'); this.need(')'); if (this.at('->')) this.expr(); return { t: 'Def', line, n, ...p, b: this.block('def'), deco } }
  cls(deco: Node[]): Node {
    const line = this.line; this.need('class'); const n = this.need('NAME').v, bases: Node[] = [];
    if (this.at('(')) { while (this.k !== ')') { if (this.k === 'NAME' && this.T[this.i + 1].k === '=') { if (this.T[this.i].v !== 'metaclass') this.err('Only base classes can go here.'); this.i += 2 } bases.push(this.expr()); if (!this.at(',')) break } this.need(')') }
    return { t: 'Class', line, n, bases, b: this.block('class'), deco };
  }

  targets(): Node { const line = this.line, v = [this.star(true)]; let c = false; while (this.at(',')) { c = true; if (this.k === 'in') break; v.push(this.star(true)) } const r = c ? { t: 'Tuple', line, v } : v[0]; this.tgt(r); return r }
  star(t = false): Node { const line = this.line; if (this.at('*')) return { t: 'Star', line, e: this.bin(1) }; return t ? this.bin(1) : this.named() }
  exprs(): Node { const line = this.line; if (this.k === 'yield') return this.yld(); const v = [this.star()]; let c = false; while (this.at(',')) { c = true; if (['NL', '=', ')', ']', '}', ':', 'EOF', ';'].includes(this.k)) break; v.push(this.star()) } return c ? { t: 'Tuple', line, v } : v[0] }
  yld(): Node { const line = this.line; this.need('yield'); if (this.at('from')) return { t: 'YieldFrom', line, e: this.expr() }; return { t: 'Yield', line, e: this.k === 'NL' || this.k === ')' ? null : this.exprs() } }
  named(): Node { const line = this.line, e = this.expr(); if (this.k === ':=') { if (e.t !== 'Name') this.err('":=" needs a plain name on its left.'); this.i++; return { t: 'Walrus', line, n: e.n, e: this.expr() } } return e }
  expr(): Node {
    const line = this.line;
    if (this.at('lambda')) { const p = this.params(':'); this.need(':'); return { t: 'Lambda', line, ...p, n: '<lambda>', b: [{ t: 'Return', line, v: this.expr() }], deco: [] } }
    const a = this.or();
    if (this.at('if')) { const c = this.or(); if (!this.at('else')) this.err('A one-line if needs an "else" part.'); return { t: 'Cond', line, c, a, b: this.expr() } }
    return a;
  }
  or(): Node { let a = this.and(); while (this.k === 'or') { const line = this.line; this.i++; a = { t: 'Bool', line, op: 'or', a, b: this.and() } } return a }
  and(): Node { let a = this.not(); while (this.k === 'and') { const line = this.line; this.i++; a = { t: 'Bool', line, op: 'and', a, b: this.not() } } return a }
  not(): Node { const line = this.line; return this.at('not') ? { t: 'Not', line, e: this.not() } : this.cmp() }
  cmp(): Node {
    const line = this.line, a = this.bin(1), ops: string[] = [], v: Node[] = [];
    for (; ;) {
      let op = this.k;
      if (op === 'not' && this.T[this.i + 1].k === 'in') { this.i += 2; op = 'not in' }
      else if (op === 'is') { this.i++; op = this.at('not') ? 'is not' : 'is' }
      else if (['<', '>', '<=', '>=', '==', '!=', 'in'].includes(op)) this.i++;
      else break;
      ops.push(op); v.push(this.bin(1));
    }
    return ops.length ? { t: 'Cmp', line, a, ops, v } : a;
  }
  bin(p: number): Node { let a = this.unary(); for (; ;) { const op = this.k, q = BINP[op]; if (!q || q < p) return a; const line = this.line; this.i++; a = { t: 'Bin', line, op, a, b: this.bin(q + 1) } } }
  unary(): Node { const line = this.line; for (const op of ['-', '+', '~']) if (this.at(op)) return { t: 'Un', line, op, e: this.unary() }; const a = this.post(); if (this.at('**')) return { t: 'Bin', line, op: '**', a, b: this.unary() }; return a }
  post(): Node {
    let a = this.atom();
    for (; ;) {
      const line = this.line;
      if (this.at('.')) a = { t: 'Attr', line, e: a, n: this.need('NAME', ' after the dot').v };
      else if (this.at('(')) {
        const args: Node[] = [], kw: [string, Node][] = []; let star = false;
        while (this.k !== ')') {
          if (this.at('**')) kw.push(['**', this.expr()]);
          else if (this.k === 'NAME' && this.T[this.i + 1].k === '=') { const n = this.need('NAME').v; this.i++; kw.push([n, this.expr()]) }
          else { const e = this.star(); if (e.t === 'Star') star = true; if (kw.length) this.err('Plain arguments must come before named ones.'); args.push(this.k === 'for' ? this.comp('Gen', e, null, line) : e) }
          if (!this.at(',')) break;
        }
        if (this.k !== ')') this.err(this.k === 'NL' || this.k === 'EOF' || this.k === ':' ? 'A "(" on this line is never closed.' : `Expected "," or ")" but found ${this.show()}.`, line); this.i++;
        a = { t: 'Call', line, f: a, args, kw, star };
      } else if (this.at('[')) {
        const one = (): Node => { const l = this.line; let lo = null, hi = null, st = null; if (this.k !== ':') { lo = this.named(); if (this.k !== ':') return lo } this.need(':'); if (this.k !== ':' && this.k !== ']') hi = this.expr(); if (this.at(':') && this.k !== ']') st = this.expr(); return { t: 'Slice', line: l, lo, hi, st } };
        let ix = one(); if (this.k === ',') { const v = [ix]; while (this.at(',')) if (this.k !== ']') v.push(one()); ix = { t: 'Tuple', line, v } }
        this.need(']'); a = { t: 'Index', line, e: a, ix };
      } else return a;
    }
  }
  comp(kind: string, e: Node, v: Node | null, line: number): Node {
    const cl: any[] = [];
    while (this.k === 'for' || this.k === 'if') { if (this.at('for')) { const t = this.targets(); this.need('in'); cl.push({ v: t, it: this.or() }) } else { this.i++; cl.push({ c: this.or() }) } }
    return { t: 'Comp', line, kind, e: v ? { t: 'Tuple', line, v: [e, v] } : e, cl };
  }
  atom(): Node {
    const tk = this.T[this.i], line = tk.line; this.i++;
    switch (tk.k) {
      case 'INT': return { t: 'Int', line, v: tk.v };
      case 'FLT': return { t: 'Flt', line, v: tk.v };
      case 'True': case 'False': return { t: 'Const', line, v: tk.k === 'True' };
      case 'None': return { t: 'Const', line, v: null };
      case 'NAME': return { t: 'Name', line, n: tk.v };
      case '...': return { t: 'Name', line, n: 'Ellipsis' };
      case 'STR': { const ps: Node[] = []; this.i--; while (this.k === 'STR') { const s = this.T[this.i++]; ps.push(s.pre!.includes('f') ? fstr(s.v, line) : { t: 'Str', line, v: s.v }) } return ps.length === 1 ? ps[0] : ps.every(p => p.t === 'Str') ? { t: 'Str', line, v: ps.map(p => p.v).join('') } : { t: 'FStr', line, v: ps.flatMap(p => p.t === 'Str' ? [p] : p.v) } }
      case '(': { if (this.at(')')) return { t: 'Tuple', line, v: [] }; if (this.k === 'yield') { const y = this.yld(); this.need(')'); return y } const e = this.exprs(); const r = this.k === 'for' ? this.comp('Gen', e, null, line) : e; if (!this.at(')')) this.err('A "(" on this line is never closed.', line); return r }
      case '[': { if (this.at(']')) return { t: 'List', line, v: [] }; const a = this.star(); if (this.k === 'for') { const c = this.comp('List', a, null, line); this.need(']'); return c } const v = [a]; while (this.at(',')) { if (this.k === ']') break; v.push(this.star()) } if (!this.at(']')) this.err('A "[" on this line is never closed.', line); return { t: 'List', line, v } }
      case '{': {
        if (this.at('}')) return { t: 'Dict', line, v: [] };
        const all = this.k === '**', two = (): Node[] => { const l = this.line; if (this.at('**')) return [{ t: 'Spread2', line: l, e: this.bin(1) }]; const k = this.expr(); this.need(':'); return [k, this.expr()] };
        if (all) { const v = two(); while (this.at(',')) { if (this.k === '}') break; v.push(...two()) } if (!this.at('}')) this.err('A "{" on this line is never closed.', line); return { t: 'Dict', line, v } }
        const a = this.star();
        if (this.at(':')) { const b = this.expr(); if (this.k === 'for') { const c = this.comp('Dict', a, b, line); this.need('}'); return c } const v = [a, b]; while (this.at(',')) { if (this.k === '}') break; v.push(...two()) } if (!this.at('}')) this.err('A "{" on this line is never closed.', line); return { t: 'Dict', line, v } }
        if (this.k === 'for') { const c = this.comp('Set', a, null, line); this.need('}'); return c }
        const v = [a]; while (this.at(',')) { if (this.k === '}') break; v.push(this.star()) } if (!this.at('}')) this.err('A "{" on this line is never closed.', line); return { t: 'Set', line, v };
      }
    }
    this.i--; return this.err(tk.k === 'NL' || tk.k === 'EOF' ? 'This line stops too early.' : `I did not expect ${this.show()} here.`);
  }
}
function fstr(s: string, line: number): Node {
  const v: Node[] = []; let i = 0, b = '';
  const flush = () => { if (b) v.push({ t: 'Str', line, v: b }); b = '' };
  while (i < s.length) {
    if (s[i] === '{' && s[i + 1] === '{') { b += '{'; i += 2; continue } if (s[i] === '}') { b += '}'; i += s[i + 1] === '}' ? 2 : 1; continue }
    if (s[i] !== '{') { b += s[i++]; continue }
    let d = 0, j = i + 1, q = ''; for (; j < s.length; j++) { const c = s[j]; if (q) { if (c === q) q = ''; continue } if (c === '"' || c === "'") { q = c; continue } if ('([{'.includes(c)) d++; else if (d && ')]}'.includes(c)) d--; else if (!d && (c === '}' || c === ':' || (c === '!' && s[j + 1] !== '='))) break }
    let ex = s.slice(i + 1, j), conv = '', spec: Node | null = null;
    if (s[j] === '!') { conv = s[j + 1]; j += 2 }
    if (s[j] === ':') { let e = j + 1, dd = 0; while (e < s.length && (dd || s[e] !== '}')) { if (s[e] === '{') dd++; if (s[e] === '}') dd--; e++ } spec = fstr(s.slice(j + 1, e), line); j = e }
    if (s[j] !== '}') throw new SyntaxErr('A "{" inside this f-string is never closed.', line);
    if (/[^=!<>]=\s*$/.test(ex)) { b += ex; ex = ex.replace(/=\s*$/, ''); if (!conv && !spec) conv = 'r' }
    flush(); if (!ex.trim()) throw new SyntaxErr('Empty {} inside an f-string.', line);
    const p = new P(tokenize(ex.trim(), line, true)); const e = p.exprs(); if (p.k !== 'EOF') p.err('I do not understand this f-string.');
    v.push({ t: 'Fmt', line, e, conv, spec }); i = j + 1;
  }
  flush(); return { t: 'FStr', line, v };
}
export const parse = (src: string): Node[] => new P(tokenize(src)).module();
