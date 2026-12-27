import { Dict, Halt, List, Tuple, VM, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { VILLAGES, shuffle, int, Host } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d); r.sync() } };

const tup = (a: Val[]) => new Tuple(a);
// ---- next-to-it: 1 tick is 1 nanosecond. A line is 64 bytes, 8 numbers ----
const FAR = 90, NEXT = 12, NEAR = 512, STEP = 32, F = 16, GOODS = ['grain', 'salt', 'rope', 'crew', 'mast', 'depth', 'toll', 'hour', 'tar', 'wool', 'tea', 'coal', 'sail', 'flag', 'berth', 'weight'];
/** The number in a cell of the register while question number e is open. It changes with every question. */
const cell = (c: number, e: number) => { let h = Math.imul(c + 1, 2654435761) ^ Math.imul(e + 7, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) % 900 + 1 };

// ---- do-not-touch: a line can be changed by one core only, the one that has it ----
const TRIP = 70, THINK = 40, TOPICS = ['salt', 'grain', 'rope', 'tar', 'glass', 'wool', 'fish', 'ink', 'coal', 'soap', 'wine', 'nails', 'cork'];
/** kind: 0 one core's own number, 1 read by all and never changed, 2 read by all and rarely changed by one, 3 changed by all. */
type Name = { name: string; i: number; line: number; kind: number; by: number; reads: number[]; writes: number[] };
type Line = { has: number; one: boolean; free: number; wait: number; /** Trips lately, and those between two clerks who wanted different numbers. */ warm: number; cross: number; last: Name | null; by: number; why: [Name, number, Name, number] | null };
/** Gives every number a new job. Happens at the start, and again when the clerks change places. */
const roles = (r: Run) => { const w = r.world, a: Name[] = shuffle(w.names.slice(), r.rnd); let i = 0; w.own = Array.from({ length: w.C }, () => [] as Name[]); for (let c = 0; c < w.C; c++) for (let k = 0; k < w.mix[0]; k++) { a[i].kind = 0; a[i].by = c; w.own[c].push(a[i++]) } for (const k of [1, 2, 3]) { w.of[k] = []; for (let j = 0; j < w.mix[k]; j++) { a[i].kind = k; a[i].by = Math.floor(r.rnd() * w.C); w.of[k].push(a[i++]) } } };
/** What one core touches for one letter. */
const letterOf = (r: Run, c: number): [Name, boolean][] => { const w = r.world, any = (a: Name[]) => a[Math.floor(r.rnd() * a.length)], q: [Name, boolean][] = []; for (let k = 0; k < 3; k++) q.push([any(w.own[c]), true]); if (w.mix[1]) q.push([any(w.of[1]), false], [any(w.of[1]), false]); if (w.mix[2]) { q.push([any(w.of[2]), false]); const b = any(w.of[2]); if (b.by === c && r.rnd() < .025) q.push([b, true]) } if (w.mix[3] && r.rnd() < .08) q.push([any(w.of[3]), true]); return shuffle(q, r.rnd) };

// ---- guess-the-road: 1 tick is one beat, a quarter of a nanosecond ----
const WRONG = 20, KINDS = ['note', 'bill', 'order', 'reply'], BATCH = 64;
/** way: 0 a coin, 1 nearly always no, 2 decided by the kind of letter, 3 every third letter, 4 two and two. seen and next: the last four answers, and for each such pattern how sure the machine is of a yes, 0 to 3. */
type Gate = { h: Host; yes: number; no: number; pure: boolean; way: number; kinds: number[]; past: number; next: Uint8Array; wrong: number; tail: [boolean, boolean][]; beats: number; each: number };
type Mail = { h: Host; id: number; kind: number; ways: boolean[]; st: Uint8Array; left: number; pile: Pile };
type Pile = { at: number; due: number; mail: Mail[]; left: number };

// ---- one-writer: two cores, a small shared memory, and writes that become visible later ----
const WORDS = 128, PENDING = 10, LOOSE = 150, PAUSE = 1500;
type Seen = { v: Val; at: number; by: number };
/** from: when the last read began. A plain read after it may already have been done at that moment. floor: an acquiring read forbids that. */
type Core = { /** The newest write of each word this core has seen: no core ever sees an older one again. */ last: Map<number, number>; t: number; floor: number; from: number; end: number; open: number[]; reads: [number, number][]; loose: [number, number][] };
type Msg = { h: Host; n: number; at: number; k: number; took: number; bad: string };

export const fastA: Night[] = [
  {
    id: 'next-to-it', title: 'Next to it', job: 'Lay out a register so that every answer is quick', need: [1, .95, .95], sizes: ['40 ships', '1,200 ships', '4,000 ships'], par: 294708,
    brief: ['In Lowmere, Piet Okker runs the house of the short wire. It crosses one street, ten metres, because light in glass needs 5 nanoseconds for every metre. Piet counts everything twice and tells you the second number. "The wire takes fifty," he says. "Then my register needs longer than that to find one number. That is not the fault of the wire."',
      'The register is a long row of slots in the memory of a machine. It has ROWS ships and sixteen numbers for each ship. You write place(row, field), which gives every number its slot. Then questions come. total(q) wants the sum of one field over all ships. look(q) wants the sum of four fields of eight ships. The numbers change all the time, so a copy is old at once. Midnight asks mostly for totals. The rush asks for both, and for many looks.',
      'One tick is one nanosecond. Memory never sends one number. It sends a line of 64 bytes, which is eight slots: 0 to 7, 8 to 15, and so on. A line from far away costs 90 ticks. When you walk in even steps of at most 32 lines, the machine guesses the next line, and it costs 12. Then each number you read from a line that is here costs 1. At most 512 lines stay here, and every question starts with none.'],
    calls: [
      ['place(row, field)', 'you write this', 'Called once for each number before the doors open. Return its slot, from 0 to SLOTS - 1. No two numbers can share a slot. This costs no time'],
      ['total(q)', 'you write this', 'Return the sum of the field q.field over all ROWS ships, before q.due'],
      ['look(q)', 'you write this', 'Return the sum of all fields in q.fields for all ships in q.rows, before q.due'],
      ['read(row, field)', '1 tick, and 12 or 90 if the line must come', 'The number of this ship. The machine finds it where place() has put it'],
      ['ROWS', 'free', 'How many ships there are, numbered from 0'],
      ['FIELDS', 'free', 'The names of the sixteen fields'],
      ['SLOTS', 'free', 'How many slots there are, twice as many as you need'],
      ['YESTERDAY', 'free', 'A list of 24 questions from yesterday. Each has .kind (\'total\' or \'look\') and .fields. Tonight the same fields are asked for together'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    driver: '_fill(place)\nwhile _open():\n    _q = _next()\n    if _q.kind == \'total\':\n        _done(total(_q))\n    else:\n        _done(look(_q))\n',
    start: `# Every ship has one row, with its sixteen numbers side by side.
def place(row, field):
    return row * 16 + FIELDS.index(field)

def total(q):
    s = 0
    for row in range(ROWS):
        s += read(row, q.field)
    return s

def look(q):
    s = 0
    for row in q.rows:
        for field in q.fields:
            s += read(row, field)
    return s
`,
    setup(r, w) {
      const R = [40, 1200, 4000][w], names = shuffle(GOODS.slice(), r.rnd), mix = shuffle(names.slice(), r.rnd), sums = mix.slice(0, 4), looks = [4, 8, 12].map(i => mix.slice(i, i + 4));
      const ask = (kind: string, field: string | null = null) => ({ kind, field, fields: tup(field ? [field] : looks[Math.floor(r.rnd() * 3)]), rows: field ? null : tup(Array.from({ length: 8 }, () => Math.floor(r.rnd() * R))) });
      // One round is a few totals and a few looks. Midnight asks mostly for totals, the rush for both.
      const rounds = [2, 8, 9][w], T = [1, 2, 1][w], K = [2, 2, 30][w], span = [9000, 16000, 42000][w], due = [6000, 20000, 30000][w]; let e = 0;
      for (let i = 0; i < rounds; i++) { const kinds = shuffle([...Array(T).fill(1), ...Array(K).fill(0)], r.rnd); kinds.forEach((t, j) => { const at = 200 + span * (i + (j + r.rnd() * .5) / kinds.length); r.letter(at, at + due, (e * 7) % 40, t ? ask('total', sums[Math.floor(r.rnd() * 4)]) : ask('look'), 'question'); e++ }) }
      const old = shuffle([...Array.from({ length: 12 }, (_, i) => new Host('question', ask('total', sums[i % 4]))), ...Array.from({ length: 12 }, (_, i) => new Host('question', { ...ask('look'), fields: tup(looks[i % 3]) }))], r.rnd);
      r.dawn = Math.round(rounds * span * [3, 1.3, 1.25][w] + due); const S = R * F * 2;
      r.world = { R, S, names, old, at: new Int32Array(R * F).fill(-1), of: new Int32Array(S).fill(-1), here: new Uint8Array(S / 8), row: [] as number[], old1: 0, last: -99, step: 0, ask: 0, cur: null, line: null, prev: null, cost: { total: [0, 0, 0], look: [0, 0, 0] }, now: [0, 0, 0], got: 0, hist: [] as number[] };
    },
    consts: r => ({ ROWS: r.world.R, FIELDS: tup(r.world.names), SLOTS: r.world.S, YESTERDAY: new List(r.world.old) }),
    api: r => {
      const w = () => r.world, name = (c: number) => `${w().names[c % F]} of row ${Math.floor(c / F)}`;
      return {
        _open: () => r.left > 0,
        _fill: (vm, [f]) => {
          const s = w(), t0 = vm.now, lim = vm.limit; vm.limit = t0 + 8e6; vm.onLimit = () => { r.blame('place() did not come to an end'); throw new Halt('dawn') };
          for (let row = 0; row < s.R; row++) for (let k = 0; k < F; k++) { vm.idle = 0; const x = int(vm.call(f, [row, s.names[k]]), `the slot that place(${row}, '${s.names[k]}') returned`, 0, s.S - 1), c = row * F + k; if (s.of[x] >= 0) raise('ValueError', `place() gave slot ${x} to two numbers: ${name(s.of[x])} and ${name(c)}`); s.of[x] = c; s.at[c] = x }
          vm.now = t0; vm.limit = lim; vm.onLimit = () => { throw new Halt('dawn') }; return null;
        },
        _next: vm => {
          r.spend(1); if (!r.tray.length) rest(r, r.L[r.nextL].at); const l = r.tray.shift()!, s = w(); l.state = 'hand'; s.cur = l; s.ask++; for (const x of s.row) s.here[x] = 0; s.row = []; s.old1 = 0; s.last = -99; s.step = 0; s.line = s.prev = null; s.now = [0, 0, 0]; s.got = 0; keep(s.hist, r.tray.length, 60); return l.h;
        },
        _done: (_v, [x]) => {
          const s = w(), l = s.cur, q = l.h.at; let want = 0; if (q.kind === 'total') { const k = s.names.indexOf(q.field); for (let i = 0; i < s.R; i++) want += cell(i * F + k, s.ask) } else for (const row of q.rows.a) for (const f of q.fields.a) want += cell(row * F + s.names.indexOf(f), s.ask);
          s.cost[q.kind] = s.now; s.cur = null; if (x === want) { if (r.vm.now > l.due) r.blame(`${q.kind}() for question ${q.id} was late. It read ${s.now[0]} numbers, and ${s.got} lines had to come for them`); r.deliver(l, l.road) } else { l.state = 'gone'; r.lost++; r.blame(`${q.kind}() gave ${typeof x === 'number' ? x : typeName(x ?? null)} for question ${q.id}. The right sum was ${want}`); r.emit('lost', { road: l.road }) } return null;
        },
        clock: () => r.vm.now,
        read: (_v, [y, f]) => {
          const s = w(), row = int(y, 'the row', 0, s.R - 1), k = s.names.indexOf(f); if (k < 0) raise('ValueError', `there is no field ${typeof f === 'string' ? `'${f.slice(0, 20)}'` : typeName(f ?? null)}. The fields are ${s.names.join(', ')}`); if (!s.cur) raise('RuntimeError', 'the register is still being filled. read() works inside total() and look()');
          const c = row * F + k, p = s.at[c], l = p >> 3; let d = 1;
          if (!s.here[l]) { const by = l - s.last, even = by === s.step && by !== 0 && Math.abs(by) <= STEP; s.step = by; s.last = l; d += even ? NEXT : FAR; s.now[even ? 1 : 2] += even ? NEXT : FAR; s.got++; s.here[l] = 1; s.row.push(l); if (s.row.length > NEAR) s.here[s.row[s.old1++]] = 0 }
          if (s.line?.l !== l) { s.prev = s.line; s.line = { l, used: 0 } } s.line.used |= 1 << (p & 7); s.now[0]++; r.spend(d); return cell(c, s.ask);
        },
      };
    },
    view: r => {
      const s = r.world, l = s.prev ?? s.line, each = (a: number[]) => a[0] ? Math.round((a[0] + a[1] + a[2]) / a[0] * 10) / 10 : 0, used = l ? Array.from({ length: 8 }, (_, i) => i).filter(i => l.used >> i & 1) : [];
      return [
        { kind: 'cells', label: l ? `One line that came: eight slots. Bright: the numbers you used, ${used.length} of 8` : 'No line has come yet', v: l ? Array.from({ length: 8 }, (_, i) => { const c = s.of[l.l * 8 + i] ?? -1; return c < 0 ? null : `${s.names[c % F]} ${c >> 4}` }) : [], mark: used, dim: l ? [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !used.includes(i)) : [] },
        { kind: 'bars', label: 'Ticks for each number, in the last total and the last look. 1 is the best there is', v: [each(s.cost.total), each(s.cost.look)], names: ['total', 'look'], max: 91 },
        { kind: 'line', label: 'Questions waiting for an answer', v: s.hist.slice() },
      ];
    },
    hints: ['The start works for 40 ships, because 40 lines are nothing. At midnight look at the first panel. A whole line came, with eight numbers on it. How many of them did you use?',
      'A total wants one field of every ship. A look wants four fields of the same ship. For each of the two, which eight numbers would you like to find on one line? Then print YESTERDAY and see which fields come together.',
      'If every field gets its own long column, totals are quick and looks need a new line for every number. If every ship keeps its row, it is the other way round. But no field is asked for in both ways, so why should all fields lie in the same way? And one row of sixteen is two lines. If a look finds two of its fields on one line and two on the other, it pays for both. Which fields must never be parted?',
      '# tables = the different q.fields of YESTERDAY, each once\n#          (a total gives a table with one field)\n# base[t] = the first slot of table t.\n#           It needs ROWS * its number of fields\ndef place(row, field):\n    for t, fields in enumerate(tables):\n        if field in fields:\n            return base[t] + ...   # ship by ship: which slot of\n                                   # this table for this row?'],
    card: { name: 'Cache lines: array of structs, struct of arrays, hot and cold fields', plain: 'Memory moves in lines of 64 bytes. Put numbers that are used together next to each other, so that a line brings you only things you need.', work: 'In C++ a std::vector<Ship> is the row layout, and one std::vector for each field is the column layout. Fast systems split a struct by what is used together, as you did. If your groups were not 4 or 8 numbers wide, some would lie across two lines, so real code adds alignas(64) or padding. Column databases and game engines do the same. On Linux, "perf stat -e cache-misses" counts the lines that had to come, and pahole prints how a struct lies on its lines. A real processor has three levels of cache, about 1, 4 and 15 to 30 nanoseconds away, and main memory at about 80 to 100. It can also fetch several lines at the same time when it knows the addresses early, so columns lose a little less than they do here.', practise: 'In C++, sum one int from a std::vector of ten million structs of 64 bytes. Then sum the same numbers from a std::vector<int>. Build with -O2 and time both.', say: 'Two loops add the same million numbers, and one takes five times longer. Where does the time go?', twist: 'One field is needed by both kinds of question. Would you store it twice? What does every change cost then?' },
    found: ['Piet measures the last answer with his stopwatch. Then he measures it again. The second number is the same, and he looks almost happy.', '"We wanted to be the fastest house in Lowmere," says Piet. "Then the city went quiet, and we were fast for nobody. I left the machines on. It seemed rude to stop them."'],
  },
  {
    id: 'do-not-touch', title: 'Do not touch', place: 'yard', job: 'Stop eight clerks from slowing each other down', need: [1, 1, 1], sizes: ['2 clerks, 8 numbers', '6 clerks, 32 numbers', '8 clerks, 51 numbers'], par: 255837, words: ['Letters done', 'Lost', 'Still to do'],
    brief: ['Piet has given every clerk a core of its own. The clerks read letters and keep counts: salt, grain, rope. "They hardly share anything," says Piet. "I checked twice. So why are eight of them slower than one?"',
      'The numbers lie on LINES lines, at most 8 on each. A core can change a number only while the whole line is in its hands and nobody else has a copy. If the line is with another core, it must travel. That takes 70 ticks, and others who want the same line wait behind. Many cores can read copies of one line at the same time, until somebody changes any number on it. Touching a line that you have costs 1 tick, which is one nanosecond.',
      'work(ticks) lets the clerks go on. look(name) tells you who touched a number. arrange(plan) moves numbers to other lines. The names say nothing about who needs what. Some numbers belong to one clerk. Some are read by all and hardly ever changed. A few are changed by everybody. There are not enough lines to give each number its own. The clerks swap their work once at midnight and three times in the rush, and nobody tells you when. All letters must be done before dawn.'],
    calls: [
      ['is_open()', 'free', 'True while there are letters left'],
      ['work(ticks)', 'the ticks used', 'The clerks read letters for this long, all at the same time'],
      ['look(name)', '2 ticks', 'One number: .line, and .reads and .changes, which are tuples with one count for each clerk. They count from your last look at this number'],
      ['arrange(plan)', '10 ticks, and 50 for each number that moves', 'plan is a dict from a name to a line. Names that are not in it stay. Returns False and moves nothing if a line would hold more than 8 numbers or does not exist'],
      ['waited(line)', '1 tick', 'How many ticks clerks have waited for this line since you last asked'],
      ['NAMES', 'free', 'The names of all numbers'],
      ['LINES', 'free', 'How many lines there are, numbered from 0'],
      ['CLERKS', 'free', 'How many clerks there are, numbered from 0'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    start: `# Neat and tidy: the numbers lie in the order of their names, eight to a line.
arrange({name: i // 8 for i, name in enumerate(NAMES)})
while is_open():
    work(5000)
`,
    setup(r, w) {
      const C = [2, 6, 8][w], mix = [[4, 0, 0, 0], [4, 5, 2, 1], [5, 6, 3, 2]][w], each = [60, 1400, 3200][w], n = C * mix[0] + mix[1] + mix[2] + mix[3], L = [4, 11, 14][w];
      const names: Name[] = Array.from({ length: n }, (_, i) => ({ name: `${TOPICS[Math.floor(i / 4)]} ${i % 4 + 1}`, i, line: i >> 3, kind: 0, by: 0, reads: Array(C).fill(0), writes: Array(C).fill(0) }));
      r.total = C * each; r.world = { C, L, mix, names, own: [], of: [], byName: new Map(names.map(x => [x.name, x])), lines: Array.from({ length: L }, () => ({ has: 0, one: false, free: 0, wait: 0, warm: 0, cross: 0, last: null, by: -1, why: null })), cores: Array.from({ length: C }, () => ({ t: 0, left: each, q: [] as [Name, boolean][], wait: 0, w0: 0, bar: 0 })), turns: [[], [.5], [.25, .5, .75]][w], moved: 0, no: '' };
      roles(r); r.dawn = [60000, 190000, 500000][w];
    },
    consts: r => ({ NAMES: new List(r.world.names.map((x: Name) => x.name)), LINES: r.world.L, CLERKS: r.world.C }),
    api: r => {
      const w = () => r.world;
      const touch = (c: number, x: Name, write: boolean) => {
        const s = w(), k = s.cores[c], l: Line = s.lines[x.line], bit = 1 << c; let d = 1;
        if (write ? !(l.one && l.has === bit) : !(l.has & bit)) { const t = Math.max(k.t, l.free) + TRIP; d += t - k.t; k.wait += t - k.t; l.wait += t - k.t; l.free = t; if (l.has) { l.warm++; if (l.last && l.last !== x && l.by !== c) { l.cross++; l.why = [x, c, l.last, l.by]; r.blame(`clerk ${c} needed ${x.name}, but its line had gone to clerk ${l.by}, who was using ${l.last.name}`) } } l.has = write ? bit : l.has | bit; l.one = write }
        k.t += d; l.last = x; l.by = c; (write ? x.writes : x.reads)[c]++;
      };
      return {
        clock: () => r.vm.now,
        work: (_v, [x]) => {
          const s = w(), from = r.vm.now, end = from + int(x, 'the ticks', 1, 1e6), live = s.cores.filter((k: any) => k.left); for (const k of live) if (k.t < from) k.t = from; let last = from;
          for (const l of s.lines) { l.warm >>= 1; l.cross >>= 1 } for (const k of s.cores) k.w0 = k.wait;
          for (; ;) {
            let c = -1, t = end; for (let i = 0; i < s.C; i++) { const k = s.cores[i]; if (k.left && k.t < t) { t = k.t; c = i } } if (c < 0) break; const k = s.cores[c];
            if (!k.q.length) { k.q = letterOf(r, c); k.t += THINK } const [n, write] = k.q.pop(); touch(c, n, write); if (k.q.length) continue;
            last = Math.max(last, k.t); k.left--; r.good++; r.emit('send', { road: c * 5, late: false }); if (r.good >= r.total * (s.turns[0] ?? 9)) { s.turns.shift(); s.moved++; roles(r); r.emit('sign', { road: c * 5 }) }
          }
          const till = r.left > 0 ? end : last; for (const k of live) k.bar = (k.wait - k.w0) / Math.max(1, till - from) * 100; r.spend(Math.max(1, till - from)); return null;
        },
        look: (_v, [x]) => { const n: Name = w().byName.get(x) ?? (typeof x === 'string' ? raise('ValueError', `there is no number called '${x.slice(0, 30)}'. The names are in NAMES`) : raise('TypeError', `look() needs a name from NAMES, not ${typeName(x ?? null)}`)); r.spend(2); const h = new Host('number', { name: n.name, line: n.line, reads: tup(n.reads.slice()), changes: tup(n.writes.slice()) }); n.reads.fill(0); n.writes.fill(0); return h },
        waited: (_v, [x]) => { const l = w().lines[int(x, 'the line', 0, w().L - 1)], n = l.wait; r.spend(1); l.wait = 0; return n },
        arrange: (_v, [x]) => {
          const s = w(); if (!(x instanceof Dict)) raise('TypeError', `arrange() needs a dict from a name to a line, not ${typeName(x ?? null)}`); const to = new Map<Name, number>(), full = Array(s.L).fill(0);
          for (const [k, v] of x.m.values()) { const n = s.byName.get(k); if (!n) raise('ValueError', `there is no number called ${typeof k === 'string' ? `'${k.slice(0, 30)}'` : typeName(k)}. The names are in NAMES`); to.set(n, int(v, `the line for ${n.name}`, 0)) }
          r.spend(10); s.no = ''; for (const n of s.names) { const l = to.get(n) ?? n.line; if (l >= s.L) s.no ||= `there is no line ${l}`; else if (++full[l] > 8) s.no ||= `more than 8 on line ${l}` } if (s.no) return false;
          let moved = 0; for (const [n, l] of to) if (n.line !== l) { n.line = l; moved++ } r.spend(moved * 50); return true;
        },
      };
    },
    score: r => r.vm.now, unit: 'ticks until the last letter',
    view: r => {
      const s = r.world, on: Name[][] = Array.from({ length: s.L }, () => []); for (const n of s.names) on[n.line].push(n);
      let k = 0; s.lines.forEach((l: Line, i: number) => { if (l.cross > s.lines[k].cross) k = i }); const y = s.lines[k].why, calm = s.lines[k].cross < 25, part = on[k];
      return [
        { kind: 'grid', label: 'Each row is a line. Red: pulled to and fro for different numbers. Bright: for the same one', w: 8, v: on.flatMap((a, i) => { const l: Line = s.lines[i], c = l.cross >= 25 ? 3 : l.warm >= 12 ? 2 : 1; return Array.from({ length: 8 }, (_, j) => j < a.length ? c : 0) }) },
        { kind: 'cells', label: !y ? 'No line has travelled yet' : calm ? 'No line is pulled to and fro now' : `Line ${k}: clerk ${y[1]} wants ${y[0].name} while clerk ${y[3]} is using ${y[2].name}`, v: y && !calm ? part.map(n => n.name) : [], bad: y && !calm ? part.flatMap((n, i) => n === y[0] || n === y[2] ? [i] : []) : [] },
        { kind: 'bars', label: s.no ? `Your last plan was refused: ${s.no}` : 'Of 100 ticks, how many each clerk spent waiting for a line', v: s.cores.map((c: any) => Math.min(100, Math.round(c.bar))), names: s.cores.map((_: any, i: number) => String(i)), max: 100, bad: s.cores.flatMap((c: any, i: number) => c.bar > 50 ? [i] : []) },
      ];
    },
    hints: ['Look at the red rows on the board. In the second panel, two clerks fight about a line, and each of them wants a different number. They do not share a number at all. What do they share?',
      'Take one number and ask who touches it. What is different between a number that only clerk 3 changes, a number that everybody only reads, and a number that everybody changes? Which of them can lie next to each other without harm?',
      'Numbers of the same clerk can share a line, because it stays with that clerk. Numbers that are hardly ever changed can share a line, because everybody keeps a copy. A number that everybody changes makes its whole line travel, so it should be alone. And a number that one clerk changes, but all others read, does not belong on the line of that clerk. Then the clerks swap their work. How will you notice?',
      '# again and again:  work(4000), then make a new plan\n# for name in NAMES:\n#     n = look(name)\n#     users = the clerks with n.reads[c] or n.changes[c]\n#     exactly one user?          that clerk\'s line\n#     more changes than reads?   ...\n#     anything else:             ...\n# lines 0 to CLERKS - 1 are for the clerks, the rest is free'],
    card: { name: 'False sharing and cache coherence', plain: 'Cores own whole lines, not single numbers. Two counters that have nothing to do with each other fight if they lie on the same line. Group numbers by who writes them.', work: 'In C++ you put alignas(64) on data that belongs to one thread, or use std::hardware_destructive_interference_size. Many people use 128, because some processors fetch lines in pairs. On Linux, "perf c2c" lists the lines that travel between cores and who pulled them, very much like your board. The rules for who may read and write a line are called MESI: modified, exclusive, shared, invalid. A trip between two cores of one chip takes about 40 to 100 nanoseconds. A real program does not move its numbers while it runs. You would measure, change the struct and build it again.', practise: 'In C++, let two std::threads each add to their own std::atomic<long>, both in one struct, 100 million times. Then put alignas(64) on both and time it again. On Linux, look at the first version with perf c2c.', say: 'Two threads never touch the same variable, and still they slow each other down. How can that be, and how would you prove it?', twist: 'The number that everybody changes still travels, even alone on its line. How could the clerks count without touching it, and what does it cost to read the sum then?' },
    found: ['Eight clerks work, and for the first time it is really quiet. Nobody reaches across the table.', 'Piet has a list of everything in the house that was once shared: one kettle, one pen, one good chair. Behind each he has written how long people waited for it. The chair won.'],
  },
  {
    id: 'guess-the-road', title: 'Guess the road', place: 'river', job: 'Get every letter through all the gates in time', need: [1, .95, .95], sizes: ['6 trays, 2 gates', '60 trays, 5 gates', '160 trays, 7 gates'], par: 429092, words: ['Through', 'Late', 'On the way'],
    brief: ['In the next room, letters run through gates. At each gate a letter goes one of two ways, yes or no. "The machine cannot wait for the answer," says Piet. "So it guesses, and runs on. When the guess was wrong, it throws everything away and runs back. I have counted how often. Twice."',
      'Tonight one tick is one beat of the machine, a quarter of a nanosecond. fork(letter, gate) tells you the way. It costs 1 tick when the machine guessed right, and 20 when it guessed wrong. For each gate it remembers the last four answers, and it bets on what followed them the last few times. Then walk() does the work of that side. Or call both(): it does the work of both sides, keeps the right one, and nobody has to guess. But some gates ring a bell on the way, and a bell cannot be unrung. There both() is forbidden.',
      'The letters come in trays of 64. Each letter must be through all GATES before letter.due, in any order you like. At some gates letter.kind decides the way. At some it depends on the place in the tray. At some the answer is nearly always no, and at some nobody can know. In the rush, three times, the gates that ring a bell change their habits.'],
    calls: [
      ['is_open()', 'free', 'True while letters are still coming or on the way'],
      ['next_tray()', '1 tick', 'Wait for the next tray. A list of 64 letters, each with .kind and .due'],
      ['GATES', 'free', 'All gates. Each has .id from 0, .yes and .no (the ticks of work on each side) and .quiet (True if both() is allowed)'],
      ['fork(letter, gate)', '1 or 20 ticks', 'True or False: which way this letter goes'],
      ['walk(letter, gate, answer)', 'gate.yes or gate.no', 'Do the work on the side that fork() gave you'],
      ['both(letter, gate)', 'gate.yes + gate.no + 2', 'Do the work of both sides and keep the right one. No fork() before it'],
      ['wrong(gate)', 'free', 'How many wrong guesses there were at this gate tonight'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    start: `# Every letter goes through every gate, one after the other.
while is_open():
    tray = next_tray()
    for letter in tray:
        for gate in GATES:
            answer = fork(letter, gate)
            walk(letter, gate, answer)
`,
    setup(r, w) {
      const T = [6, 60, 160][w], kinds = () => shuffle([0, 1, 2, 3], r.rnd).slice(0, 2);
      // [way, yes, no, pure]
      const deck = [[[1, 40, 1, true], [3, 2, 2, false]], [[1, 60, 1, true], [0, 1, 1, true], [2, 2, 2, false], [2, 2, 2, false], [3, 2, 2, false]], [[1, 60, 1, true], [0, 1, 1, true], [2, 2, 2, false], [2, 2, 2, false], [2, 2, 2, false], [3, 2, 2, false], [4, 2, 2, false]]][w] as [number, number, number, boolean][];
      const gates: Gate[] = shuffle(deck.slice(), r.rnd).map(([way, yes, no, pure], i) => ({ h: new Host('gate', { id: i, yes, no, quiet: pure }), yes, no, pure, way, kinds: kinds(), past: 0, next: new Uint8Array(16).fill(1), wrong: 0, tail: [], beats: 0, each: 0 }));
      const need = [30, 40, 52][w] * BATCH, piles: Pile[] = []; let id = 0, at = 100;
      for (let t = 0; t < T; t++) {
        if (w === 2 && t && t % 40 === 0) { const a = gates.filter(g => !g.pure), ws = a.map(g => g.way); a.forEach((g, i) => { g.way = ws[(i + 1) % a.length]; g.kinds = kinds() }) }
        const p: Pile = { at, due: at + need * [3, 4, 5][w], mail: [], left: BATCH }; at += need;
        for (let i = 0; i < BATCH; i++) { const kind = Math.floor(r.rnd() * 4); p.mail.push({ h: new Host('letter', { id: ++id, kind: KINDS[kind], due: p.due }), id, kind, ways: gates.map(g => g.way === 0 ? r.rnd() < .5 : g.way === 1 ? r.rnd() < .02 : g.way === 2 ? g.kinds.includes(kind) : g.way === 3 ? id % 3 === 0 : id % 4 < 2), st: new Uint8Array(gates.length), left: gates.length, pile: p }) } piles.push(p);
      }
      r.total = T * BATCH; r.dawn = at + need * 6; r.world = { gates, piles, next: 0, real: new Map<Host, any>([...gates.map(g => [g.h, g] as [Host, any]), ...piles.flatMap(p => p.mail.map(m => [m.h, m] as [Host, any]))]), gone: 0, mark: 0, own: 0, hist: [] as number[] };
    },
    consts: r => ({ GATES: tup(r.world.gates.map((g: Gate) => g.h)) }),
    api: r => {
      const w = () => r.world, find = (h: Val, k: string, f: string) => { const x = w().real.get(h); return x && h.kind === k ? x : raise('TypeError', `${f}() needs a ${k}, not ${typeName(h ?? null)}`) };
      const two = (a: Val, b: Val, f: string): [Mail, Gate] => { const m: Mail = find(a, 'letter', f), g: Gate = find(b, 'gate', f); if (m.st[g.h.at.id] === 2) raise('ValueError', `letter ${m.id} is already through gate ${g.h.at.id}`); return [m, g] };
      const pass = (m: Mail, g: Gate) => { m.st[g.h.at.id] = 2; g.each = g.each ? g.each * .98 + g.beats * .02 : g.beats; g.beats = 0; if (--m.left) return; const late = r.vm.now > m.pile.due; if (late) { r.late++; r.blame(`letter ${m.id} came through the last gate ${r.vm.now - m.pile.due} ticks late`) } else r.good++; if (!(m.id & 7)) r.emit('send', { road: (m.id >> 3) % 40, late }) };
      return {
        clock: () => r.vm.now,
        next_tray: () => { r.spend(1); const s = w(), p: Pile = s.piles[s.next]; if (!p) return raise('RuntimeError', 'no more trays will come tonight. Some letters are not through all gates yet'); if (s.next) { const n = (r.vm.now - r.waited - s.mark - s.gone) / BATCH; s.own = s.own ? s.own * .8 + n * .2 : n } rest(r, p.at); s.mark = r.vm.now - r.waited; s.gone = 0; s.next++; let k = 0; while (s.next + k < s.piles.length && s.piles[s.next + k].at <= r.vm.now) k++; keep(s.hist, k, 60); return new List(p.mail.map(m => m.h)) },
        fork: (_v, [a, b]) => {
          const [m, g] = two(a, b, 'fork'), i = g.h.at.id; if (m.st[i]) raise('ValueError', `you already know the answer for letter ${m.id} at gate ${i}. Now walk()`); const yes = m.ways[i], c = g.next[g.past], miss = c > 1 !== yes; m.st[i] = 1;
          g.next[g.past] = yes ? Math.min(3, c + 1) : Math.max(0, c - 1); g.past = (g.past << 1 | +yes) & 15; if (miss) { g.wrong++; r.blame(`the machine guessed wrong at gate ${i} and threw away ${WRONG} beats`) } keep(g.tail, [yes, miss], 40); s_(g, miss ? WRONG : 1); return yes;
        },
        walk: (_v, [a, b, x]) => { const [m, g] = two(a, b, 'walk'), i = g.h.at.id; if (!m.st[i]) raise('ValueError', `nobody has looked which way letter ${m.id} goes at gate ${i}. Call fork() first`); if (typeof x !== 'boolean') raise('TypeError', `the answer is True or False, as fork() gave it, not ${typeName(x ?? null)}`); if (x !== m.ways[i]) raise('ValueError', `letter ${m.id} goes the other way at gate ${i}`); s_(g, x ? g.yes : g.no); pass(m, g); return null },
        both: (_v, [a, b]) => { const [m, g] = two(a, b, 'both'); if (!g.pure) raise('ValueError', `gate ${g.h.at.id} rings a bell on each side, and a bell cannot be unrung. both() works only where gate.quiet is True`); g.tail = []; s_(g, g.yes + g.no + 2); pass(m, g); return null },
        wrong: (_v, [b]) => find(b, 'gate', 'wrong').wrong,
      };
      function s_(g: Gate, n: number) { g.beats += n; w().gone += n; r.spend(n) }
    },
    view: r => {
      const s = r.world, bad = (g: Gate) => g.tail.filter(x => x[1]).length; let g: Gate = s.gates[0]; for (const x of s.gates as Gate[]) if (bad(x) > bad(g)) g = x;
      return [
        { kind: 'cells', label: `Gate ${g.h.at.id}, its last answers (y or n) in the order you asked. Red: the machine guessed wrong`, v: g.tail.map(x => x[0] ? 'y' : 'n'), bad: g.tail.flatMap((x, i) => x[1] ? [i] : []) },
        { kind: 'bars', label: 'Ticks for one letter at each gate, and for sorting and loops (own). Marked: both() is allowed', v: [...s.gates.map((x: Gate) => x.each), s.own].map(x => Math.round(x * 10) / 10), names: [...s.gates.map((x: Gate) => String(x.h.at.id)), 'own'], max: 30, mark: s.gates.flatMap((x: Gate, i: number) => x.pure ? [i] : []) },
        { kind: 'line', label: 'Trays waiting behind this one', v: s.hist.slice() },
      ];
    },
    hints: ['The first panel shows the gate with the most red. Every red answer cost 20 ticks, and the work itself is often only 2. Is there a pattern in the y and n of that gate, or none at all?',
      'There are three different troubles. At one gate the answers are like a coin. At one they belong to letter.kind, but the kinds come mixed. At one they follow the order of the tray. What would you do about each of them?',
      'Like a coin, and both sides short: do both sides, and there is no guess. Decided by the kind: put all letters of one kind behind each other, and the machine is wrong only where the kind changes. Do this once for a tray, not at every gate, because sorting costs time too. But at a gate that follows the order of the tray, this destroys the pattern. And a side with 60 ticks of work that is hardly ever needed should never be done for nothing. So each gate needs its own way, and wrong() tells you if you chose badly.',
      '# mixed   = the tray as it came\n# grouped = the same letters, kind by kind\n# for gate in GATES:\n#     if gate.quiet and both sides are short:\n#         both() for every letter\n#     else:\n#         order = mixed or grouped, whichever had fewer\n#                 wrong guesses at this gate\n#         before = wrong(gate)\n#         fork() and walk() for every letter in order\n#         remember wrong(gate) - before for this order\n#     every tenth tray, try the other order once.  Why?'],
    card: { name: 'Branch prediction, sorted data and branchless code', plain: 'A processor guesses every if and runs ahead. A right guess is nearly free, a wrong one costs 15 to 20 cycles. Make the answers easy to guess, or remove the question.', work: 'In C++, code without a branch is a conditional move (cmov), which the compiler often makes from std::min or from a ? b : c. Grouping work by type before a loop is the sorted tray. [[likely]] and a build with a profile (-fprofile-use) tell the compiler what you measured. On Linux, "perf stat -e branches,branch-misses" counts the red boxes. Branchless is not always faster: it does the work of both sides and must wait for the data, while a right guess does not wait. Real predictors remember far more than four answers, also from other branches, but no memory helps against a coin.', practise: 'In C++, add up all numbers of 128 or more in an array of random bytes, many times. Sort the array and do it again. If both are equally fast, look at the machine code: the compiler has removed the branch for you.', say: 'A loop over sorted data can be several times faster than the same loop over mixed data. Why? And when is that no longer true?', twist: 'A binary search asks a question like a coin at every step. How would you write it without a branch, and when would that be the slower one?' },
    found: ['The last tray runs through, and at the gates there is almost no red. Piet turns the sheet over and counts the other side as well.', 'Next to gate 0 hangs an old card: "Guesses, right and wrong." The wrong column is short and very neat. Somebody here was proud of being wrong so rarely.'],
  },
  {
    id: 'one-writer', title: 'One writer', place: 'network', storm: .3, job: 'Hand messages from one core to another', need: [1, .99, .99], sizes: ['20 messages', '800 messages', '4,000 messages'], par: 501, words: ['Handed over', 'Late or broken', 'Still to come'],
    brief: ['At the end of the short wire sit two cores. Core A hears the messages, and core B acts on them. Between them lies one small shared memory. "No lock," says Piet. "A lock takes longer than my whole wire."',
      'You write two classes. Writer.send(message) runs on core A. It returns True when the message is in the memory, or False when there is no room. Then the same message is offered again. Reader.receive() runs on core B and returns the next message, or None. Every message must come out once, in order, at most 3,000 ticks after it came. The memory has WORDS words in lines of 8, and all of them hold 0 at the start. A word holds a number, a message or None. Each core runs its own copy of your program, so they share nothing but this memory. Sometimes core B is called away for 1,500 ticks.',
      'One tick is one nanosecond. Reading a word costs 1 tick. If the other core has written on that line since, the line must travel first, and that takes 70 more. A write costs 1 tick and does not wait. The other core sees it later, when the line has come over. So on a busy machine two writes can become visible in the wrong order, and a core can do its second read before its first. Two calls forbid this. store_release(): everything this core read or wrote before is finished first. load_acquire(): nothing this core reads afterwards can happen earlier. Dusk is not busy.'],
    calls: [
      ['Writer.send(message)', 'you write this', 'Runs on core A. Return True or False'],
      ['Reader.receive()', 'you write this', 'Runs on core B. Return a message or None'],
      ['load(word)', '1 tick, 70 more if the line must travel', 'What this core sees in a word, from 0 to WORDS - 1'],
      ['store(word, value)', '1 tick', 'Write into a word. The other core sees it later. When 10 writes are not visible yet, the core waits'],
      ['load_acquire(word)', 'like load()', 'A read that comes before all later reads of this core'],
      ['store_release(word, value)', '1 tick', 'A write that becomes visible after everything this core did before'],
      ['WORDS', 'free', 'How many words the memory has. Words 0 to 7 are the first line'],
    ],
    driver: '_w = Writer()\n_ready(_side()())\nwhile _open():\n    if _turn() == 0:\n        _sent(_w.send(_next()))\n    else:\n        _got(_core().receive())\n',
    start: `# Word 0 counts what was written, word 1 counts what was read.
SIZE = 64
FIRST = 8

class Writer:
    def send(self, message):
        head = load(0)
        if head - load(1) == SIZE:
            return False
        store(FIRST + head % SIZE, message)
        store(0, head + 1)
        return True

class Reader:
    def receive(self):
        tail = load(1)
        if load(0) == tail:
            return None
        message = load(FIRST + tail % SIZE)
        store(1, tail + 1)
        return message
`,
    setup(r, w) {
      const N = [20, 800, 4000][w], msgs: Msg[] = [], pauses: number[] = []; let t = 200, burst = 0, thin = true;
      for (let i = 0; i < N; i++) { msgs.push({ h: new Host('message', { says: VILLAGES[Math.floor(r.rnd() * 40)] }), n: i, at: Math.round(t), k: -1, took: 0, bad: '' }); if (!w) t += 1500 + r.rnd() * 1000; else { if (burst-- <= 0) { thin = w < 2 || r.rnd() < .65; burst = thin ? 10 + Math.floor(r.rnd() * 30) : 150 + Math.floor(r.rnd() * 150); t += [0, 1000, 4000][w] * (1 + r.rnd()) } t += r.rnd() * (thin ? 240 : 50) } }
      if (w) for (let p = 4000 + r.rnd() * 4000; p < t; p += [0, 20000, 9000][w] * (.7 + r.rnd() * .6)) pauses.push(p);
      const core = (): Core => ({ last: new Map(), t: 0, floor: 0, from: 0, end: 0, open: [], reads: [], loose: [] });
      r.total = N; r.dawn = Math.round(t * [2.4, 2.5, 2.6][w] + 20000); r.world = { N, due: [3000, 3000, 3000][w], busy: w > 0, msgs, pauses, cores: [core(), core()], c: 0, t0: 0, mem: Array.from({ length: WORDS }, () => [] as Seen[]), has: new Uint8Array(WORDS / 8).fill(3), one: new Uint8Array(WORDS / 8), trips: new Int32Array(WORDS), slot: Array(WORDS).fill(null), next: 0, sent: [] as Msg[], got: 0, sum: 0, seen: new Map(msgs.map(m => [m.h, m])), tail: [] as Msg[], wrong: 0, red: -1, ghost: 0, reader: null, last: -1 };
    },
    consts: () => ({ WORDS }),
    api: r => {
      const w = () => r.world, me = (): Core => w().cores[w().c], now = () => me().t + r.vm.now - w().t0;
      const word = (x: Val) => int(x, 'the word', 0, WORDS - 1);
      const trip = (c: number, i: number, own: boolean) => { const s = w(), l = i >> 3, bit = 1 << c; if (own ? s.one[l] && s.has[l] === bit : s.has[l] & bit) return 0; if (s.has[l]) s.trips[i]++; s.has[l] = own ? bit : s.has[l] | bit; s.one[l] = +own; return TRIP + (s.busy ? Math.floor(r.rnd() * 50) : 0) };
      const read = (x: Val, acq: boolean): Val => {
        const s = w(), i = word(x), k = me(), from = now(), d = trip(s.c, i, false) && TRIP; r.spend(1 + d); const t = now(), of = acq || !s.busy ? t : Math.max(k.floor, k.last.get(i) ?? 0, from - k.end < 40 ? k.from + Math.floor(r.rnd() * TRIP) : t);
        if (acq) k.floor = t; k.from = from; k.end = t; let v: Val = 0; for (const e of s.mem[i]) if (e.by === s.c || e.at <= of) { v = e.v; k.last.set(i, e.at) } if (s.c === 1 && s.seen.has(v)) { k.reads.push([i, t]); s.last = i } return v;
      };
      const write = (x: Val, v: Val, rel: boolean) => {
        const s = w(), i = word(x), k = me(); if (typeof v !== 'number' && v !== null && !s.seen.has(v)) raise('TypeError', `a word holds a whole number, a message or None, not ${typeName(v ?? null)}`); if (v === undefined) raise('TypeError', 'the value is missing: nothing was given');
        k.open = k.open.filter(a => a > now()); if (k.open.length >= PENDING) { r.spend(Math.max(1, Math.ceil(Math.min(...k.open) - now()))); k.open = k.open.filter(a => a > now()) } r.spend(1); const t = now(), h: Seen[] = s.mem[i]; let at = t + trip(s.c, i, true); if (h.length) at = Math.max(at, h[h.length - 1].at + 1); if (rel) at = Math.max(at, ...k.open.map(a => a + 1));
        k.open.push(at); h.push({ v, at, by: s.c }); const old = Math.min(t, s.cores[1 - s.c].t) - 500; while (h.length > 1 && h[1].at < old) h.shift();
        const other: Core = s.cores[1 - s.c]; for (const [j, until] of other.loose) if (j === i && t < until && s.slot[i]?.k >= 0) { const m: Msg = s.slot[i]; if (!m.bad) { m.bad = 'torn'; s.wrong++; s.red = i; if (m.took <= s.due) r.good--; else r.late--; r.lost++; r.blame(`word ${i} was filled again while the reader was still copying the message out of it`) } }
        if (s.c === 1 && s.busy) { if (rel) k.loose = []; else k.loose = [...(k.loose ?? []).filter((q: any) => q[1] > t), ...k.reads.filter(q => q[1] + LOOSE > t).map(q => [q[0], q[1] + LOOSE] as [number, number])] } if (s.c === 1) k.reads = [];
        return null;
      };
      return {
        _open: () => r.left > 0,
        /** Core B runs its own copy of the player's file. So a list or a class that both could reach does not exist, as on real cores without shared memory. */
        _side: () => { const b = new VM(r.code, r.vm.natives, { lib: r.lib }); b.limit = r.dawn; b.rnd = r.vm.rnd; b.run(); return b.g.get('Reader') ?? raise('NameError', "there is no class Reader yet. Core B needs it") },
        _ready: (_v, [x]) => { const s = w(); s.reader = x; s.t0 = r.vm.now; return null },
        _core: () => w().reader,
        _turn: () => {
          const s = w(), a: Core = s.cores[0], b: Core = s.cores[1]; const m: Msg = s.msgs[s.next], ta = m ? Math.max(a.t, m.at) : Infinity; s.c = ta <= b.t ? 0 : 1; if (!s.c) a.t = ta;
          else if (s.pauses.length && b.t >= s.pauses[0]) { s.pauses.shift(); b.t += PAUSE; r.waited += PAUSE; r.vm.sleep(PAUSE) } s.t0 = r.vm.now; return s.c;
        },
        _next: () => w().msgs[w().next].h,
        _sent: (_v, [x]) => { const s = w(), m: Msg = s.msgs[s.next]; if (typeof x !== 'boolean') raise('TypeError', `send() must return True or False, not ${typeName(x ?? null)}`); tidy(); if (x) { m.k = s.sent.length; s.sent.push(m); s.next++ } else { s.cores[0].t += 5; r.vm.sleep(5); r.waited += 5 } return null },
        _got: (_v, [x]) => {
          const s = w(), t = now(); tidy(); if (x === null || x === undefined) { s.cores[1].t += 10; r.waited += 10; r.vm.sleep(10); return null } const m: Msg | undefined = s.sent[s.got++], g: Msg | undefined = s.seen.get(x); if (!m) { s.ghost++; r.blame('receive() returned something before anything was sent'); if (s.ghost > 20) r.lost += r.left; return null }
          m.took = t - m.at; s.sum += m.took; keep(s.tail, m, 36); if (g === m) { if (s.last >= 0) s.slot[s.last] = m; if (m.took > s.due) { r.late++; r.blame(`message ${m.n + 1} reached the reader ${Math.round(m.took)} ticks after it came`) } else r.good++; if (!(m.n & 3) || s.N < 100) r.emit('send', { road: m.n % 40, late: m.took > s.due }) }
          else { m.bad = !g ? 'empty' : g.n < m.n ? 'old' : 'lost'; s.wrong++; s.red = s.last; r.lost++; r.emit('lost', { road: m.n % 40 }); r.blame(!g ? `the reader took ${typeof x === 'number' ? x : typeName(x)} out of word ${s.last < 0 ? '?' : s.last}. Message ${m.n + 1} was not visible there yet` : g.n < m.n ? `the reader got message ${g.n + 1} a second time. Message ${m.n + 1} was not visible in its word yet` : `message ${m.n + 1} was overwritten before anybody read it`) } return null;
        },
        load: (_v, [x]) => read(x, false), load_acquire: (_v, [x]) => read(x, true), store: (_v, [x, v]) => write(x, v, false), store_release: (_v, [x, v]) => write(x, v, true),
      };
      function tidy() { me().t = now(); w().t0 = r.vm.now }
    },
    judge: r => { const s = r.world, n = s.wrong + s.ghost; return n ? `${n} message${n === 1 ? ' was' : 's were'} old, torn or missing` : s.sent.length && !s.got ? 'core B never got a message. Each core has its own copy of your variables, and only the words of the memory are shared' : '' },
    score: r => Math.round(r.world.sum / Math.max(1, r.world.got)), unit: 'ns from the wire to the reader, on average',
    view: r => {
      const s = r.world, top = Array.from(s.trips as Int32Array, (v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 8).filter(x => x[0]).sort((a, b) => a[1] - b[1]);
      return [
        { kind: 'grid', label: `The memory, one line per row. Bright: waiting to be read. Red: the last mistake, ${s.wrong} so far`, w: 8, v: s.mem.map((h: Seen[], i: number) => { if (i === s.red) return 3; if (!h.length) return 0; const m: Msg | undefined = s.seen.get(h[h.length - 1].v); return !m ? 1 : m.took ? 4 : 2 }) },
        { kind: 'bars', label: `Ticks from the wire to the reader for the last messages. The limit is ${s.due}. Red: late or broken`, v: s.tail.map((m: Msg) => Math.round(m.took)), limit: s.due, max: s.due, bad: s.tail.flatMap((m: Msg, i: number) => m.bad || m.took > s.due ? [i] : []) },
        { kind: 'bars', label: 'How often a line had to travel, for the words that caused it most', v: top.map(x => x[0]), names: top.map(x => String(x[1])) },
      ];
    },
    hints: ['At midnight, messages come out twice or empty. The count said that there is a message, and in its word there was still the old one. How can core B see the second write of core A before the first?',
      'Both cores need a promise. Core A must promise that the message is visible before the count says so. What must core B promise about its two reads? And core B also gives something back: a free place. When is that place really free?',
      'With the right promises nothing breaks, but in the rush it is too slow. Look at the last panel: the two counts travel all night. Core A asks how far the reader is before every message, although an older answer would do. If you know that 40 places were free a moment ago, how long can you go on without asking?',
      '# class Writer:\n#     self.head   how many I wrote. Only I change it\n#     self.tail   how many the reader had read, when I last asked\n#     send():\n#         looks full?  only then ask again, with load_acquire\n#         still full?  return False\n#         store the message\n#         ... the new count           which kind of store?\n# class Reader:  the mirror image\n#     looks empty?  only then ask again'],
    card: { name: 'Single producer, single consumer ring buffer with acquire and release', plain: 'Two cores can share a ring without a lock if each count has only one writer. Release publishes the data before the count, acquire reads the count before the data, and a remembered copy of the other count saves most trips.', work: 'In C++ the counts are std::atomic<size_t>, written with memory_order_release and read with memory_order_acquire, each on its own alignas(64). Trading systems, audio programs, network drivers and io_uring in Linux all hand over data in rings like this. A plain write to a count would be a data race in C++, and then the program may do anything. An x86 processor keeps the order of its writes and of its reads, so a forgotten release may work for years, until the compiler reorders the code or somebody runs it on ARM. Tonight the delays are simulated, and nothing checks what the compiler would do.', practise: 'In C++, write this ring for ten million numbers with two std::threads, and check that they arrive in order. On Linux, build it with -fsanitize=thread, then change one release to relaxed and see what the tool says.', say: 'Why does the writer publish its count with release? Tell exactly what the reader could see without it.', twist: 'Now two writers share the ring. Which line of your code breaks first, and what would a writer have to reserve before it writes?' },
    found: ['The last message crosses in less time than Piet needs to say its number. He says it anyway, and then once more.', 'Between the two cores somebody has glued a small paper sign: "One writes. One reads. Nobody apologises." Piet reads it aloud every morning. The machine on the far side of the street still sends him one empty message a day, at noon. He has never missed it.'],
  },
];
