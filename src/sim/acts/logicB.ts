import { Dict, List, Native, PSet, Tuple, VM, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { Host, NAMES, int, shuffle } from '../kit.ts';

// ---- the machine of all four nights: 16-bit words, eight registers, r0 is always 0 ----
const OPS = ['halt', 'add', 'sub', 'and', 'less', 'shr', 'addi', 'load', 'save', 'beq', 'bne', 'jump', 'out'];
const [HALT, ADD, SUB, AND, LESS, SHR, ADDI, LOAD, SAVE, BEQ, BNE, JUMP, OUT] = OPS.map((_, i) => i);
/** One step of a program. at: its address, n: the third register or the number in the word. */
type Step = { at: number; op: number; d: number; a: number; n: number };
/** The machine as a program sees it. */
type Mach = { pc: number; r: number[]; mem: number[]; tape: number[] };
const U = (x: number) => x & 0xffff, low = (n: number, b: number) => n << 32 - b >> 32 - b;
const decode = (w: number, at = 0): Step => { const op = w >> 12; return { at, op, d: op === JUMP ? 0 : w >> 9 & 7, a: op === JUMP ? 0 : w >> 6 & 7, n: op === JUMP ? low(w, 12) : op >= ADD && op <= LESS ? w & 7 : low(w, 6) } };
const encode = (op: number, d = 0, a = 0, n = 0) => op === JUMP ? op << 12 | n & 4095 : op << 12 | d << 9 | a << 6 | n & 63;
const show = (s: Step) => { const n = OPS[s.op]; return n === undefined ? `number ${s.op}` : s.op === HALT ? n : s.op === JUMP ? `jump ${s.n}` : s.op === OUT ? `out r${s.d}` : s.op === SHR ? `shr r${s.d} r${s.a}` : `${n} r${s.d} r${s.a} ${s.op <= LESS ? 'r' : ''}${s.n}` };
const gives = (s: Step) => s.op >= ADD && s.op <= LOAD, asks = (s: Step) => s.op >= ADD && s.op <= LESS ? [s.a, s.n] : s.op === SHR || s.op === ADDI || s.op === LOAD ? [s.a] : s.op === SAVE || s.op === BEQ || s.op === BNE ? [s.d, s.a] : s.op === OUT ? [s.d] : [];
/** Does one step for real. Gives true when a branch or a jump was followed. */
const exec = (m: Mach, s: Step): boolean => {
  const { r, mem } = m, x = r[s.a], y = r[s.n & 7], D = r[s.d]; let v = 0, go = false; m.pc = s.at + 1;
  if (s.op === ADD) v = x + y; else if (s.op === SUB) v = x - y; else if (s.op === AND) v = x & y; else if (s.op === LESS) v = +(x < y); else if (s.op === SHR) v = x >> 1; else if (s.op === ADDI) v = x + s.n; else if (s.op === LOAD) v = mem[U(x + s.n)] ?? 0; else if (s.op === SAVE) mem[U(x + s.n)] = D; else if (s.op === BEQ || s.op === BNE) go = (D === x) === (s.op === BEQ); else if (s.op === JUMP) go = true; else if (s.op === OUT) m.tape.push(D); else m.pc = s.at;
  if (go) m.pc = s.at + 1 + s.n; if (gives(s) && s.d) r[s.d] = U(v); return go;
};
/** Our own small assembler, for the programs the game brings along: near labels only, and bare numbers stay numbers. */
const asm = (lines: (string | number)[]): number[] => { const at = new Map<string, number>(); let n = 0; for (const l of lines) if (typeof l === 'string' && l.endsWith(':')) at.set(l.slice(0, -1), n); else n++; n = 0; return lines.flatMap(l => { if (typeof l === 'number') { n++; return [l] } if (l.endsWith(':')) return []; const p = l.split(' '), op = OPS.indexOf(p[0]), f = p.slice(1).map(t => at.has(t) ? at.get(t)! - n - 1 : +t.replace('r', '')); n++; return [op === JUMP ? encode(op, 0, 0, f[0]) : encode(op, ...f as [])] }) };

// ---- the rolls: small real programs with their numbers at the front ----
type Rnd = () => number;
const upto = (rnd: Rnd, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)), L = (s: string) => s.split('; ');
const withData = (data: number[], s: string) => ['jump start', ...data, 'start:', ...L(s)];
const row = (rnd: Rnd, n: number, hi: number) => Array.from({ length: n }, () => upto(rnd, 1, hi));
const ROLL: Record<string, (rnd: Rnd) => (string | number)[]> = {
  sums: q => L(`addi r1 r0 ${upto(q, 5, 31)}; addi r2 r0 ${upto(q, 1, 31)}; add r3 r1 r2; out r3; sub r4 r3 r2; add r4 r4 r4; out r4; and r5 r4 r1; out r5; less r6 r1 r2; out r6; shr r7 r3; addi r7 r7 ${upto(q, -9, 9)}; out r7; halt`),
  mixed: q => L(`addi r1 r0 ${upto(q, 5, 31)}; add r1 r1 r1; add r1 r1 r1; addi r2 r1 ${upto(q, -30, 30)}; out r1; sub r3 r1 r2; less r4 r2 r1; shr r5 r2; and r6 r5 r1; out r3; out r4; out r5; add r7 r6 r2; out r7; halt`),
  down: q => L(`addi r1 r0 ${upto(q, 12, 24)}; loop:; add r2 r2 r1; addi r1 r1 -1; bne r1 r0 loop; out r2; halt`),
  total: q => { const n = upto(q, 12, 24); return withData(row(q, n, 900), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; add r4 r4 r3; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 loop; out r4; halt`) },
  most: q => { const n = upto(q, 12, 24); return withData(row(q, n, 900), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; less r5 r4 r3; beq r5 r0 skip; add r4 r3 r0; skip:; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 loop; out r4; halt`) },
  times: q => withData(row(q, 2, 200), 'load r1 r0 1; load r2 r0 2; addi r5 r0 1; loop:; and r4 r2 r5; beq r4 r0 skip; add r3 r3 r1; skip:; add r1 r1 r1; shr r2 r2; bne r2 r0 loop; out r3; halt'),
  gcd: q => { const g = upto(q, 2, 40); return withData([g * upto(q, 5, 15), g * upto(q, 5, 15)], 'load r1 r0 1; load r2 r0 2; loop:; beq r1 r2 done; less r3 r1 r2; bne r3 r0 other; sub r1 r1 r2; jump loop; other:; sub r2 r2 r1; jump loop; done:; out r1; halt') },
  chain: q => withData([upto(q, 1, 9), upto(q, 1, 9), ...Array(16).fill(0)], `addi r1 r0 1; addi r2 r0 ${upto(q, 8, 15)}; loop:; load r3 r1 0; load r4 r1 1; add r5 r3 r4; save r5 r1 2; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 loop; load r6 r1 1; out r6; halt`),
  turn: q => { const n = upto(q, 8, 14); return withData(row(q, n, 900), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; load r4 r2 0; save r4 r1 0; save r3 r2 0; addi r1 r1 1; addi r2 r2 -1; less r5 r1 r2; bne r5 r0 loop; load r6 r0 1; out r6; load r6 r0 ${n}; out r6; halt`) },
  // Most of the numbers are 0, so the branch that jumps forward is nearly always followed.
  rare: q => { const n = upto(q, 20, 28); return withData(Array.from({ length: n }, () => q() < .14 ? upto(q, 1, 900) : 0), `addi r7 r0 3; again:; addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; addi r1 r1 1; beq r3 r0 next; add r4 r4 r3; addi r5 r5 1; next:; addi r2 r2 -1; bne r2 r0 loop; addi r7 r7 -1; bne r7 r0 again; out r4; out r5; halt`) },
  // Nearly no number is too big, so the branch that jumps forward to the alarm is hardly ever followed.
  watch: q => { const n = upto(q, 18, 25); return withData([800, ...Array.from({ length: n }, () => q() < .06 ? 900 : upto(q, 1, 700))], `load r6 r0 1; addi r7 r0 3; again:; addi r1 r0 2; addi r2 r0 ${n}; loop:; load r3 r1 0; less r5 r6 r3; bne r5 r0 alarm; back:; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 loop; addi r7 r7 -1; bne r7 r0 again; out r4; halt; alarm:; addi r4 r4 1; jump back`) },
  // One register is made anew in every step.
  mark: q => { const n = upto(q, 14, 26); return withData(row(q, n, 900), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r5 r1 0; addi r1 r1 1; add r4 r3 r3; add r4 r4 r4; add r3 r3 r4; add r3 r3 r5; shr r6 r3; and r6 r6 r5; add r3 r3 r6; addi r2 r2 -1; bne r2 r0 loop; out r3; halt`) },
  // Asks for a later cell early, to wake the memory, and throws the answer into r0.
  wake: q => { const n = upto(q, 14, 24); return withData(row(q, n, 900), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; addi r1 r1 1; add r4 r4 r3; load r0 r1 3; addi r2 r2 -1; bne r2 r0 loop; out r4; halt`) },
  // A loop of three rounds inside a longer one.
  eight: q => { const n = upto(q, 8, 14); return withData(row(q, n, 400), `addi r1 r0 1; addi r2 r0 ${n}; loop:; load r3 r1 0; addi r4 r0 3; twice:; add r3 r3 r3; addi r4 r4 -1; bne r4 r0 twice; add r5 r5 r3; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 loop; out r5; halt`) },
  sort: q => { const n = upto(q, 5, 7); return withData(row(q, n, 900), `addi r7 r0 ${n - 1}; again:; addi r1 r0 1; add r2 r7 r0; pass:; load r3 r1 0; load r4 r1 1; less r5 r4 r3; beq r5 r0 fine; save r4 r1 0; save r3 r1 1; fine:; addi r1 r1 1; addi r2 r2 -1; bne r2 r0 pass; addi r7 r7 -1; bne r7 r0 again; load r1 r0 1; out r1; load r1 r0 ${n}; out r1; halt`) },
};
/** Every kind comes about equally often, in a mixed order. */
const deal = (r: Run, kinds: string[], n: number) => shuffle(Array.from({ length: n }, (_, i) => kinds[i % kinds.length]), r.rnd);
const roll = (r: Run, k: string) => ({ k, words: asm(ROLL[k](r.rnd)) });
const fresh = (words: number[]): Mach => ({ pc: 0, r: Array(8).fill(0), mem: words.slice(), tape: [] });
/** What really happens in a program, step by step. */
const trace = (m: Mach, code: (at: number) => number | undefined, most: number) => { const t: { s: Step; go: boolean }[] = []; while (t.length < most) { const w = code(m.pc); if (w === undefined) return { t, end: 'out' }; const s = decode(w, m.pc); t.push({ s, go: exec(m, s) }); if (s.op === HALT) return { t, end: 'halt' } } return { t, end: 'long' } };
const TICK = 60; // game ticks in one beat of the clock: enough for any thinking a control does
const beat = (r: Run) => { const w = r.world; w.clock += TICK; if (r.vm.now < w.clock) r.vm.sleep(w.clock - r.vm.now); else w.clock = r.vm.now };
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const some = (n: number, f: (i: number) => any) => Array.from({ length: n }, (_, i) => i).filter(f);
const items = (x: Val): Val[] | null => x instanceof List || x instanceof Tuple ? x.a : x instanceof PSet ? [...x.m.values()] : null;
/** Ends the roll on the machine. s: 1 right, 2 too slow, 3 wrong. brief: the same reason, short enough for the board. */
const close = (r: Run, s: number, why = '', brief = why) => { const w = r.world, p = w.cur; p.s = s; w.beats += p.beat; w.at++; if (s === 1) r.good++; else { if (s === 2) r.late++; else r.lost++; r.blame(why); w.why = brief } r.emit(s === 3 ? 'lost' : 'send', { road: p.id % 40, late: s === 2 }) };
/** A label that ends with the last thing that went wrong, so that nobody has to guess what the red means. */
const told = (w: any, a: string, b: string) => { const t = w.why ? `${a} Red: ${w.why}` : `${a} ${b}`; return t.length > 95 ? t.slice(0, 94).trimEnd() + '…' : t };
const ledger = (w: any) => { const a = w.rolls.slice(Math.max(0, w.at - 30), w.at + 1).filter((p: any) => p.beat); return { a, v: a.map((p: any) => Math.round(100 * p.beat / p.limit)), bad: some(a.length, i => a[i].s > 1) } };

// ---- small-mind: one bus, and lines that open the doors to it ----
const OUTS = ['pc_out', 'a_out', 'b_out', 'd_out', 'n_out', 'z_out', 'mem_out'], INS = ['mar_in', 'ir_in', 'x_in', 'z_in', 'd_in', 'pc_in', 'mem_in', 'tape_in'], SUMS = ['add', 'sub', 'and', 'less', 'shr'], TURN = ['pc_up', 'hold', 'next', 'stop'], LINES = new Set([...OUTS, ...INS, ...SUMS, ...TURN]);
/** Beats of a plain, correct control: two to fetch, then what the step needs. */
const plain = (s: Step, go: boolean) => 2 + (s.op === LOAD || s.op === SAVE ? 4 : s.op === JUMP ? 3 : s.op === BEQ || s.op === BNE ? go ? 5 : 3 : s.op === OUT || s.op === HALT ? 1 : 3);
type Mind = { id: number; k: string; m: Mach; truth: Mach; ir: number; x: number; z: number; mar: number; bus: number; step: number; beat: number; limit: number; waits: number[]; wait: number; s: number; log: string[]; old: string[]; last: string; oops: string };

// ---- words-to-numbers ----
/** One line of a program that becomes words. to: the item its label points at, or -1. */
type Item = { op: number; f: number[]; to: number; text: string };
type Sheet = { items: Item[]; lines: string[]; room: number; rounds: number };
const TAGS = 'again,done,skip,more,find,last,next,turn,open,shut,wait,left'.split(','), near = (n: number) => n >= -32 && n <= 31, isB = (op: number) => op === BEQ || op === BNE;
/** Where each item starts when the items in wide take two words. The last number is the length of the roll. */
const layout = (a: Item[], wide: Set<number>) => { const at = [0]; a.forEach((_, i) => at.push(at[i] + 1 + +wide.has(i))); return at };
const sheet = (rnd: Rnd, n: number, w: number): Sheet => {
  for (; ;) {
    const items: Item[] = [], tag = new Map<number, string>(), reg = () => Math.floor(rnd() * 8);
    for (let i = 0; i < n; i++) {
      const u = rnd(); let op = u < .26 && i > 2 ? u < .13 ? BEQ : BNE : u < .33 && i > 2 ? JUMP : upto(rnd, ADD, SAVE), to = -1; if (i === n - 1) op = HALT; else if (rnd() < .05) op = OUT;
      if (isB(op) || op === JUMP) {
        const v = rnd(), d = op === JUMP ? upto(rnd, 2, Math.min(n - 1, w < 2 ? 60 : 400)) : w < 2 || v < .4 ? upto(rnd, 2, 24) : v < .8 ? upto(rnd, 22, 32) : upto(rnd, 36, 260), up = !w || rnd() < .4;
        to = Math.max(0, Math.min(n - 1, up ? i + 1 - d : i + 1 + d)); if (to === i + 1) to = i; if (!tag.has(to)) tag.set(to, TAGS[Math.floor(rnd() * TAGS.length)] + (tag.size + 1));
      }
      const f = op === HALT ? [] : op === OUT ? [reg()] : op === SHR ? [reg(), reg()] : op === JUMP ? [] : op === BEQ || op === BNE ? [reg(), reg()] : [reg(), reg(), op <= LESS ? reg() : upto(rnd, -20, 20)];
      items.push({ op, f, to, text: '' });
    }
    const lines: string[] = []; items.forEach((x, i) => { x.text = [OPS[x.op], ...x.f.map((v, k) => k < 2 || x.op <= LESS ? 'r' + v : String(v)), ...x.to >= 0 ? [tag.get(x.to)!] : []].join(' '); if (tag.has(i)) lines.push(tag.get(i) + ':'); lines.push(x.text) });
    // The shortest roll: begin with one word for each line and widen only what does not reach. Widening one can push another out of reach.
    const wide = new Set<number>(); let rounds = 0; for (let more = true; more;) { more = false; const at = layout(items, wide), was = [...wide]; items.forEach((x, i) => { if (isB(x.op) && !wide.has(i) && !near(at[x.to] - at[i] - 1)) { wide.add(i); more = true } }); if (wide.size > was.length) rounds++ }
    if (w === 2 && rounds < 3) continue; const len = layout(items, wide)[n]; return { items, lines, room: len + 1 + Math.floor(len / 28), rounds };
  }
};
type Told = { id: number; used: number; room: number; s: number; late: number; far: number[]; red: number[]; two: number[]; win: string[]; hit: number };
/** What people wrote on the back of their rolls. A roll that is right shows it on the board. */
const NOTES = ['counts eggs but not the broken ones', 'my mother hates sums so this helps', 'how many nails are left in box nine', 'shares one cake among nine cousins', 'finds the heaviest fish every time', 'written in bed and tested nowhere', 'who borrowed my ladder last spring', 'tells me when to salt the road', 'for Orrin who will only say yes', 'do not run this twice on Sundays', 'adds the rent and then adds it again', 'sorts the spoons since nobody else will', 'guesses my age and is always rude', 'line twelve is a joke sorry', 'works if you hold the paper flat', 'two hours of work save one minute', 'counts sheep until one of us sleeps', 'the goat ate the first version', 'my brother says it cannot be done', 'how much paint for one blue boat', 'keeps score so that we stop fighting', 'the answer should be forty two herring', 'please wake me when it works', 'my first program and maybe my best'];
/** Reads the player's words the way the machine will, and says where the first one goes wrong. */
const inspect = (p: Sheet, a: number[]): { why: string; at: number; far: number[]; red: number[]; two: number[] } => {
  const at: number[] = [], wide = new Set<number>(), far: number[] = [], red: number[] = [], two: number[] = []; let k = 0;
  p.items.forEach((x, i) => { at.push(k); if (isB(x.op) && a[k] >> 12 === (x.op === BEQ ? BNE : BEQ)) { wide.add(i); k += 2 } else k++ }); at.push(k);
  let why = '', bad = -1; const no = (i: number, t: string) => { if (bad < 0) { bad = i; why = t } };
  for (let i = 0; i < p.items.length; i++) {
    const x = p.items[i], q = at[i], v = a[q]; if (v === undefined) { no(i, `the roll ends after ${a.length} words, before '${x.text}'`); break } const g = decode(v, q); let ok = g.op === x.op, land = -1;
    if (wide.has(i)) { const j = decode(a[q + 1] ?? 0, q + 1); ok = g.d === x.f[0] && g.a === x.f[1] && g.n === 1 && j.op === JUMP; land = q + 2 + j.n } else if (x.to >= 0) { ok = ok && (x.op === JUMP || g.d === x.f[0] && g.a === x.f[1]); land = q + 1 + g.n } else ok = v === encode(x.op, ...x.f as []);
    const go = x.to >= 0 ? at[x.to] : -1, miss = ok && x.to >= 0 && land !== go; if (isB(x.op)) { far.push(Math.abs(go - q - 1)); if (!ok || miss) red.push(far.length - 1); if (wide.has(i)) two.push(far.length - 1) }
    if (!ok) no(i, wide.has(i) ? `the two words at ${q} do not mean '${x.text}'` : `word ${q} should be '${x.text}', but it means '${show(g)}'`); else if (miss) no(i, `'${x.text}' at word ${q} lands on word ${land} instead of ${go}${isB(x.op) && !wide.has(i) && !near(go - q - 1) ? `. That is ${go - q - 1} words away, and a branch reaches only from -32 to 31` : ''}`);
  }
  if (bad < 0 && a.length > k) { bad = p.items.length - 1; why = `there are ${a.length - k} words after the last line` } return { why, at: bad, far, red, two };
};

// ---- four-at-once: four rooms, one step in each ----
/** s: null for a step that was fetched after a wrong guess and will be thrown away. */
type Room = { s: Step | null; go: boolean; miss: boolean; row: { from: number; v: number[]; name: string } } | null;
/** Two bits for each branch: 0 and 1 say no, 2 and 3 say yes. At first it trusts branches that go back. */
class Guess { m = new Map<number, number>(); at(s: Step) { return this.m.get(s.at) ?? (s.n < 0 ? 2 : 1) } yes(s: Step) { return this.at(s) > 1 } learn(s: Step, go: boolean) { this.m.set(s.at, go ? Math.min(3, this.at(s) + 1) : Math.max(0, this.at(s) - 1)) } }
/** Four rooms, one step in each: fetch, read, work, write. The steps are known already, so only the time is worked out here. */
class Pipe {
  t: { s: Step; go: boolean }[]; k = 0; rooms: [Room, Room, Room, Room] = [null, null, null, null]; beat = 0; idle = 0; thrown = 0; done = 0; rows: { from: number; v: number[]; name: string }[] = []; lost = false; seen: Room[] = [null, null, null, null];
  constructor(t: { s: Step; go: boolean }[]) { this.t = t }
  /** The step that comes into the fetch room now. */
  get coming() { return !this.lost && this.k < this.t.length ? this.t[this.k] : null }
  fetch(guess: boolean) { const c = this.coming; if (this.rooms[0] || !c && !this.lost) return; const miss = !!c && isB(c.s.op) && guess !== c.go, row = { from: this.beat, v: [] as number[], name: c ? show(c.s) : 'thrown away' }; keep(this.rows, row, 11); this.rooms[0] = { s: c?.s ?? null, go: !!c?.go, miss, row }; if (c) this.k++; if (miss) this.lost = true }
  /** The step that wants to go into the work room next, if it is a real one. */
  get asking() { return this.rooms[2]?.miss ? null : this.rooms[1]?.s ?? null }
  /** True when the last step has left. */
  get over() { return this.k >= this.t.length && this.rooms.every(x => !x) }
  /** One beat passes. Gives the branch that was settled in it. */
  tick(wait: boolean): { s: Step; go: boolean } | null {
    const [f, d, w, o] = this.seen = this.rooms, hit = w?.s && isB(w.s.op) ? { s: w.s, go: w.go } : null; this.beat++;
    [f, d, w, o].forEach((x, i) => x?.row.v.push(!x.s ? 5 : i === 1 && wait ? 3 : i === 2 ? 2 : i === 3 ? 4 : 1)); if (o?.s) this.done++; if (wait) this.idle++;
    if (w?.miss) { this.thrown += 2; this.lost = false; this.rooms = [null, null, null, w] } else if (wait) this.rooms = [f, d, null, w]; else this.rooms = [null, f, d, w]; return hit;
  }
}
/** Must this step wait one beat, because the number it needs is only now on its way out of the memory? */
const soon = (s: Step | null, w: Room) => !!s && !!w?.s && w.s.op === LOAD && w.s.d > 0 && asks(s).includes(w.s.d);
/** The best machine: hands results on, waits only for a load, and guesses with two bits. */
const ideal = (t: { s: Step; go: boolean }[], most = 1e6) => { const p = new Pipe(t), g = new Guess(); while (!p.over && p.beat < most) { p.fetch(!!p.coming && g.yes(p.coming.s)); const h = p.tick(soon(p.asking, p.rooms[2])); if (h) g.learn(h.s, h.go) } return p };
const stairs = (p: Pipe): number[] => { const W = 26, from = Math.max(0, p.beat - W), v = Array(W * 11).fill(0); p.rows.forEach((x, i) => x.v.forEach((c, j) => { const b = x.from + j - from; if (b >= 0 && b < W) v[i * W + b] = c })); return v };
type Run4 = { id: number; k: string; t: { s: Step; go: boolean }[]; hosts: Map<number, Host>; pipe: Pipe; beat: number; limit: number; s: number; guesses: [string, boolean][] };
const WAIT = 'wait';
// ---- the-silent-machine: the player's own programs, on the machine of the last three nights ----
type Kind = 'total' | 'heavy' | 'price' | 'bill';
type Job = { id: number; kind: Kind; h: Host; r: number[]; row: number[]; want: number; pipe: Pipe; guess: Guess; tape: number[]; end: string; beat: number; limit: number; s: number };
const SPACE = 40, FIRST = 100, WANTS = [0, 3, 3, 3, 3, 2, 3, 3, 3, 3, 3, 1, 1];
/** Reads a program the player wrote. Widens far branches by itself, as on the night with the rolls. */
const read = (x: Val): number[] | string => {
  const raw = typeof x === 'string' ? x.split('\n') : items(x)?.flatMap((l, i) => typeof l === 'string' ? l.split('\n') : raise('TypeError', `line ${i + 1} of the program is ${typeName(l)}, not a text`)); if (!raw) return raise('TypeError', `program() must return a list of lines, or one text with many lines, not ${x === null || x === undefined ? 'nothing' : typeName(x)}`);
  const a: Item[] = [], tag = new Map<string, number>(), goal: string[] = []; if (raw.length > 5000) return 'it has more than 5,000 lines';
  for (const l of raw) {
    const t = l.split('#')[0].trim(); if (!t) continue; const no = (why: string) => raise('ValueError', `in the line '${t.slice(0, 40)}': ${why}`); if (t.endsWith(':')) { const n = t.slice(0, -1).trim(); if (tag.has(n)) no('this label is already there'); tag.set(n, a.length); continue }
    const p = t.split(/[\s,]+/).filter(Boolean), op = OPS.indexOf(p[0]), k = WANTS[op], to = isB(op) || op === JUMP; if (p[0].endsWith(':')) no('a label stands alone on its line'); if (op < 0) no(`the machine has no step called '${p[0].slice(0, 20)}'`); if (p.length - 1 !== k) no(`${p[0]} needs ${k} thing${k === 1 ? '' : 's'} after it, not ${p.length - 1}`);
    const f = p.slice(1, to ? k : k + 1).map((v, i) => { if (i < 2 || op <= LESS) return /^r[0-7]$/.test(v) ? +v[1] : no(`'${v.slice(0, 20)}' is not a register. They are r0 to r7`); return /^[-+]?\d{1,6}$/.test(v) && near(+v) ? +v : no(`'${v.slice(0, 20)}' must be a whole number from -32 to 31`) }) as number[]; goal.push(to ? p[k] : ''); a.push({ op, f, to: -1, text: t });
  }
  if (!a.length) return 'it has no steps'; a.forEach((x, i) => { if (goal[i]) { const t = tag.get(goal[i]); if (t === undefined) raise('ValueError', `in the line '${x.text.slice(0, 40)}': there is no label ${goal[i].slice(0, 20)}:`); x.to = t! } });
  const wide = new Set<number>(); let at = layout(a, wide); for (let more = true; more;) { more = false; a.forEach((x, i) => { if (isB(x.op) && !wide.has(i) && !near(at[x.to] - at[i] - 1)) { wide.add(i); more = true } }); at = layout(a, wide) }
  if (at[a.length] > SPACE) return `it has ${at[a.length]} words, and the strip holds ${SPACE}`;
  return a.flatMap((x, i) => { const go = x.to < 0 ? 0 : at[x.to] - at[i] - 1; return x.op === JUMP ? [encode(JUMP, 0, 0, go)] : !isB(x.op) ? [encode(x.op, ...x.f as [])] : wide.has(i) ? [encode(x.op === BEQ ? BNE : BEQ, x.f[0], x.f[1], 1), encode(JUMP, 0, 0, go - 1)] : [encode(x.op, x.f[0], x.f[1], go)] });
};

export const logicB: Night[] = [
  {
    id: 'small-mind', place: 'office', storm: .3, words: ['Read right', 'Wrong or slow', 'Rolls to read'],
    title: 'A very small mind', job: 'Tell every part of the machine what to do in each beat', need: [1, .95, .95], sizes: ['6 rolls, only sums', '20 rolls, the memory is cold', '30 rolls, the memory is very cold'], par: 31058,
    brief: ['Your boards are in the machine now, and somebody has dusted the rest. It has eight number boxes, r0 to r7, a memory, and a sum box. One set of wires joins them all: the bus. It carries one number at a time. Only the mind is missing, the part that says who speaks and who listens. "Can it be done in one evening?" you ask. "Yes," says Orrin, and goes to make tea.', 'You are the mind. In every beat of the clock, control(word, beat, zero, ready) returns the lines to raise. A line that ends in _out puts a number on the bus, and only one of them may do so in a beat. A line that ends in _in takes the number from the bus when the beat is over. Several may listen. The beat number goes up by itself, until you raise next: then the word is done and beat 0 begins.', 'A word is a number of 16 bits. The top four say what to do. Then come three bits for d, three for a, and six for n. The machine cuts d, a, b and n out of the word by itself. A roll is a list of such words, and it lies in the same memory as its numbers. The counter pc says which word is next.', 'The memory is old. After mar_in it looks for the cell, and that can take one beat or many. ready tells you when the number is there. In warm weather it always is. Orrin counts the beats of each roll, and he does not wait for ever.'], calls: [
      ['control(word, beat, zero, ready)', 'you write this', 'Called once in every beat. word is the number in ir. beat counts from 0. zero is True when z holds 0. ready is True when the memory has found the cell. Return a list or a set of line names'],
      ['ADD, SUB, AND, LESS', 'part of a word', 'The numbers 1 to 4. They set d to a + b, a - b, a & b, and to 1 if a < b or else 0. SHR sets d to a moved right by one bit'],
      ['ADDI, LOAD, SAVE', 'part of a word', 'ADDI sets d to a + n. LOAD sets d to the memory cell a + n. SAVE writes d into the memory cell a + n'],
      ['BEQ, BNE, JUMP', 'part of a word', 'BEQ adds n to the counter if d equals a. BNE does it if they differ. JUMP always does it. n counts from the word after this one'],
      ['OUT, HALT', 'part of a word', 'OUT prints d on the tape. HALT ends the roll'],
      ['pc_out, a_out, b_out, d_out, n_out, z_out, mem_out', 'part of a beat', 'Put this number on the bus: the counter, a register, the n in the word, the result z, or the memory cell'],
      ['mar_in, ir_in, x_in, d_in, pc_in, mem_in, tape_in', 'part of a beat', 'Take the number from the bus: into the address box, the word box ir, the left side x of the sum box, register d, the counter, the memory cell, or onto the tape'],
      ['add, sub, and, less, shr with z_in', 'part of a beat', 'The sum box works on x and the number on the bus, and z_in keeps the result in z'],
      ['pc_up, hold, next, stop', 'part of a beat', 'Counter up by one. Stay on the same beat number. Start with beat 0 again. End the roll, for HALT only'],
    ],
    driver: 'while _open():\n    _load()\n    while _on():\n        _raise(control(_word(), _beat(), _zero(), _ready()))\n',
    start: `# The sums already work. The other words do nothing yet.
SUMS = {ADD: 'add', SUB: 'sub', AND: 'and', LESS: 'less', SHR: 'shr', ADDI: 'add'}

def control(word, beat, zero, ready):
    op = word >> 12
    if beat == 0:
        return ['pc_out', 'mar_in']
    if beat == 1:
        return ['mem_out', 'ir_in']
    if beat == 2:
        return ['pc_up']
    if op == HALT:
        return ['stop']
    if op == OUT:
        return ['d_out', 'tape_in', 'next']
    if op not in SUMS:
        return ['next']
    if beat == 3:
        return ['a_out', 'x_in']
    if beat == 4:
        return ['n_out' if op == ADDI else 'b_out', SUMS[op], 'z_in']
    return ['z_out', 'd_in', 'next']
`,
    setup(r, w) {
      const kinds = [['sums', 'mixed'], ['total', 'chain', 'down', 'gcd', 'turn', 'most'], ['total', 'most', 'times', 'gcd', 'chain', 'turn', 'mark', 'watch', 'eight', 'sort']][w], n = [6, 20, 30][w], order = deal(r, kinds, n);
      const rolls: Mind[] = Array.from({ length: n }, (_, id) => {
        const p = roll(r, order[id]), t = trace(fresh(p.words), at => p.words[at], 5000).t, waits: number[] = []; let ref = 0;
        for (const { s, go } of t) { const k = 1 + +(s.op === LOAD || s.op === SAVE); ref += plain(s, go); for (let j = 0; j < k; j++) { const c = !w ? 1 : w < 2 ? upto(r.rnd, 1, 3) : r.rnd() < .7 ? upto(r.rnd, 1, 2) : upto(r.rnd, 3, 7); waits.push(c); ref += c - 1 } }
        return { id, k: p.k, m: fresh(p.words), truth: fresh(p.words), ir: 0, x: 0, z: 0, mar: 0, bus: 0, step: 0, beat: 0, limit: Math.ceil(ref * [2.5, 1.5, 1.3][w]), waits, wait: 0, s: 0, log: [], old: [], last: '', oops: '' };
      });
      r.total = n; r.world = { wave: w, rolls, at: 0, cur: rolls[0], clock: 0, beats: 0, clash: false }; r.dawn = Math.ceil(rolls.reduce((a, p) => a + p.limit, 0) * TICK * 1.6) + 5000;
    },
    consts: () => Object.fromEntries(OPS.map((o, i) => [o.toUpperCase(), i])),
    api: r => {
      const w = () => r.world, p = (): Mind => w().cur;
      return {
        _open: () => r.left > 0, _load: () => { w().cur = w().rolls[w().at]; return null }, _on: () => !p().s, _word: () => p().ir, _beat: () => p().step, _zero: () => p().z === 0, _ready: () => p().wait <= 0,
        _raise: (vm, [x]) => {
          const a = items(x); if (!a) raise('TypeError', x === null || x === undefined ? 'control() gave nothing back. Return a list of line names, such as [\'pc_out\', \'mar_in\']' : `control() must return a list of line names, not ${typeName(x)}${typeof x === 'string' ? `. Write [${vm.repr(x).slice(0, 30)}]` : ''}`);
          for (const n of a!) if (typeof n !== 'string' || !LINES.has(n)) raise('ValueError', `the machine has no line called ${vm.repr(n).slice(0, 40)}`);
          const q = p(), m = q.m, on = new Set(a as string[]), has = (n: string) => on.has(n), d = decode(q.ir), outs = OUTS.filter(has), sums = SUMS.filter(has), first = q.beat && q.step > 1 ? `in '${show(d)}'` : 'while fetching a word'; w().clash = false;
          keep(q.log, `${q.step} ${[...on].join(' ') || 'nothing'}`, 8); q.beat++; beat(r); const fail = (why: string, brief = why) => close(r, 3, `roll ${q.id + 1}, ${why}${q.oops}`, `roll ${q.id + 1}, ${q.oops ? q.oops.slice(2).replace('ready, and ', 'ready: ').replace('In', 'in') : brief}`);
          if (outs.length > 1) { w().clash = true; fail(`${first}, beat ${q.step}: ${outs.join(' and ')} both pushed on the bus at the same time`, `beat ${q.step}: ${outs.slice(0, 2).join(' and ')} are both on the bus`); return null }
          if (sums.length > 1) { fail(`${first}, beat ${q.step}: the sum box was told to do ${sums.join(' and ')} at once`, `beat ${q.step}: the sum box got ${sums.slice(0, 2).join(' and ')} at once`); return null }
          if (has('pc_up') && has('pc_in')) { fail(`${first}, beat ${q.step}: the counter was told to go up and to take a new number at once`, `beat ${q.step}: pc_up and pc_in at once`); return null }
          const cold = q.wait > 0, o = outs[0], bus = o === 'pc_out' ? m.pc : o === 'a_out' ? m.r[d.a] : o === 'b_out' ? m.r[d.n & 7] : o === 'd_out' ? m.r[d.d] : o === 'n_out' ? U(d.n) : o === 'z_out' ? q.z : o === 'mem_out' ? cold ? q.bus : m.mem[q.mar] ?? 0 : 0;
          const k = sums[0], z = U(k === 'add' ? q.x + bus : k === 'sub' ? q.x - bus : k === 'and' ? q.x & bus : k === 'less' ? +(q.x < bus) : k === 'shr' ? q.x >> 1 : bus);
          if (has('mem_out') && (!cold || INS.some(has))) q.oops = cold ? `. In beat ${q.step} the memory was not ready, and mem_out gave an old number` : ''; if (has('mem_in')) q.oops = cold ? `. In beat ${q.step} the memory was not ready, and mem_in wrote nothing` : '';
          if (o) q.bus = bus; q.wait--; if (has('ir_in')) q.ir = bus; if (has('x_in')) q.x = bus; if (has('z_in')) q.z = z; if (has('d_in') && d.d) m.r[d.d] = bus; if (has('pc_in')) m.pc = bus; if (has('pc_up')) m.pc = U(m.pc + 1); if (has('mem_in') && !cold) m.mem[q.mar] = bus; if (has('tape_in')) m.tape.push(bus);
          if (has('mar_in')) { q.mar = bus; q.wait = (q.waits.shift() ?? 1) - 1 }
          if (has('next') || has('stop')) {
            const t = q.truth, s = decode(t.mem[t.pc] ?? 0, t.pc); exec(t, s); const said = show(s), bad = q.ir !== (t.mem[s.at] ?? 0) ? `the machine should have done '${said}', and it did '${show(d)}'` : has('stop') !== (s.op === HALT) ? has('stop') ? `the machine stopped at '${said}'` : 'the word was halt, and the machine went on' : m.tape.length !== t.tape.length ? `after '${said}' there ${m.tape.length === 1 ? 'is 1 number' : `are ${m.tape.length} numbers`} on the tape instead of ${t.tape.length}` : m.tape.some((x, i) => x !== t.tape[i]) ? `'${said}' printed ${m.tape[m.tape.length - 1]} instead of ${t.tape[t.tape.length - 1]}` : !has('stop') && m.pc !== t.pc ? `after '${said}' at ${s.at} the counter says ${m.pc} instead of ${t.pc}` : '';
            let i = m.r.findIndex((x, j) => x !== t.r[j]); const cell = s.op === SAVE ? U(t.r[s.a] + s.n) : -1; q.last = said; q.old = q.log; q.log = []; q.step = 0;
            if (bad) fail(bad, q.ir !== (t.mem[s.at] ?? 0) ? `it did '${show(d)}' and not '${said}'` : bad); else if (i >= 0) fail(`after '${said}' r${i} holds ${m.r[i]} instead of ${t.r[i]}`); else if (cell >= 0 && m.mem[cell] !== t.mem[cell]) fail(`after '${said}' memory cell ${cell} holds ${m.mem[cell] ?? 0} instead of ${t.mem[cell]}`); else if (has('stop')) close(r, 1);
          } else if (!has('hold')) q.step++;
          if (!q.s && q.beat >= q.limit) close(r, 2, `roll ${q.id + 1} used all ${q.limit} beats that Orrin allows and was not finished`, `roll ${q.id + 1} was not finished after ${q.limit} beats`); return null;
        },
      };
    },
    score: r => r.world.beats, unit: 'beats of the clock',
    view: r => {
      const w = r.world, q: Mind = w.cur, d = decode(q.ir), g = ledger(w), t = q.log.length > 1 || !q.old.length ? q.log : q.old, say = q.log.length > 1 || !q.old.length ? show(d) : q.last;
      return [
        { kind: 'cells', label: `Roll ${q.id + 1}. Beat by beat: the lines you raised for '${say}'`, v: t.length ? t.map(x => x.slice(0, 26)) : [null], mark: t.length ? [t.length - 1] : [], bad: w.clash && t.length ? [t.length - 1] : [] },
        { kind: 'cells', label: `Inside: counter, word, address, x, z, bus, memory. Tape: ${q.m.tape.length} numbers`, v: ['pc ' + q.m.pc, 'ir ' + q.ir, 'mar ' + q.mar, 'x ' + q.x, 'z ' + q.z, 'bus ' + q.bus, q.wait > 0 ? 'mem cold' : 'mem ready'], bad: q.wait > 0 ? [6] : [] },
        { kind: 'bars', label: told(w, 'Beats per roll.', 'The line is all that Orrin allows. Red: wrong or too slow'), v: g.v, max: 110, limit: 100, bad: g.bad },
      ];
    },
    hints: [
      'On warm nights the rolls hold only sums. Now read the first thing that went wrong: which word was it, and what should have changed? The upper row of the board shows the lines you raised for it, beat by beat.',
      'A branch must add n to the counter, and a load must add n to a. The machine has only one box that can add. How does the counter get into it? And what is on the bus when you raise mem_out, but the memory is still looking?',
      'Fetching always comes first: the counter goes to mar, the word comes back into ir. Only pc_up needs care, because in a beat that is raised three times, the counter goes up three times. While the memory is not ready, raise hold and nothing else. Then give each word only the beats it needs. A sum needs three after the fetch, OUT needs one.',
      'def control(word, beat, zero, ready):\n    op = word >> 12\n    if beat == 0:\n        return [\'pc_out\', \'mar_in\']\n    if beat == 1:\n        if not ready:\n            return [\'hold\']\n        return [\'mem_out\', \'ir_in\', \'pc_up\']\n    # LOAD:  a to x | n, add, z | z to mar | wait, memory to d\n    # JUMP:  pc to x | n, add, z | z to pc\n    # BEQ:   a to x | d, sub, z | now look at zero ...',
    ],
    card: { name: 'The control unit: fetch, decode, execute', plain: 'A processor does the same three things for ever: get the next word, see what it says, open the right doors in the right order. A load, a sum and a jump all share one adder.', work: 'Every processor has a part like this. If the rules are fixed in gates, it is called hardwired control. If they are rows in a small inner memory, it is called microcode, and large processors from Intel and AMD still use it for their complicated instructions and get repairs for it as updates. The waiting is real too: a number from main memory can take a few hundred beats, and caches exist to hide that. Simplified here: one bus for everything. A modern chip has many paths, and starts the next word long before this one is finished.', practise: 'Do project 5 of nand2tetris (free): it asks for this same part, built from gates. Or write an emulator for CHIP-8, a small machine with 35 instructions.', say: 'Tell the whole story of one load instruction, from the counter to the register. Where does it wait?', twist: 'With a second bus, which two beats of a sum could become one? And what would a third way into the registers cost?' },
    found: ['The tape comes out, warm, with the right numbers on it. Orrin holds it against the lamp for a long time.', '"Is it finished?" you ask. "No," says Orrin. But he brings a second cup.'],
  },
  {
    id: 'words-to-numbers', place: 'yard', storm: .35, words: ['Right rolls', 'Wrong or late', 'Still to come'],
    title: 'Words to numbers', job: 'Turn written programs into words the machine can read', need: [1, .95, .95], sizes: ['6 short programs', '20 programs', '16 long programs'], par: 309186,
    brief: ['Behind the hall stand boxes of paper rolls. On each roll somebody has written a program by hand, in words, for the day when the machine wakes up. "Can the machine read them?" you ask. "No," says Orrin. It reads only numbers.', 'Each line of roll.lines is a step or a label. A step such as add r1 r2 r3 becomes one word of 16 bits. A label such as loop: becomes nothing. It only marks the step below it. The branches beq and bne, and jump, name a label. Their word holds how far away it is, counted in words from the word after the branch. Forward is above 0, backward is below 0.', 'In a branch, that number has six bits. It reaches from -32 to 31. What does not fit is cut off, and then the branch lands somewhere else. For a label further away, write two words: the opposite branch with the number 1, which steps over one word, and then a jump. A jump has twelve bits and reaches every label here.', 'Paper is dear. Each roll has room for only a few words more than the shortest way needs. And the next roll is already on its way.'], calls: [
      ['is_open()', 'free', 'True while rolls are still coming or waiting'],
      ['wait()', '1 tick', 'Sleep until the tray has a roll'],
      ['take()', '2 ticks', 'Pick up the oldest roll. It has .lines, a list of texts, .room, the most words that fit, and .due, the tick by which Orrin wants it'],
      ['hand_in(roll, words)', '10 ticks', 'Give the finished list of numbers to Orrin'],
      ['OPS', 'free', 'A dict from the name of a step to its number: OPS[\'add\'] is 1'],
      ['add r1 r2 r3', 'part of a roll', 'The word is op << 12 | d << 9 | a << 6 | n & 63. Here d is 1, a is 2 and n is 3. In addi r1 r2 -5 n is -5, and & 63 keeps its low six bits. Whatever a step does not name is 0'],
      ['beq r1 r2 loop', 'part of a roll', 'The same, with n = the distance to the label. The opposite of beq is bne'],
      ['jump loop', 'part of a roll', 'The word is op << 12 | n & 4095, with n = the distance to the label'],
    ],
    start: `# Reads each line once, from the top, and writes its word.
def number(text):
    return int(text.replace('r', ''))

def assemble(lines):
    where = {}                      # label -> the word it stands before
    words = []
    for line in lines:
        if line.endswith(':'):
            where[line[:-1]] = len(words)
            continue
        op, *rest = line.split()
        if op in ('beq', 'bne', 'jump'):
            goal = where.get(rest.pop(), 0)
            jump = goal - (len(words) + 1)
        if op == 'jump':
            words.append(OPS[op] << 12 | jump & 4095)
            continue
        d, a, n = ([number(x) for x in rest] + [0, 0, 0])[:3]
        if op in ('beq', 'bne'):
            n = jump
        words.append(OPS[op] << 12 | d << 9 | a << 6 | n & 63)
    return words

while is_open():
    wait()
    roll = take()
    hand_in(roll, assemble(roll.lines))
`,
    setup(r, w) {
      const n = [6, 20, 16][w], len = [14, 120, 560][w], each = [400, 7000, 65000][w], sheets: Sheet[] = []; let t = 0;
      for (let i = 0; i < n; i++) { const p = sheet(r.rnd, Math.round(len * (.8 + r.rnd() * .4)), w); sheets.push(p); r.letter(t, t + each * 2, i % 40, { lines: new List(p.lines), room: p.room }, 'roll'); t += each }
      r.world = { wave: w, sheets, told: [] as Told[], notes: shuffle(NOTES.map(x => x.split(' ')), r.rnd) }; r.dawn = t + each * 4;
    },
    consts: () => { const d = new Dict(); OPS.forEach((o, i) => d.m.set(o, [o, i])); return { OPS: d } },
    api: r => ({
      hand_in: (vm, [h, x]) => {
        const l = r.held(h, 'hand_in'), id = l.h.at.id as number, p: Sheet = r.world.sheets[id - 1], a = items(x); if (!a) raise('TypeError', `hand_in() needs a list of numbers, not ${typeName(x ?? null)}`);
        a!.forEach((v, i) => { if (typeof v !== 'number') raise('TypeError', `word ${i} is ${vm.repr(v).slice(0, 30)}. Every word must be a whole number`); if (v < 0 || v > 65535) raise('ValueError', `word ${i} is ${v}. A word has 16 bits, so it goes from 0 to 65535. Cut a number to its low six bits with & 63`) });
        r.spend(10); const got = inspect(p, a as number[]), long = a!.length > p.room, from = Math.max(0, Math.min(p.items.length - 6, got.at - 2)), left = Math.max(0, Math.min(got.far.length - 48, (got.red[0] ?? 0) - 12)), here = (v: number[]) => v.filter(i => i >= left && i < left + 48).map(i => i - left), why = got.why || (long ? `it has ${a!.length} words, and the paper has room for ${p.room}` : '');
        keep(r.world.told as Told[], { id, used: a!.length, room: p.room, s: why ? 3 : r.vm.now > l.due ? 2 : 1, late: r.vm.now - l.due, far: got.far.slice(left, left + 48), red: here(got.red), two: here(got.two), win: p.items.slice(from, from + 6).map(q => q.text), hit: got.at - from }, 30);
        if (why) { l.state = 'gone'; r.lost++; r.blame(`roll ${id}: ${why}`); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); return null;
      },
    }),
    view: r => {
      const a: Told[] = r.world.told, t = a[a.length - 1]; if (!t) return [{ kind: 'cells', label: 'No roll has been handed in yet', v: [null] }];
      return [
        { kind: 'bars', label: `Roll ${t.id}: the jump of each branch. The line is its reach. Blue: two words. Red: lands wrong`, v: t.far.map(x => Math.min(x, 70)), max: 70, limit: 32, bad: t.red, mark: t.two.filter(i => !t.red.includes(i)) },
        t.s < 3 ? { kind: 'cells', label: t.s === 1 ? `Roll ${t.id} is right. On its back somebody wrote` : `Roll ${t.id} is right, but it came ${t.late} ticks too late. Its back says`, v: r.world.notes[(t.id - 1) % NOTES.length] }
          : { kind: 'cells', label: t.hit >= 0 && t.win[t.hit] ? `Roll ${t.id}, around the first wrong line (red)` : `Roll ${t.id}: every line is right, but it is ${t.used - t.room} word${t.used - t.room === 1 ? '' : 's'} too long for the paper`, v: t.win, bad: t.hit >= 0 ? [t.hit] : [] },
        { kind: 'bars', label: `How full the paper is, for each roll. Here ${t.used} words of ${t.room}. Red: wrong, late or too long`, v: a.map(x => Math.round(100 * x.used / x.room)), max: 120, limit: 100, bad: some(a.length, i => a[i].s > 1) },
      ];
    },
    hints: [
      'Short rolls only jump back, to labels you have already met. Look at the red line on the board. Where does its label stand, and what did your program know about it at that moment?',
      'You cannot know how far a label is before you have seen what lies between. So what must be finished before the first word is written? And in the long rolls: when one branch takes two words, what happens to all the branches that go across it?',
      'First find where every label is, then write. For the long rolls, treat the length of each step as a guess. Begin with one word for each. Work out all the addresses. Every branch that cannot reach gets two words. But now the addresses are different, so look again, until a whole look changes nothing. A step never goes back to one word, so this must end.',
      'size = [1] * len(steps)\nwhile True:\n    # at[i] = where step i begins, from size\n    changed = False\n    for i in branches:\n        far = at[goal of i] - at[i] - 1\n        if size[i] == 1 and ... :\n            size[i] = 2\n            changed = True\n    if not changed:\n        break\n# Only now write the words. For a wide branch:\n#   the opposite branch, n = 1\n#   jump, and its distance counts from ... ?',
    ],
    card: { name: 'A two-pass assembler, and branch relaxation', plain: 'First find out where everything is, then write it down. When the size of things depends on where they are, start small and grow until nothing changes.', work: 'Assemblers, linkers and just-in-time compilers all do this. On x86 a short jump takes two bytes and reaches 127 bytes forward, and a longer one takes more. On RISC-V the assembler does the very same swap as you: the opposite branch over a jump. A one-pass way exists too, called backpatching: leave a hole, remember it, and fill it in when the label comes. It is quick, but it must choose the size of the hole before it knows. Real assemblers also keep the names of labels from other files, and leave those holes for the linker.', practise: 'Project 6 of nand2tetris is an assembler. Then look at a real one at work: compile a small C file with gcc -c, and run objdump -dr on the result. The holes for the linker are the lines with R_ in them.', say: 'Why does an assembler read its input twice? What changes when not all instructions have the same length?', twist: 'Some machines want every loop to begin at an address that divides by 16, so the assembler puts empty words in front. Now a wider branch can make another one shorter. Does your loop still end?' },
    found: ['The boxes are empty, and the paper with numbers is stacked to the window. On one roll somebody has written below the last line, in pencil: "It works in my head."', '"Was that you?" you ask. Orrin looks at the pencil in his own pocket. "Yes," he says.'],
  },
  {
    id: 'four-at-once', place: 'network', storm: .45, words: ['Read right', 'Wrong or slow', 'Rolls to read'],
    title: 'Four at once', job: 'Keep four steps moving through the machine, and no wrong number', need: [1, .95, .95], sizes: ['6 rolls', '20 rolls', '40 rolls, and Orrin looks at the clock'], par: 8894,
    brief: ['The machine runs, but it is slow. One word goes through fetch, read, work and write, and only then the next one may start. So three rooms are always empty. Orrin has opened all the doors. Now a new step can come in on every beat, and four of them are inside at once. "Does it still count right?" you ask. "No," says Orrin.', 'A step reads its registers from the book in the read room, one beat before it works. A result comes out of the sum box at the end of the work room. A load only gets its number at the end of the write room. And every step writes into the book at the very end. So a step often needs a number that is not in the book yet. But the machine has wires that can carry it straight from the work room or from the write room.', 'You write three functions. before_work() says where each number comes from, or makes the step wait one beat. guess() is asked about each branch while it is being fetched, long before the machine knows the answer. If the guess was wrong, the two steps behind the branch are thrown away. settled() tells you what the branch really did.', 'An old number spoils the roll, even if it happens to look the same. r0 is always 0, although some steps write into it to throw a result away. Orrin allows each roll only so many beats.'], calls: [
      ['before_work(step, work, write)', 'you write this', 'step is in the read room and wants to go on. work and write are the steps in those two rooms now, or None. Return WAIT, or a list with one place for each register in step.needs'],
      ['\'book\', \'work\', \'write\'', 'part of the list', 'The places. The number comes from the book, or straight out of the work room or the write room at the end of this beat'],
      ['guess(branch)', 'you write this', 'True if you think that this beq or bne will jump. A plain jump is always followed, and nobody asks you'],
      ['settled(branch, jumped)', 'you write this', 'Called later, when the machine knows. jumped is True or False'],
      ['step.op, step.d', 'part of a step', 'The name of the step, such as \'load\', and its register d. The steps add, sub, and, less, shr, addi and load put their result into d. save, beq, bne and out only read d'],
      ['step.needs, step.at, step.n', 'part of a step', 'The registers that the step reads, such as (1, 2). The address of its word, always the same for the same word. The number n, below 0 when a branch goes back'],
      ['step.text', 'part of a step', 'The whole step in words, such as \'add r3 r1 r2\', to print'],
      ['WAIT', 'free', 'The step stays in the read room for one beat, and the work room is empty in the next one'],
    ],
    driver: 'while _open():\n    _load()\n    while _on():\n        _b = _coming()\n        _fetch(guess(_b) if _b else None)\n        _s = _asking()\n        _go(before_work(_s, _room(2), _room(3)) if _s else None)\n        _b = _tick()\n        if _b:\n            settled(_b[0], _b[1])\n',
    start: `# Safe and simple: nobody goes on until every number is in the book.
MAKES = {'add', 'sub', 'and', 'less', 'shr', 'addi', 'load'}

def before_work(step, work, write):
    for other in (work, write):
        if other and other.op in MAKES and other.d in step.needs:
            return WAIT
    return ['book' for r in step.needs]

def guess(branch):
    return False

def settled(branch, jumped):
    pass
`,
    setup(r, w) {
      const kinds = [['sums', 'mixed', 'down', 'total'], ['total', 'chain', 'mark', 'gcd', 'turn', 'most', 'wake'], ['total', 'most', 'times', 'gcd', 'turn', 'chain', 'mark', 'mark', 'wake', 'wake', 'rare', 'rare', 'watch', 'watch', 'watch', 'eight', 'eight', 'sort']][w], n = [6, 20, 40][w], order = deal(r, kinds, n);
      const rolls: Run4[] = Array.from({ length: n }, (_, id) => { const p = roll(r, order[id]), t = trace(fresh(p.words), at => p.words[at], 5000).t; return { id, k: p.k, t, hosts: new Map(), pipe: new Pipe(t), beat: 0, limit: Math.ceil(ideal(t).beat * [2.6, 1.5, 1.14][w]) + 4, s: 0, guesses: [] } });
      r.total = n; r.world = { wave: w, rolls, at: 0, cur: rolls[0], clock: 0, beats: 0, wait: false }; r.dawn = Math.ceil(rolls.reduce((a, p) => a + p.limit, 0) * TICK * 1.6) + 5000;
    },
    consts: () => ({ WAIT }),
    api: r => {
      const w = () => r.world, p = (): Run4 => w().cur, yes = (x: Val, what: string) => typeof x === 'boolean' ? x : raise('TypeError', `${what} must return True or False, not ${x === undefined ? 'nothing' : typeName(x)}`);
      const host = (s: Step) => { const m = p().hosts; let h = m.get(s.at); if (!h) m.set(s.at, h = new Host('step', { at: s.at, op: OPS[s.op], d: s.d, needs: new Tuple(asks(s)), n: s.n, text: show(s) })); return h };
      const wrong = (why: string, brief: string) => { p().pipe.seen = p().pipe.rooms.slice(); close(r, 3, `roll ${p().id + 1}: ${why}`, `roll ${p().id + 1}: ${brief}`) };
      return {
        _open: () => r.left > 0, _load: () => { w().cur = w().rolls[w().at]; return null }, _on: () => !p().s, _coming: () => { const c = p().pipe.coming; return !p().pipe.rooms[0] && c && isB(c.s.op) ? host(c.s) : null },
        _fetch: (_v, [g]) => { const c = p().pipe.coming, b = !p().pipe.rooms[0] && !!c && isB(c.s.op), a = b ? yes(g, 'guess()') : false; if (b) keep(p().guesses, [show(c.s), a === c.go], 24); p().pipe.fetch(a); return null },
        _asking: () => { const s = p().pipe.asking; return s ? host(s) : null }, _room: (_v, [i]) => { const s = p().pipe.rooms[i as number]?.s; return s ? host(s) : null },
        _go: (vm, [x]) => {
          const q = p(), s = q.pipe.asking; w().wait = false; if (!s) return null; if (x === WAIT) { w().wait = true; return null } const need = asks(s), a = items(x); if (!a) raise('TypeError', `before_work() must return WAIT or a list with one place for each number in step.needs, not ${x === null || x === undefined ? 'nothing' : typeName(x)}`);
          if (a!.length !== need.length) raise('ValueError', `'${show(s)}' needs ${need.length} number${need.length === 1 ? '' : 's'}, and before_work() returned ${a!.length} place${a!.length === 1 ? '' : 's'}`);
          const W = q.pipe.rooms[2]?.s ?? null, O = q.pipe.rooms[3]?.s ?? null, me = `'${show(s)}'`;
          need.forEach((n, i) => {
            const from = a![i]; if (from !== 'book' && from !== 'work' && from !== 'write') raise('ValueError', `a number comes from 'book', 'work' or 'write', not from ${vm.repr(from).slice(0, 30)}`); if (q.s) return;
            const inW = !!n && !!W && gives(W) && W.d === n, inO = !!n && !!O && gives(O) && O.d === n, src = from === 'work' ? W : O;
            if (from === 'book') { if (inW || inO) wrong(`${me} took the old r${n} from the book. '${show((inW ? W : O)!)}' had not written the new one yet`, `${me} took the old r${n} from the book`) }
            else if (!src) wrong(`${me} took r${n} from the ${from} room, but that room was empty`, `${me} took r${n} from the ${from} room. It was empty`); else if (!gives(src) || src.d !== n) wrong(`${me} took r${n} from the ${from} room, but '${show(src)}' does not make r${n}`, `${me} took r${n} from ${from}. Nobody made it there`); else if (!n) wrong(`${me} needs r0, which is always 0. It took what '${show(src)}' had thrown away`, `${me} needs r0, always 0. It took something else`);
            else if (from === 'work' && src.op === LOAD) wrong(`${me} took r${n} from the work room, but '${show(src)}' had only sent for it. The memory answers in the write room`, `${me} took r${n} from a load in the work room. Too early`); else if (from === 'write' && inW) wrong(`${me} took r${n} from '${show(src)}', but '${show(W!)}' made a newer one`, `${me} took the older one of two new r${n}`);
          }); return null;
        },
        _tick: () => { const q = p(); if (q.s) return null; const h = q.pipe.tick(w().wait); w().wait = false; q.beat = q.pipe.beat; beat(r); if (q.pipe.over) close(r, 1); else if (q.beat >= q.limit) close(r, 2, `roll ${q.id + 1} used all ${q.limit} beats that Orrin allows. ${q.pipe.idle} went by waiting, ${q.pipe.thrown} on wrong guesses`, `roll ${q.id + 1}: ${q.limit} beats were not enough. ${q.pipe.idle} waited, ${q.pipe.thrown} guessed wrong`); return h ? new Tuple([host(h.s), h.go]) : null },
      };
    },
    score: r => r.world.beats, unit: 'beats of the clock',
    view: r => {
      const w = r.world, q: Run4 = w.cur, g = ledger(w), p = q.pipe, nm = (i: number) => { const x = p.seen[i]; return ['fetch', 'read', 'work', 'write'][i] + ': ' + (x ? x.s ? show(x.s) : 'thrown away' : 'nothing') };
      return [
        { kind: 'grid', label: 'A row is a step, a column is a beat. Yellow: works. Red: must wait. Struck out: thrown away', w: 26, v: stairs(p) },
        { kind: 'cells', label: `Roll ${q.id + 1}, ${p.beat} beats: ${p.idle} spent waiting, ${p.thrown} lost to wrong guesses. In the rooms now`, v: [0, 1, 2, 3].map(nm), mark: [2], bad: q.s === 3 ? [1] : [] },
        { kind: 'bars', label: told(w, 'Beats per roll.', 'The line is all that Orrin allows. Red: wrong or too slow'), v: g.v, max: 110, limit: 100, bad: g.bad },
      ];
    },
    hints: [
      'Your machine is never wrong, and never in a hurry. Look at the red squares in the staircase. Each one is a step that waits for the book. Where was its number at that moment?',
      'When a step stands in the read room, its number may be in one of three places. Which place has the newest one, if two steps before it write the same register? And for which kind of step is the work room no help?',
      'For each register ask: does the step in the work room make it? If it is a load, wait one beat. If not, take it from there. Else, does the step in the write room make it? Else the book. A step that only reads its d makes nothing, and nobody makes r0. Then look at the squares that are struck out. A loop does today what it did a moment ago, so keep a note for each branch.at. One surprise at the end of a loop should not change your mind.',
      'def before_work(step, work, write):\n    places = []\n    for r in step.needs:\n        if makes(work, r):          # newest first\n            ...\n        elif makes(write, r):\n            ...\n        else:\n            places.append(\'book\')\n    return places\n\n# trust: branch.at -> 0, 1, 2 or 3\n# jumped?  one up, at most 3.  Not?  one down, at least 0\n# guess:   which of the four mean yes?',
    ],
    card: { name: 'A pipeline: hazards, forwarding and branch prediction', plain: 'Start a new step before the last one is finished. Hand results on as soon as they exist, wait only when they do not exist yet, and guess at every fork.', work: 'Every processor in a phone, a laptop or a server works like this. The rule for a load is called the load-use hazard. The hidden trap with two writers of one register is in every textbook, because so many students get it wrong. The count from 0 to 3 is a real two-bit predictor. Modern chips use long histories of many branches, and are right in well over nine of ten cases. They need it, because a wrong guess costs them 15 to 20 beats, not 2. This is why sorted data can run faster than the same data in disorder. Simplified here: real chips also have several of each room and let steps overtake each other.', practise: 'On Linux, run "perf stat -e branches,branch-misses" on a program that adds up all numbers above a limit, first with sorted and then with unsorted data. If you see no difference, the compiler has removed the branch: look for it with objdump -d.', say: 'Which hazard can forwarding not remove, and why? What does the compiler do about it?', twist: 'Suppose the machine has two work rooms and starts two steps on each beat. Which pairs of steps may go in together? Write the rule.' },
    found: ['The staircase on the tape is smooth from top to bottom. Four steps at once, and none of them treads on another.', '"Does it ever guess wrong?" you ask. "Yes," says Orrin. He does not look worried. You notice that he always holds the door open before you have decided to leave.'],
  },
  {
    id: 'the-silent-machine', place: 'office', boss: true, storm: .8, words: ['Answered', 'Wrong or slow', 'Jobs to do'],
    title: 'The silent machine', job: 'Write the first programs it runs in eleven years', need: [1, .95, .95], sizes: ['8 jobs, short rows', '32 jobs, longer rows', '48 jobs, long rows, and few beats'], par: 17148,
    brief: ['Everything you built is inside now. The mind raises the lines, your rolls are read as numbers, and four steps go through at once. Tonight the people of Lowmere bring it real work again, for the first time in eleven years. The old programs are lost. You are going to write four new ones.', 'program(job) returns the program for one job, in the words of the machine. job.kind says what is wanted. total: add up a row of numbers. heavy: how many numbers in the row are above a limit? price: one number times another. The machine cannot multiply. bill: how many numbers are above the limit, times a rate. Each program prints one number with out, and then halts.', 'The machine works as you left it. Each step takes one beat. A step that needs the number of the load directly before it waits one beat more. A wrong guess at a branch costs two. For each branch it keeps the count from 0 to 3, and at the start it trusts only the branches that go back.', 'The strip holds SPACE words, so nobody can write a step for every number. And the clock in the hall is loud. Orrin gives each job only so many beats: job.limit.'], calls: [
      ['program(job)', 'you write this', 'Return one text with many lines, or a list of lines. Empty lines and everything after # are ignored'],
      ['job.kind, job.count, job.limit', 'part of a job', '\'total\', \'heavy\', \'price\' or \'bill\'. How many numbers are in the row. How many beats are allowed'],
      ['SPACE', 'free', 'The most words that fit on the strip. A label takes none'],
      ['r1, r2, r3, r7', 'part of a job', 'At the start of a row job, r1 is the address of the first number, r2 how many there are, r3 the limit, and r7 the rate, for bill only. For price, r1 and r2 are the two numbers. All other registers are 0'],
      ['add d a b, sub, and, less', 'part of a program', 'd = a + b, a - b, a & b. less gives 1 if a < b, else 0. Numbers go from 0 to 65535 and then start again at 0'],
      ['addi d a n, shr d a', 'part of a program', 'd = a + n, with n from -32 to 31. shr moves a right by one bit'],
      ['load d a n, save d a n', 'part of a program', 'd = the memory cell a + n, or the other way round'],
      ['beq d a label, bne, jump label', 'part of a program', 'Go to the label if d equals a, if they differ, or always'],
      ['out d, halt', 'part of a program', 'Print d. End the program'],
    ],
    driver: 'while _open():\n    _load(program(_job()))\n    while _on():\n        _tick()\n',
    start: `# r1: the first cell of the row. r2: how many numbers
TOTAL = """
loop:
    load r4 r1 0
    add r5 r5 r4
    addi r1 r1 1
    addi r2 r2 -1
    bne r2 r0 loop
    out r5
    halt
"""

# The same, and r3: the limit
HEAVY = """
loop:
    load r4 r1 0
    less r6 r3 r4
    beq r6 r0 light
    addi r5 r5 1
light:
    addi r1 r1 1
    addi r2 r2 -1
    bne r2 r0 loop
    out r5
    halt
"""

# The same as HEAVY, and r7: the rate. Adds it each time instead of 1
BILL = HEAVY.replace('addi r5 r5 1', 'add r5 r5 r7')

# r1 and r2: two numbers above 0. Adds r1, r2 times
PRICE = """
loop:
    add r5 r5 r1
    addi r2 r2 -1
    bne r2 r0 loop
    out r5
    halt
"""

def program(job):
    return {'total': TOTAL, 'heavy': HEAVY, 'bill': BILL, 'price': PRICE}[job.kind]
`,
    setup(r, w) {
      const n = [8, 32, 48][w], order = deal(r, ['total', 'heavy', 'price', 'bill'], n) as Kind[], q = r.rnd;
      const jobs: Job[] = order.map((kind, id) => {
        const c = kind === 'price' ? 0 : kind === 'bill' ? [upto(q, 8, 12), upto(q, 40, 60), upto(q, 90, 120)][w] : [upto(q, 8, 12), upto(q, 25, 50), upto(q, 50, 120)][w], top = kind === 'total' ? 500 : 900, line = upto(q, 380, 520), list = row(q, c, top), a = w ? upto(q, 130, 255) : upto(q, 3, 12), b = w ? upto(q, 130, 255) : upto(q, 3, 12);
        const rate = upto(q, 130, 400), over = list.filter(x => x > line).length, want = kind === 'total' ? list.reduce((x, y) => x + y, 0) : kind === 'heavy' ? over : kind === 'bill' ? over * rate : a * b, limit = Math.round(kind === 'price' ? [110, 130, 90][w] : kind === 'bill' ? [15, 7, 5.6][w] * c + 90 : kind === 'total' ? [9, 5.5, 4.6][w] * c + 14 : [12, 7, 5.6][w] * c + 14);
        return { id, kind, h: new Host('job', { id: id + 1, kind, count: c, limit }), r: kind === 'price' ? [0, a, b, 0, 0, 0, 0, 0] : [0, FIRST, c, kind === 'total' ? 0 : line, 0, 0, 0, kind === 'bill' ? rate : 0], row: list, want, pipe: new Pipe([]), guess: new Guess(), tape: [], end: '', beat: 0, limit, s: 0 };
      });
      r.total = n; r.world = { wave: w, rolls: jobs, at: 0, cur: jobs[0], clock: 0, beats: 0, by: { total: 0, heavy: 0, price: 0, bill: 0 }, red: new Set() }; r.dawn = Math.ceil(jobs.reduce((a, p) => a + p.limit, 0) * TICK * 1.6) + 5000;
    },
    consts: () => ({ SPACE }),
    api: r => {
      const w = () => r.world, p = (): Job => w().cur, name = () => { const q = p(); return `job ${q.id + 1}, ${q.kind}${q.row.length ? ` of ${q.row.length}` : ''}` };
      const end = (s: number, why = '', brief = why) => { const q = p(), W = w(); if (s > 1) W.red.add(q.kind); W.by[q.kind] = Math.max(W.by[q.kind], Math.round(100 * q.beat / q.limit)); close(r, s, `${name()}: ${why}`, `job ${q.id + 1}, ${brief}`) };
      return {
        _open: () => r.left > 0, _job: () => { w().cur = w().rolls[w().at]; return p().h }, _on: () => !p().s,
        _load: (_v, [x]) => { const q = p(), c = read(x); if (typeof c === 'string') { q.beat = 1; beat(r); end(3, `the program was not started, because ${c}`, `not started: ${c}`); return null } const m: Mach = { pc: 0, r: q.r.slice(), mem: [], tape: [] }; q.row.forEach((v, i) => m.mem[FIRST + i] = v); const t = trace(m, at => c[at], q.limit + 1); q.pipe = new Pipe(t.t); q.end = t.end; q.tape = m.tape; return null },
        _tick: () => {
          const q = p(), P = q.pipe, c = P.coming; P.fetch(!!c && q.guess.yes(c.s)); const h = P.tick(soon(P.asking, P.rooms[2])); if (h) q.guess.learn(h.s, h.go); q.beat = P.beat; beat(r);
          if (P.over && q.end !== 'long') { if (q.end === 'out') end(3, 'the program ran past its last step. Where is the halt?', 'ran past its last step. Where is the halt?'); else if (q.tape.length !== 1) end(3, `it printed ${q.tape.length || 'no'} numbers instead of one`); else if (q.tape[0] !== q.want) end(3, `it printed ${q.tape[0]}, and the right number is ${q.want}`); else end(1) }
          else if (q.beat >= q.limit) end(2, `not finished after ${q.limit} beats, and Orrin allows no more. ${P.idle} of them went by waiting for a load, ${P.thrown} on wrong guesses`, `${q.kind}: not finished after ${q.limit} beats`); return null;
        },
      };
    },
    score: r => r.world.beats, unit: 'beats of the clock',
    view: r => {
      const w = r.world, q: Job = w.cur, p = q.pipe, k = ['total', 'heavy', 'price', 'bill'], nm = (i: number) => { const x = p.seen[i]; return ['fetch', 'read', 'work', 'write'][i] + ': ' + (x ? x.s ? show(x.s) : 'thrown away' : 'nothing') };
      return [
        { kind: 'grid', label: 'A row is a step, a column is a beat. Yellow: works. Red: must wait. Struck out: thrown away', w: 26, v: stairs(p) },
        { kind: 'cells', label: `Job ${q.id + 1}, ${q.kind}: beat ${q.beat} of ${q.limit}. ${p.idle} spent waiting, ${p.thrown} lost to wrong guesses`, v: [0, 1, 2, 3].map(nm), mark: [2], bad: q.s > 1 ? [0, 1, 2, 3] : [] },
        { kind: 'bars', label: told(w, 'Worst of each kind.', 'The line is all that Orrin allows. Red: one was wrong or slow'), v: k.map(x => w.by[x]), names: k, max: 110, limit: 100, bad: some(4, i => w.red.has(k[i])) },
      ];
    },
    hints: [
      'All four programs give the right number. They are only slow. In the staircase, look for what comes back in every round of the loop: a red square is a wait, struck out ones are a wrong guess. And which steps in the loop do no work for the answer?',
      'Take one kind at a time. total: what could stand between the load and the add? Do you need two counters? heavy: less already gives you 1 or 0, so what do you still need a branch for? price: 200 times 180 is 180 rounds. How would you do it on paper, with numbers that are only 0 and 1?',
      'Put a step that has to be done anyway right after each load. Work out the end of the row once, and compare the address with it. Then one counter is enough. Add the result of less instead of jumping over a step. To multiply, look at the lowest bit of one number: if it is 1, add the other. Then double the other, and halve the first. And bill is two programs you already have, one after the other.',
      '# total, one round:  load | r1 up | add | bne\n# heavy, one round:  load | r1 up | less | add | bne\n# price, one round:\n#     and with 1      is the lowest bit set?\n#     beq over the next step\n#     add r1 to the sum\n#     double r1, halve r2, again until r2 is 0\n# bill:  count, move the two numbers, then price.\n#        The labels must have different names,\n#        and the sum must begin at 0 again',
    ],
    card: { name: 'Writing for the machine: instruction order, branch-free code, shift and add', plain: 'The same answer can cost half the time, if you know what the machine does while it waits. Keep it busy, do not make it guess, and multiply once instead of adding a hundred times.', work: 'Compilers do all of this for you: they move steps between a load and its use, turn small ifs into conditional moves, copy the body of a loop several times, and replace a multiplication by shifts and adds where that is cheaper. People who write trading systems, video codecs or kernels still read the result, and change their C++ until it is right. Your machine shows the main costs. A real one also has caches, which can matter more than anything here, and it does several steps in each beat, so counting steps by hand is only the beginning. Then you measure.', practise: 'Open Compiler Explorer (godbolt.org), write a loop in C++ that counts the numbers above a limit, and compare -O1, -O2 and -O3. Find the compare that became a number. LeetCode 29 Divide Two Integers and 371 Sum of Two Integers use the same tools.', say: 'You have a loop that counts how many of a million numbers are above a limit. With sorted numbers it is much faster. Why, and how do you make it fast for all of them?', twist: 'The best total in this house takes less than three beats for each number, not four. How? And what stops you from going on like that for ever?' },
    found: ['The last tape falls into the basket. For a moment nobody in the hall says anything. Then somebody asks how much she owes, and the machine tells her.', '"Was it broken, all these years?" you ask. "No," says Orrin. "Did you know what was missing?" "Yes." "Why did you never say so?" He thinks about that for a while. It is not that kind of question. In the end he shows you the visitors\' book. In eleven years, you are the only one who asked if there was anything to do.', 'It is a clear night. From the roof you see the Far Light blink, and the machine down in the hall answers with one click for each flash. Orrin tears off the tape and gives it to you. The second word is KEPT.'],
  },
];
