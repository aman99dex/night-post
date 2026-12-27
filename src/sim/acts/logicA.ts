import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { Host, int, shuffle } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Sleeps without counting the time as work. */
const rest = (r: Run, d: number) => { if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const share = (a: number, b: number) => Math.round(100 * a / Math.max(1, b));
const pick = <T>(r: Run, a: T[]) => a[Math.floor(r.rnd() * a.length)];
const items = (x: Val): Val[] | null => x instanceof List || x instanceof Tuple ? x.a : null;

// ---- only-nand: whole wishes out of one kind of part ----
/** How long the machine tries one finished board: time to look at it, never work. */
const TRY = 2500;
const INPUTS = 'abcdefgh', FULL = (1n << 256n) - 1n;
/** What each input says in each of the 256 cases, one bit for one case. */
const CASES = [...INPUTS].map((_, i) => { let x = 0n; for (let k = 0; k < 256; k++) if (k >> i & 1) x |= 1n << BigInt(k); return x });
type Part = { n: number; x: Part | null; y: Part | null; says: bigint; deep: number; name: string };
type Wish = string | [string, ...Wish[]];
type Done = { id: number; parts: Part[]; out: Part; room: number; steps: number; why: '' | 'room' | 'steps' | 'wrong'; row: string };
const TESTS: Record<string, (v: bigint[]) => bigint> = { all: v => v.reduce((a, b) => a & b), any: v => v.reduce((a, b) => a | b), odd: v => v.reduce((a, b) => a ^ b), not: v => FULL ^ v[0], if: v => v[0] & v[1] | (FULL ^ v[0]) & v[2] };
const kids = (w: Wish) => w.slice(1) as Wish[];
const says = (w: Wish): bigint => typeof w === 'string' ? CASES[INPUTS.indexOf(w)] : TESTS[w[0]](kids(w).map(says));
const tup = (w: Wish): Val => typeof w === 'string' ? w : new Tuple(w.map(x => tup(x as Wish)));
/** Builds a wish the way a careful person would, to know how much room is fair. rough builds it the way the starting code does. */
const fair = (wish: Wish, rough: boolean) => {
  type G = { k: string; of: G | null; deep: number }; const made = new Map<string, G>(); let n = 0;
  const part = (x: G, y: G): G => { const k = [x.k, y.k].sort().join(), old = made.get(k); if (old && !rough) return old; const g = { k: `g${++n}`, of: x.k === y.k ? x : null, deep: 1 + Math.max(x.deep, y.deep) }; made.set(k, g); return g };
  const no = (x: G) => x.of && !rough ? x.of : part(x, x), all = (x: G, y: G) => no(part(x, y)), any = (x: G, y: G) => part(no(x), no(y));
  const odd = (x: G, y: G) => { if (rough) return any(all(x, no(y)), all(no(x), y)); const m = part(x, y); return part(part(x, m), part(y, m)) };
  const fold = (f: (x: G, y: G) => G, a: G[]): G => rough ? a.reduce((x, y) => f(x, y)) : a.length < 2 ? a[0] : f(fold(f, a.slice(0, a.length >> 1)), fold(f, a.slice(a.length >> 1)));
  const go = (w: Wish): G => { if (typeof w === 'string') return { k: w, of: null, deep: 0 }; const v = kids(w).map(go); return w[0] === 'not' ? no(v[0]) : w[0] === 'if' ? any(all(v[0], v[1]), all(no(v[0]), v[2])) : fold(w[0] === 'all' ? all : w[0] === 'any' ? any : odd, v) };
  const out = go(wish); return { n, deep: out.deep };
};
/** All parts that the answer needs, inputs included. */
const behind = (out: Part) => { const seen = new Set<Part>([out]); for (const p of seen) for (const q of [p.x, p.y]) if (q) seen.add(q); return [...seen] };
const undoes = (p: Part) => p.x !== null && p.x === p.y && p.x.x !== null && p.x.x === p.x.y;

// ---- carry-the-one and remember-this: boards of small parts, each one step slow ----
const BOTH = 1, EITHER = 2, ODD = 3, FLIP = 4, NAND = 5, LOOSE = 6;
type Net = { k: number[]; a: number[]; b: number[]; of: Map<Host, number>; ins: number };
const net = (): Net => ({ k: [], a: [], b: [], of: new Map(), ins: 0 });
const lay = (s: Net, k: number, a = 0, b = 0) => { const h = new Host('wire', { number: s.k.length }); s.of.set(h, s.k.length); s.k.push(k); s.a.push(a); s.b.push(b); return h };
const input = (s: Net) => { s.ins++; return lay(s, 0) };
const wireOf = (s: Net, x: Val, f: string): number => { const i = s.of.get(x as Host); if (i !== undefined) return i; return raise(x instanceof Host && x.kind === 'wire' ? 'ValueError' : 'TypeError', x instanceof Host && x.kind === 'wire' ? `${f}() got a wire of another board. Every board is built with its own wires` : `${f}() needs a wire, not ${x === undefined ? 'nothing' : typeName(x)}`) };
/** The calls that solder one part. n is the board under the iron. */
const irons = (r: Run, n: () => Net): Record<string, (vm: any, a: Val[]) => Val> => Object.fromEntries(([['both', BOTH], ['either', EITHER], ['odd', ODD], ['part', NAND]] as [string, number][]).map(([f, k]) => [f, (_v: any, [x, y]: Val[]) => { const s = n(), i = wireOf(s, x, f), j = wireOf(s, y, f); r.spend(1); return lay(s, k, i, j) }]).concat([['flip', (_v: any, [x]: Val[]) => { const s = n(), i = wireOf(s, x, 'flip'); r.spend(1); return lay(s, FLIP, i, i) }]] as any));
/** Parts that the answer wires need, in the order they were soldered. */
const needed = (s: Net, out: number[]) => { const seen = new Set(out); for (const i of seen) if (s.k[i]) { seen.add(s.a[i]); if (s.k[i] < FLIP || s.k[i] === NAND) seen.add(s.b[i]) } return [...seen].filter(i => s.k[i] && s.k[i] !== LOOSE).sort((x, y) => x - y) };
const does = (k: number, x: number, y: number) => k === BOTH ? x & y : k === EITHER ? x | y : k === ODD ? x ^ y : k === FLIP ? ~x : ~(x & y);

type Adder = Net & { id: number; wide: number; steps: number; room: number; sums: [bigint, bigint, boolean][]; h: Host; go: number[]; out: number[]; deep: number[]; W: Int32Array; at: number };
/** Ticks for one step of a part, so that a sum can be watched while thinking stays small. */
const SLOW = 200;
const STEPS: [number, number][] = [[8, 20], [16, 23], [32, 27], [64, 31]];
/** The number that n wires mean, when the highest one counts as minus. */
const signed = (x: bigint, n: number) => x >> BigInt(n - 1) & 1n ? x - (1n << BigInt(n)) : x;
const short = (x: bigint) => { const s = String(x < 0n ? -x : x), t = s.length > 8 ? `${s[0]}.${s[1]}e${s.length - 1}` : s; return (x < 0n ? '-' : '') + t };

// ---- remember-this ----
type Keeper = Net & { id: number; size: number; back: number; add: number; beats: number; h: Host; go: number[]; out: number[]; every: number; V: Uint8Array; N: Uint8Array; data: number[]; save: number; beat: number; rest: number; n: number; fresh: number };
/** SPARE: the steps that the night has for one beat, on top of the time of the machine behind. */
const WARM = 3, STEP = 20, SPARE = [64, 62, 19];

// ---- what-next ----
/** The bridge has its own clock of beats. Each beat is BEAT ticks long, so thinking in the player's code never moves a car. */
const STATES = 512, ROLL = 6, OVER = 1, LIFT = 8, PASS = 5, BEAT = 400;
type Car = { at: number; s: 'line' | 'roll' | 'over'; t: number };

export const logicA: Night[] = [
  {
    id: 'only-nand', title: "One kind of part", job: "Build every order from one kind of part, small and quick", place: "yard", need: [1,0.95,0.95], sizes: ["6 orders","60 orders","400 orders"], par: 8813, words: ["Boards that work","Boards that fail","Orders left"],
    brief: ["In the harbour city of Lowmere stands a hall with one machine in it. The machine fills the hall, and it has not made a sound for years. Orrin Pell sits beside it with a cup of tea. He answers only yes or no. \"Is it broken?\" \"No.\" \"Is it finished?\" \"No.\"",
      "All its parts are the same, and there are crates of them. A part has two wires in and one wire out. The wire out says no when both wires in say yes. In every other case it says yes. Orders hang on the wall. Each one is a wish, such as ('any', 'a', ('not', 'b')): say yes when a says yes, or when b does not.",
      "Build each wish from parts and hand in the wire with the answer. A board has room for order.room parts, and only the parts behind your answer count. Every part also takes a moment. With more than order.steps parts in a row, the answer comes too late. One wire may lead to as many parts as you like. Of 100 boards, 5 may fail."],
    calls: [
      ["is_open()","free","True while there are orders left"],
      ["take()","2 ticks","Take the next order from the wall"],
      ["order.room, order.steps","part of the order","The most parts on this board, and the most in a row"],
      ["order.wish","part of the order","An input, 'a' to 'h', or a tuple: a kind, and then wishes. 'all': all of them say yes. 'any': at least one does. 'odd': one says yes, or three, or five. 'not': the one wish does not. ('if', c, x, y): what x says when c says yes, else what y says"],
      ["part(x, y)","1 tick","A new part. x and y are wires or the names of inputs, and may be the same. Returns the wire that comes out"],
      ["wire.steps","part of the wire","The most parts in a row on the way to this wire"],
      ["hand_in(order, wire)","10 ticks","Finish the order. The machine tries all cases"],
    ],
    start: `# Every order, from one kind of part.
def no(x):
    return part(x, x)

def both(x, y):
    return no(part(x, y))

def either(x, y):
    return part(no(x), no(y))

def odd(x, y):
    return either(both(x, no(y)), both(no(x), y))

def build(wish):
    if isinstance(wish, str):
        return wish                 # an input, 'a' to 'h'
    kind = wish[0]
    wires = [build(x) for x in wish[1:]]
    if kind == 'not':
        return no(wires[0])
    if kind == 'if':
        c, x, y = wires
        return either(both(c, x), both(no(c), y))
    rule = {'all': both, 'any': either, 'odd': odd}[kind]
    answer = wires[0]
    for wire in wires[1:]:
        answer = rule(answer, wire)
    return answer

while is_open():
    order = take()
    hand_in(order, build(order.wish))
`,
    setup(r, w) {
      const n = [6, 60, 400][w], orders: any[] = [];
      const leaf = (): Wish => { const x = pick(r, [...INPUTS]); return w && r.rnd() < .2 ? ['not', x] : x };
      const many = (n: number, f: () => Wish) => { const a: Wish[] = [], seen = new Set<string>(); while (a.length < n) { const x = f(), k = JSON.stringify(x); if (!seen.has(k)) { seen.add(k); a.push(x) } } return a };
      const grow = (d: number, twice: Wish | null): Wish => {
        if (!d) return leaf(); const kid = () => twice && r.rnd() < .4 ? twice : grow(Math.max(0, d - 1 - (r.rnd() < .3 ? 1 : 0)), twice), u = r.rnd(), down = Math.max(0, d - 1);
        if (u < .1) return ['not', grow(down, twice)]; if (u < .24) return ['if', ...many(3, kid)]; if (u < .42) return ['odd', ...many(2 + Math.floor(r.rnd() * (d > 1 ? 2 : 4)), kid)];
        return [u < .72 ? 'all' : 'any', ...many(2 + Math.floor(r.rnd() * (d > 1 ? 2 : 6)), kid)];
      };
      const easy: Wish[] = [['any', 'a', 'b'], ['all', ['not', 'a'], 'b'], ['any', 'a', ['all', 'b', 'c']], ['if', 'c', 'a', 'b'], ['odd', 'a', 'b'], ['not', ['any', 'a', 'b', 'c']]];
      for (let i = 0; i < n; i++) {
        let wish: Wish = easy[i % 6], g = fair(wish, !w);
        while (w) { const twice = r.rnd() < .5 ? grow(1, null) : null; wish = grow(w === 1 ? 2 : 2 + Math.floor(r.rnd() * 2), twice); const v = says(wish); if (v === 0n || v === FULL || typeof wish === 'string' || kids(wish).length < 1) continue; g = fair(wish, false); if (g.n >= 5 && g.n <= [0, 26, 46][w]) break }
        const room = w ? Math.ceil(g.n * 1.07) + 1 : g.n + 1, steps = Math.ceil(g.deep * 1.15) + 1; orders.push({ id: i + 1, room, steps, want: says(wish), h: new Host('order', { id: i + 1, wish: tup(wish), room, steps }), s: 0 });
      }
      r.total = n; r.dawn = n * (1500 + TRY) + 5000; r.world = { orders, by: new Map(orders.map(o => [o.h, o])), next: 0, made: 0, used: 0, wires: new Map<Host, Part>(), ins: [...INPUTS].map((c, i): Part => ({ n: 0, x: null, y: null, says: CASES[i], deep: 0, name: c })), last: null as Done | null, worst: null as Done | null, roomy: [] as number[], timely: [] as number[], fails: [0, 0, 0] };
    },
    api: r => {
      const w = () => r.world, wire = (x: Val, f: string): Part => { const i = typeof x === 'string' ? INPUTS.indexOf(x) : -1; if (typeof x === 'string') return x.length === 1 && i >= 0 ? w().ins[i] : raise('ValueError', `${f}() does not know the input '${x.slice(0, 20)}'. The inputs are 'a' to 'h'`); return w().wires.get(x) ?? raise('TypeError', `${f}() needs a wire or the name of an input, not ${x === undefined ? 'nothing' : typeName(x)}`) };
      return {
        take: () => { const s = w(); r.spend(2); const o = s.orders[s.next]; if (!o) raise('RuntimeError', 'there are no more orders. Hand in the ones you hold'); s.next++; o.s = 1; return o.h },
        part: (_v, [a, b]) => { const s = w(), x = wire(a, 'part'), y = wire(b, 'part'); r.spend(1); const p: Part = { n: ++s.made, x, y, says: FULL ^ (x.says & y.says), deep: 1 + Math.max(x.deep, y.deep), name: '' }, h = new Host('wire', { number: p.n, steps: p.deep }); s.wires.set(h, p); return h },
        hand_in: (_v, [h, x]) => {
          const s = w(), o = s.by.get(h); if (!o) raise('TypeError', `hand_in() needs an order from take(), not ${typeName(h ?? null)}`); if (o.s !== 1) raise('ValueError', o.s ? `order ${o.id} is already handed in` : `take order ${o.id} first`); const out = wire(x, 'hand_in'); r.spend(10); o.s = 2;
          const parts = behind(out), n = parts.filter(p => p.x).length, diff = out.says ^ o.want; let row = ''; if (diff) { let k = 0; while (!(diff >> BigInt(k) & 1n)) k++; const yes = [...INPUTS].filter((_, i) => k >> i & 1); row = yes.length ? `${yes.join(', ')} say${yes.length === 1 ? 's' : ''} yes and the others no` : 'every input says no' }
          const why = diff ? 'wrong' : n > o.room ? 'room' : out.deep > o.steps ? 'steps' : '', d: Done = { id: o.id, parts, out, room: o.room, steps: o.steps, why, row }; s.used += n; keep(s.roomy, share(n, o.room), 40); keep(s.timely, share(out.deep, o.steps), 40);
          if (parts.length <= 56) { s.last = d; if (why && (!s.worst || parts.length < s.worst.parts.length)) s.worst = d }
          rest(r, TRY); if (!why) { r.good++; r.emit('light', { road: o.id % 40 }); return null }
          r.lost++; s.fails[why === 'wrong' ? 0 : why === 'room' ? 1 : 2]++; r.emit('dark', { road: o.id % 40 }); r.blame(why === 'wrong' ? `order ${o.id} gives the wrong answer when ${row}` : why === 'room' ? `order ${o.id} needs ${n} parts, and its board has room for ${o.room}` : `order ${o.id} has ${out.deep} parts in a row, and only ${o.steps} have time to answer`); return null;
        },
      };
    },
    score: r => r.world.used, unit: 'parts used',
    view: r => {
      const s = r.world, d: Done | null = s.worst ?? s.last, bars = [{ kind: 'bars' as const, label: `Room your last boards took, in percent. Over 100 does not fit. That happened ${s.fails[1]} times`, v: s.roomy.slice(), limit: 100, bad: s.roomy.flatMap((x: number, i: number) => x > 100 ? [i] : []) }, { kind: 'bars' as const, label: `Parts in a row, in percent of the time allowed. Too slow: ${s.fails[2]} times`, v: s.timely.slice(), limit: 100, bad: s.timely.flatMap((x: number, i: number) => x > 100 ? [i] : []) }];
      if (!d) return bars; const all = d.parts.slice().sort((a, b) => a.deep - b.deep || a.n - b.n || (a.name < b.name ? -1 : 1)), at = new Map(all.map((p, i) => [p, i])), n = all.filter(p => p.x).length, seen = new Set<string>(), red = new Set<Part>(), row = new Map<number, number>(), size = new Map<number, number>();
      for (const p of all) { size.set(p.deep, (size.get(p.deep) ?? 0) + 1); if (!p.x) continue; if (undoes(p)) { red.add(p); red.add(p.x) } const k = [at.get(p.x), at.get(p.y!)].sort().join(); if (seen.has(k)) red.add(p); seen.add(k) }
      const long = new Set<Part>(); if (d.why === 'steps') for (let p: Part | null = d.out; p; p = !p.x ? null : p.x.deep >= p.y!.deep ? p.x : p.y) long.add(p);
      const nodes = all.map(p => { const k = row.get(p.deep) ?? 0; row.set(p.deep, k + 1); return { x: d.out.deep ? p.deep / d.out.deep : 0, y: (k + .5) / size.get(p.deep)!, name: p.name, s: (long.has(p) ? 2 : red.has(p) ? 3 : p === d.out ? 4 : p.x ? 1 : 0) as 0 | 1 | 2 | 3 | 4 } });
      const edges = all.flatMap(p => p.x ? [...new Set([p.x, p.y!])].map(q => ({ a: at.get(q)!, b: at.get(p)!, s: (long.has(p) && long.has(q) && q.deep === p.deep - 1 ? 2 : 0) as 0 | 2 })) : []);
      return [{ kind: 'graph', label: d.why === 'wrong' ? `Order ${d.id} is wrong when ${d.row}` : d.why === 'steps' ? `Order ${d.id} is too slow: ${d.out.deep} in a row, ${d.steps} allowed. Yellow: the longest way` : `Order ${d.id}${d.why ? ' does not fit' : ''}: ${n} parts, room for ${d.room}. ${red.size ? 'Red: undone by the next one, or built twice' : 'Blue: the answer'}`, nodes, edges }, ...bars];
    },
    hints: ["Look at the picture of the board that failed. The red parts are parts you did not need. Follow the wires around two red ones in a row: what does the second one do to the work of the first?",
      "Turning a wire round and then round again gives the wire you had before. How could your code notice that it already has that wire? And what happens when the same wish stands in two places of one order?",
      "Keep two notes for each order. One says which wire comes out of which two wires, so you never build the same part twice. The other says which wire is the opposite of which, in both directions. For the time, look at seven wires in one 'all'. You add them one after another. In a cup match with eight teams, how many rounds are there?",
      "made = {}        # (x, y) -> the wire that comes out\nopposite = {}    # wire -> the wire that says the other thing\n\ndef no(x):\n    if x not in opposite:\n        turned = join(x, x)      # join() is part(), with a look into made\n        opposite[x] = turned\n        opposite[turned] = ...   # this line saves the most parts\n    return opposite[x]\n\n# For a long row of wires:\n#   split it in the middle, do both halves,\n#   and join the two answers with one rule"],
    card: {
      name: "NAND logic and logic synthesis",
      plain: "One kind of gate, NAND, is enough to build every other gate. Good circuits come from three habits: never invert twice, never build the same thing twice, and make trees instead of rows.",
      work: "In the usual chips a NAND gate has 4 transistors. An AND gate has 6, because it is a NAND with an inverter behind it. So the simple gate is the one that sounds strange. The programs that turn hardware code into chips do what you did, with millions of gates. They keep a table of every gate built so far, they cancel double inverters, and they balance long rows into trees. Compilers do the same with your code and call it common subexpression elimination. Tonight every part is equally fast and may feed any number of others. In a real chip, a gate that feeds many others gets slower.",
      practise: "Play the first ten levels of NandGame in a browser. Then print every step of your own code for one order, and check by hand that no part can go.",
      say: "Why is NAND enough to build every circuit? Build NOT, AND and OR from it aloud, and count the gates.",
      twist: "Orrin has an 'odd' for two wires on his desk that uses only 4 parts. \"May I see inside?\" \"No.\" The starting code needs 5, even when it wastes nothing. Can you find the one with 4?",
    },
    found: ["The last board clicks into the frame. Somewhere deep in the hall a small lamp comes on. \"Did I do that?\" you ask. Orrin looks at the lamp for a long time. \"Yes,\" he says.",
      "On the inside of the crate somebody has written a sum in chalk: how many parts the whole machine needs, and how many they had. The first number is much bigger. Under it stands: \"Then we will have to be clever.\""],
  },
  {
    id: 'carry-the-one', title: "Carry the one", job: "Build boards that add and take away before anyone reads the answer", place: "office", need: [1,1,1], sizes: ["1 board, 8 wide","4 boards, up to 24 wide","8 boards, up to 64 wide"], par: 6336, words: ["Right sums","Wrong sums","Sums left"],
    brief: ["Tonight the machine must learn to count. The small parts now come in packs: both, either, odd and flip. Each pack looks at its wires, thinks for one step, and then speaks. \"Can it already add?\" you ask. \"Yes,\" says Orrin. \"Correctly?\" \"No.\"",
      "Write build(board). It gets two numbers as wires, board.a and board.b, with the lowest place first, and returns the wires of the answer in the same order. When board.less says yes, the machine wants a minus b, else a plus b. One board must do both, because that wire changes all the time.",
      "A board has a fixed number of wires, so below zero it counts back from the top, as a clock goes back from twelve to eleven. Minus one is a yes on every wire. The answer is read after board.steps steps, finished or not. A board has room for board.room parts. The machine then does its real work with your boards, and one wrong sum is one too many."],
    calls: [
      ["build(board)","you write this","Called once for each board. Returns a list of board.wide wires, lowest place first"],
      ["board.a, board.b, board.less","part of the board","The wires that come in: two numbers, and one wire that says yes for a minus b"],
      ["board.wide, board.steps, board.room","part of the board","How many places a number has, when the answer is read, and the most parts"],
      ["both(x, y)","1 tick","A part that says yes when both wires say yes. One step"],
      ["either(x, y)","1 tick","Yes when at least one wire says yes. One step"],
      ["odd(x, y)","1 tick","Yes when exactly one wire says yes. One step"],
      ["flip(x)","1 tick","The opposite of the wire. One step"],
    ],
    start: `# As on paper: from the lowest place to the highest.
def build(board):
    answer = []
    carry = None
    for a, b in zip(board.a, board.b):
        half = odd(a, b)
        if carry is None:
            answer.append(half)
            carry = both(a, b)
        else:
            answer.append(odd(half, carry))
            carry = either(both(a, b), both(half, carry))
    return answer
`,
    driver: 'while _open():\n    _b = _board()\n    _plug(_b, build(_b))\n    while _sum():\n        pass\n',
    setup(r, w) {
      const wide = [[8], [12, 16, 20, 24], [16, 24, 29, 32, 48, 53, 64, 64]][w], each = [16, 40, 60][w];
      const boards = (w ? shuffle(wide, r.rnd) : wide).map((n: number, i: number): Adder => {
        const s = net(), a = Array.from({ length: n }, () => input(s)), b = Array.from({ length: n }, () => input(s)), less = input(s), top = 1n << BigInt(n), all = top - 1n, q = top >> 2n, any = () => { let x = 0n; for (let k = 0; k < n - 1; k++) x = x << 1n | BigInt(r.rnd() < .5 ? 1 : 0); return x - q & all }, few = (m: number) => BigInt(Math.floor(r.rnd() * m));
        const steps = STEPS.find(x => n <= x[0])![1], room = n * (5 * Math.ceil(Math.log2(n)) + 10);
        const sums = Array.from({ length: each }, (_, k): [bigint, bigint, boolean] => { if (!w) return [BigInt(Math.floor(r.rnd() * 64)), BigInt(Math.floor(r.rnd() * 60)), false]; const u = r.rnd(); if (k % 2) return u < .5 ? [any(), any(), false] : u < .8 ? [few(200), few(200), false] : [q - 1n - few(50), few(100), false]; if (u < .6) return [few(60), few(60), true]; const x = any(); return u < .8 ? [x, x - few(9) & all, true] : [x, any(), true] });
        return Object.assign(s, { id: i + 1, wide: n, steps, room, sums, go: [], out: [], deep: [], W: new Int32Array(0), at: 0, h: new Host('board', { number: i + 1, wide: n, a: new Tuple(a), b: new Tuple(b), less, steps, room }) });
      });
      r.total = each * boards.length; r.dawn = boards.reduce((n: number, b: Adder) => n + each * b.steps * SLOW + 150 * b.room, 20000); r.world = { boards, next: 0, on: null as Adder | null, last: [] as [string, boolean][], word: '', wrong: [] as number[], took: [] as [number, number][] };
    },
    api: r => {
      const w = () => r.world, on = (): Adder => w().on ?? raise('RuntimeError', 'solder inside build(board), when a board lies in front of you');
      return {
        ...irons(r, on),
        _open: () => r.left > 0,
        _board: () => { const s = w(); s.on = s.boards[s.next++] ?? raise('RuntimeError', 'there are no more boards'); s.wrong = []; return s.on.h },
        _plug: (_v, [, x]) => {
          const s = w(), b = on(), v = items(x); if (!v) raise('TypeError', `build() must return a list of ${b.wide} wires, lowest first, not ${typeName(x ?? null)}`); if (v!.length !== b.wide) raise('ValueError', `board ${b.id} is ${b.wide} wires wide, and build() returned ${v!.length}`);
          b.out = v!.map(q => wireOf(b, q, 'build')); b.go = needed(b, b.out); keep(s.took, [b.go.length, b.room], 8); const deep = new Int32Array(b.k.length); for (const i of b.go) deep[i] = 1 + Math.max(deep[b.a[i]], b.k[i] === FLIP ? 0 : deep[b.b[i]]); b.deep = b.out.map(i => deep[i]); b.W = new Int32Array(b.k.length); r.spend(20);
          // the board has been on for a while with nothing on its wires
          for (const i of b.go) b.W[i] = does(b.k[i], b.W[b.a[i]], b.W[b.b[i]]) ? -1 : 0; b.at = 0; if (b.go.length > b.room) { r.blame(`board ${b.id} has room for ${b.room} parts, and you used ${b.go.length}`); r.lost += b.sums.length; s.word = `${b.go.length} parts do not fit on board ${b.id}. It holds ${b.room}`; b.at = b.sums.length; r.emit('dark', { road: b.id }) } return null;
        },
        _sum: () => {
          const s = w(), b = on(), q = b.sums[b.at++]; if (!q) return false; const [x, y, less] = q, n = b.wide, T = b.steps, right = (less ? x - y : x + y) & (1n << BigInt(n)) - 1n;
          // Every part looks at its inputs one step late. One bit of W is one step, so a whole wave of changes is one line of sums.
          const run = (first: boolean) => { if (first) { for (let k = 0; k < n; k++) { b.W[k] = x >> BigInt(k) & 1n ? -1 : 0; b.W[n + k] = y >> BigInt(k) & 1n ? -1 : 0 } b.W[2 * n] = less ? -1 : 0 } for (const i of b.go) b.W[i] = does(b.k[i], b.W[b.a[i]], b.W[b.b[i]]) << 1 | old(i) }, old = (i: number) => b.W[i] >>> T & 1;
          const read = (t: number) => { let v = 0n; for (let k = n - 1; k >= 0; k--) v = v << 1n | BigInt(b.W[b.out[k]] >>> t & 1); return v };
          run(true); rest(r, T * SLOW); const got = read(T), ok = got === right, text = `${short(signed(x, n))} ${less ? '-' : '+'} ${short(signed(y, n))}`; s.wrong = b.out.flatMap((_, k) => (got ^ right) >> BigInt(k) & 1n ? [k] : []); keep(s.last, [text, ok], 8);
          if (ok) { r.good++; r.emit('send', { road: Number(r.good % 40), late: false }); return true }
          // Was it only read too early? Let a copy of the board go on until it is right, or quiet.
          const kept = b.W.slice(); let later = 0; for (let k = 1; k < 12 && !later; k++) { run(false); for (let t = 1; t <= T && !later; t++) if (read(t) === right) later = (k - 1) * T + t } b.W.set(kept);
          r.lost++; r.emit('lost', { road: r.lost % 40 }); s.word = `${text} ${n > 26 ? `is wrong in ${s.wrong.length} place${s.wrong.length === 1 ? '' : 's'}, from place ${s.wrong[0]} up` : `was read as ${short(signed(got, n))}`}. ${later ? `It was right ${later} steps later` : n > 26 ? 'More time would not help' : `Right would be ${short(signed(right, n))}`}`; r.blame(`board ${b.id}: ${s.word}`); return true;
        },
      };
    },
    score: r => r.world.boards.reduce((n: number, b: Adder) => n + b.go.length, 0), unit: 'parts soldered',
    view: r => {
      const s = r.world, b: Adder | null = s.on; if (!b || !b.deep.length) return [{ kind: 'cells', label: 'No board is in the machine yet', v: [] }];
      return [
        { kind: 'bars', label: `Board ${b.id}: steps until each place is sure, lowest first. It is read after ${b.steps}. Red: wrong`, v: b.deep.slice(), limit: b.steps, bad: s.wrong },
        { kind: 'cells', label: s.word || 'The last sums. Red: wrong', v: s.last.map((x: any) => x[0]), bad: s.last.flatMap((x: any, i: number) => x[1] ? [] : [i]) },
        { kind: 'bars', label: `Parts on your last boards, in percent of the room. This one: ${b.go.length} of ${b.room}`, v: s.took.map((x: number[]) => share(x[0], x[1])), limit: 100, bad: s.took.flatMap((x: number[], i: number) => x[0] > x[1] ? [i] : []) },
      ];
    },
    hints: ["Two things are wrong, one after the other. First read the red sums: do all of them have the same sign? When that is mended, look at the bars. Each bar is one place of the answer. What do they look like together, and where do they cross the line?",
      "For a minus b: flip every wire of b and count 1 + (flipped b) + b on paper. What comes out, in a machine with a fixed number of wires? Then the time. A place waits only for one thing: does a one come in from the right? Do 5 - 3 and see how far that news has to walk.",
      "Two facts about a place are known at once, without waiting. Does it make a one by itself? Would it let a one through that comes from the right? Now put two neighbours together into a block of two. The same two questions have an answer for the block. And for two blocks of two?",
      "# (makes, lets) for one place:    both(x, y), odd(x, y)\n# (makes, lets) for two blocks next to each other:\ndef join(left, right):\n    makes = either(left[0], ...)\n    lets = ...\n    return makes, lets\n\n# row[i] tells about the block that ends at place i.\n# First each block is 1 long.\nreach = 1\nwhile reach < board.wide:\n    # join row[i] with row[i - reach], for all i at once\n    reach *= 2        # why does this need so few rounds?\n\n# board.less can do two jobs here. One of them: it is\n# the one that comes in at the lowest place"],
    card: {
      name: "Carry look-ahead (parallel prefix adder) and two's complement",
      plain: "Ask every block whether it makes a carry or lets one through, and join the blocks in pairs. Then the carry needs about log n rounds and not n. Taking away is adding the flipped number and one more.",
      work: "Fast processors add in this way. That is why they can add two 64 bit numbers in one beat of the clock. The slowest way through a circuit is called the critical path, and it decides how fast the clock may be. Your first board was wrong only for some numbers. A processor that runs too fast fails in the same way: nearly always right, until one long carry comes. The pattern is useful in software too. If joining two blocks gives a block again, you can work on all blocks at once: running totals on a graphics card are made like this. Tonight every part takes the same time and wires are free. In a real chip the long wires cost time as well.",
      practise: "LeetCode 371 Sum of Two Integers, 67 Add Binary. In Python, print (5 + (~3 & 255) + 1) & 255 and explain each step.",
      say: "Why is a - b the same as a + (not b) + 1? And why does a computer need no separate circuit for it?",
      twist: "With 8 places, 100 + 100 comes out as -56. Add one wire that says \"this answer is false\". Look at the highest place only: the carry that comes in and the carry that goes out. When do they differ?",
    },
    found: ["A paper tape comes out of the wall, with sums on it. The machine has checked your boards against each other all night. The last line is 1 - 1. Under it is a zero, and Orrin puts the tape into his pocket. \"May I keep it?\" \"No.\"",
      "Between two old boards you find a pencil note: \"Works for all numbers we tried.\" Somebody else has written under it: \"Which ones did you not try?\""],
  },
  {
    id: 'remember-this', title: "Remember this", job: "Build boards that keep a number from one beat to the next", place: "yard", need: [1,1,1], sizes: ["1 board, 12 beats","5 boards, 200 beats","12 boards, 720 beats"], par: 19467, words: ["Beats kept","Beats lost","Beats left"],
    brief: ["The machine can add, but it forgets every answer at once. \"Did it ever remember anything?\" \"Yes.\" \"Where?\" Orrin drinks his tea. That was not a question for him. But on his desk lies one part whose own answer wire runs back into it.",
      "Write build(board). All boards hear one beat: board.beat says yes for half of the time and no for the other half. board.rest always says the opposite, at the same moment. When the beat turns to yes, look at board.save. If it says yes, take the number from the wires in board.data and show it. If not, go on showing the old one. Your wires must then stay as they are until the beat turns to yes again.",
      "Behind your board stands an old machine. It takes the number you show, adds a little, and puts the result on board.data for the next beat. It needs board.back steps for that. In that time board.data flickers, and in the rush board.save does too. build() returns two things: your wires, and how many steps one beat takes. Every board has its own best beat, and dawn does not wait for slow ones. The first three beats only wake the board up."],
    calls: [
      ["build(board)","you write this","Called once for each board. Returns (list of wires, steps for one beat). Half of the steps the beat says yes, then half no"],
      ["board.data","part of the board","The wires of the number that comes in, lowest first. You show as many"],
      ["board.beat, board.rest, board.save","part of the board","Three wires: the beat, its opposite, and yes when the number must be taken"],
      ["board.back","part of the board","Steps until the machine behind you has the next number on board.data, after yours has changed"],
      ["wire()","1 tick","A loose wire. You can use it before you know where it comes from"],
      ["solder(wire, source)","1 tick","Solder a loose wire to the wire it comes from. So a part can hear itself"],
      ["both(x, y)","1 tick","A part that says yes when both wires say yes. One step"],
      ["either(x, y)","1 tick","Yes when at least one wire says yes. One step"],
      ["odd(x, y)","1 tick","Yes when exactly one wire says yes. One step"],
      ["flip(x)","1 tick","The opposite of the wire. One step"],
      ["part(x, y)","1 tick","The part from the crates: no only when both say yes. One step"],
    ],
    start: `# While the door is open, the box takes the new bit. Else it keeps its own.
def box(new, door, shut):
    kept = wire()
    solder(kept, either(both(new, door), both(kept, shut)))
    return kept

def build(board):
    shown = []
    for bit in board.data:
        shown.append(box(bit, board.beat, board.rest))
    return shown, 40        # one beat takes 40 steps
`,
    driver: 'while _open():\n    _b = _board()\n    _plug(_b, build(_b))\n    while _beat():\n        pass\n',
    setup(r, w) {
      const far = [[6], [5, 8, 6, 9, 7], [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 46, 58]][w], backs = w ? shuffle(far, r.rnd) : far, beats = [12, 40, 60][w];
      const boards = backs.map((back: number, i: number): Keeper => {
        const s = net(), size = w ? [2, 3, 4, 5, 6, 8][Math.floor(r.rnd() * 6)] : 1, data = Array.from({ length: size }, () => input(s)), save = input(s), beat = input(s), rest = input(s), at = (h: Host) => s.of.get(h)!;
        return Object.assign(s, { id: i + 1, size, back, add: w ? 1 + 2 * Math.floor(r.rnd() * 2) : 0, beats, go: [], out: [], every: 0, V: new Uint8Array(0), N: new Uint8Array(0), data: data.map(at), save: at(save), beat: at(beat), rest: at(rest), n: 0, fresh: 0, h: new Host('board', { number: i + 1, data: new Tuple(data), save, beat, rest, back }) });
      });
      r.total = beats * boards.length; r.dawn = STEP * Math.round(boards.reduce((n: number, b: Keeper) => n + (beats + WARM) * (b.back + SPARE[w]) + 400, 0)); r.world = { w, boards, next: 0, on: null as Keeper | null, now: 0, trace: [] as { hi: boolean; busy: boolean; v: number; want: number }[], last: [] as [number, boolean][], word: '', tc: 0, was: 0, steps: 0 };
    },
    api: r => {
      const w = () => r.world, on = (): Keeper => w().on ?? raise('RuntimeError', 'solder inside build(board), when a board lies in front of you'), value = (b: Keeper) => b.out.reduce((v, i, k) => v | b.V[i] << k, 0);
      return {
        ...irons(r, on),
        wire: () => { r.spend(1); return lay(on(), LOOSE, -1, -1) },
        solder: (_v, [x, y]) => { const b = on(), i = wireOf(b, x, 'solder'), j = wireOf(b, y, 'solder'); r.spend(1); if (b.k[i] !== LOOSE) raise('ValueError', 'only a loose wire from wire() can be soldered. This one already comes out of a part'); if (b.a[i] >= 0) raise('ValueError', 'this wire is already soldered to something'); b.a[i] = j; return null },
        _open: () => r.left > 0,
        _board: () => { const s = w(); s.on = s.boards[s.next++] ?? raise('RuntimeError', 'there are no more boards'); return s.on.h },
        _plug: (_v, [, x]) => {
          const s = w(), b = on(), two = items(x), v = two && two.length === 2 ? items(two[0]) : null; if (!v) raise('TypeError', 'build() must return two things: a list with the answer wires, and the steps for one beat'); if (v!.length !== b.size) raise('ValueError', `board ${b.id} has ${b.size} data wires, and build() returned ${v!.length} answer wires`);
          const end = (i: number) => { let n = 0; while (b.k[i] === LOOSE) { if (b.a[i] < 0) raise('ValueError', 'one wire is still loose. solder() it to the part it should come from'); if (n++ > b.k.length) raise('ValueError', 'a loose wire is soldered in a circle, with no part in it'); i = b.a[i] } return i };
          const every = int(two![1], 'the steps for one beat', 4, 1e6), out = v!.map(q => wireOf(b, q, 'build')); b.go = needed(b, out); for (const i of b.go) { b.a[i] = end(b.a[i]); b.b[i] = end(b.b[i]) } b.out = out.map(end); b.every = every; b.V = new Uint8Array(b.k.length); b.N = new Uint8Array(b.k.length); r.spend(20);
          Object.assign(s, { now: 0, tc: 0, was: 0 }); b.n = -WARM; return null;
        },
        _beat: () => {
          const s = w(), b = on(); if (!b.every) raise('RuntimeError', 'this board is not in the machine yet'); if (b.n >= b.beats) return false; const P = b.every; if (r.vm.now + P * STEP > r.dawn) rest(r, P * STEP); s.steps += P; const { V, N, go, k, a } = b, bb = b.b, mask = (1 << b.size) - 1, old = value(b), kept = V[b.save], want = s.w ? kept ? old + b.add & mask : old : b.fresh; b.n++;
          const soon = b.n >= b.beats || s.w === 0 || r.rnd() < .6 ? 1 : 0, half = P >> 1, fresh = s.w ? 0 : Math.floor(r.rnd() * (mask + 1)), flash = s.w === 2, t0 = s.now;
          // The first beats only wake the board up: save says yes, and every data wire says no.
          for (let t = 0; t < P; t++, s.now++) {
            const hi = t < half, now = s.now; V[b.beat] = hi ? 1 : 0; V[b.rest] = hi ? 0 : 1; const v = value(b); if (v !== s.was) { s.was = v; s.tc = now } let busy = false;
            if (b.n < 0) V[b.save] = 1; else if (!s.w) { if (t === half) { b.fresh = fresh; V[b.save] = 1; b.data.forEach((i, j) => { V[i] = fresh >> j & 1 }) } }
            else {
              if (now >= s.tc + b.back) { const d = v + b.add; b.data.forEach((i, j) => { V[i] = d >> j & 1 }) } else if (now > 0) { busy = true; const u = Math.floor(r.rnd() * 256); b.data.forEach((i, j) => { V[i] = u >> j & 1 }) }
              if (!flash) { if (t === half) V[b.save] = soon } else if (t && now >= t0 + b.back) V[b.save] = soon; else if (t) { busy = true; V[b.save] = r.rnd() < .5 ? 1 : 0 }
            }
            keep(s.trace, { hi, busy, v, want }, 60);
            for (let g = 0; g < go.length; g++) { const i = go[g]; N[i] = does(k[i], V[a[i]], V[bb[i]]) & 1 } for (let g = 0; g < go.length; g++) V[go[g]] = N[go[g]];
          }
          rest(r, P * STEP); if (b.n <= 0) return true; const got = value(b), ok = got === want; keep(s.last, [got, ok], 8);
          if (ok) { r.good++; if (r.good % 4 === 0) r.emit('light', { road: r.good % 40 }) } else { r.lost++; r.emit('dark', { road: r.lost % 40 }); s.word = `Board ${b.id}, beat ${b.n}: it shows ${got}, right is ${want}. ${kept ? 'save said yes' : 'save said no'}`; r.blame(`board ${b.id}, beat ${b.n}: the board shows ${got}, but it should show ${want}`) } return true;
        },
      };
    },
    score: r => r.world.steps, unit: 'steps until the last beat',
    view: r => {
      const s = r.world, b: Keeper | null = s.on; if (!b || !s.trace.length) return [{ kind: 'cells', label: 'No board is in the machine yet', v: [] }]; const t = s.trace;
      return [
        { kind: 'line', label: `Board ${b.id}: the number it shows, step by step. Dashed: the right one. The machine behind needs ${b.back}`, v: t.map((x: any) => x.v), v2: t.map((x: any) => x.want) },
        { kind: 'cells', label: `Blue: beat says yes. Red: data or save flicker. Your beat: ${b.every} steps. The night has time for ${b.back + SPARE[s.w]}`, v: t.map((x: any) => x.hi ? 1 : 0), mark: t.flatMap((x: any, i: number) => x.hi ? [i] : []), bad: t.flatMap((x: any, i: number) => x.busy && !x.hi ? [i] : []), dim: t.flatMap((x: any, i: number) => x.hi ? [] : [i]) },
        { kind: 'cells', label: s.word || 'What it showed at the end of the last beats. Red: wrong', v: s.last.map((x: any) => x[0]), bad: s.last.flatMap((x: any, i: number) => x[1] ? [] : [i]) },
      ];
    },
    hints: ["Watch the line while the beat says yes. The number should change once and then stand still. Yours runs. Who tells it to go on?",
      "Your box is open for half of the beat. You show a new number, the machine behind you answers, and the door is still open. Think of a ship lock in a canal. The water never runs through it, and yet ships pass. How many gates does it have, and when are they open?",
      "Put a second box behind the first. The first is open while the beat rests, the second while the beat says yes. They are never open together, so nothing runs through. For save: do not touch the beat. A flicker on the beat is a new beat. Let the box take a number every time, and choose which one: the new one, or the one it already has.",
      "# Then the time. One beat must be long enough for this:\n#   the beat turns to yes, and my new number comes out   ... steps\n#   the machine behind me answers                         board.back\n#   the answer goes through my choice, into my first box  ... steps\n# Count your own parts on the longest way.\n\nmine = wire()\nnew = either(both(bit, board.save), both(..., flip(board.save)))\nfirst = box(new, board.rest, ...)\nsecond = box(first, ...)\nsolder(mine, second)"],
    card: {
      name: "Latch, flip-flop, register, set-up time",
      plain: "A latch is a door: open, or shut. A flip-flop is two doors that are never open together, so it takes a value only at the moment when the clock turns. A row of them is a register.",
      work: "Every number inside a processor sits in registers like yours. The clock can be no faster than the slowest round trip: out of the flip-flop, through the logic, and ready a little before the next beat. That little time before the beat is the set-up time. Nobody gave you a number for it tonight: it came out of your own parts. A choice in front of the flip-flop is called a clock enable. Chips also stop clocks to save power, but only with a special cell that keeps flickers away. One thing is missing here. If a real flip-flop reads a wire just while it changes, it can hang between yes and no for a while. So signals from outside, such as buttons, go through two flip-flops in a row first.",
      practise: "On paper: the output is ready 0.1 ns after the clock, the logic takes 0.35 ns, the set-up time is 0.05 ns. What is the fastest clock in GHz? Then make the logic twice as long.",
      say: "What is the difference between a latch and a flip-flop? What goes wrong if you build a counter from latches?",
      twist: "The machine behind you is now very fast: it answers in 0 steps. Your slow parts save you. What could go wrong if the first box closes a step too late? Engineers call this a hold problem, and no slower clock can mend it. Why not?",
    },
    found: ["The last board shows 1, then 0, then nothing new. It waits for the next beat. \"It remembers,\" you say. That is not a question, so Orrin does not answer. But he smiles.",
      "One of the old boards in the machine still shows a number. Nobody has changed it since the town went quiet. It has kept it for an empty hall, beat after beat, for years."],
  },
  {
    id: 'what-next', title: "What next", job: "Run the lifting bridge from nine boxes of memory", place: "river", storm: 0.4, need: [1,0.95,0.95], sizes: ["12 cars, 3 ships","170 cars, 15 ships","2,000 cars, 120 ships, and sparks"], par: 82, words: ["Across","Crashed or gone","Still coming"],
    brief: ["Where the harbour road meets the water stands a lifting bridge. The machine used to run it. \"Has anybody been hurt here?\" \"No.\" \"Has it ever crashed?\" Orrin looks at the paint on the bridge. \"Yes.\"",
      "Write step(state, bell, car, on, gap, flat, up). Every beat the machine looks at the bridge and wants four things from you: the next state, the road lamp, the ship lamp, and the motor. Nothing else is remembered. The state is one whole number below STATES, because the machine has nine boxes for it. It asks you only once about each case and burns your answer into a table.",
      "A car that leaves the line cannot stop. It reaches the bridge 6 beats later and is on it for one beat. The bridge needs 8 beats up and 8 down. A ship rings its bell for one beat when it arrives, and never again. While the ship lamp says go and the bridge is up, ships pass one after another, 5 beats each. Cars give up after 320 beats, ships after 300.",
      "In the rush the big motor throws sparks. A spark turns one of the nine boxes round, and your state is suddenly another number, maybe one that you never use. Then 10 crashes are allowed, and 3 of 100 ships may sail away. Before the rush there may be no crash at all. In all, 95 of 100 must get across."],
    calls: [
      ["step(state, bell, car, on, gap, flat, up)","you write this","Returns four things: next state, road lamp, ship lamp, motor. A lamp is True for go. The motor is 'up', 'down' or 'stop'"],
      ["STATES","free","How many states there are: 512. The machine starts in state 0"],
      ["state","part of the question","The number you gave back in the last beat, if no spark hit it"],
      ["bell","part of the question","True for one beat, when a ship arrives"],
      ["car","part of the question","True while a car stands at the line. While the road lamp says go, one of them leaves every 2 beats"],
      ["on","part of the question","True while a car is on the bridge. Cars on their way to it are not seen"],
      ["gap","part of the question","True while a ship is under the bridge"],
      ["flat, up","part of the question","True when the bridge is all the way down, or all the way up. Both False: it is moving, or it stopped half way"],
    ],
    start: `ROAD, RAISE, SHIPS, LOWER = 0, 1, 2, 3

# Gives back: next state, road lamp, ship lamp, motor
def step(state, bell, car, on, gap, flat, up):
    if state == ROAD:
        if bell:
            return RAISE, False, False, 'stop'
        return ROAD, True, False, 'stop'
    if state == RAISE:
        if up:
            return SHIPS, False, True, 'stop'
        return RAISE, False, False, 'up'
    if state == SHIPS:
        if gap:
            return SHIPS, False, False, 'stop'
        return LOWER, False, False, 'stop'
    if state == LOWER:
        if flat:
            return ROAD, True, False, 'stop'
        return LOWER, False, False, 'down'
    return state, False, False, 'stop'
`,
    driver: 'while _open():\n    _q = _beat()\n    if _q:\n        _burn(step(*_q))\n',
    setup(r, w) {
      const cars: number[] = [], ships: number[] = []; let t = 6;
      if (!w) for (let i = 0; i < 3; i++) { for (let k = 0; k < 4; k++) { cars.push(t); t += 14 + Math.floor(r.rnd() * 8) } ships.push(t); t += 50 }
      else {
        // Quiet hours, hours when boat follows boat, and market hours when the road is never empty.
        const hours = w === 1 ? ['quiet', 'boats', 'quiet'] : ['quiet', ...shuffle(['boats', 'market', 'boats', 'market', 'boats', 'market', 'boats'], r.rnd).flatMap(h => [h, 'quiet'])], long = w === 1 ? 330 : 520; let sea = 40;
        for (const h of hours) { const end = t + (h === 'boats' && w > 1 ? 640 : long), from = t; while (t < end) { cars.push(Math.round(t)); t += (.4 + r.rnd() * 1.2) * (h === 'market' ? 1.98 : h === 'boats' ? 4.7 : 6.5) } while (sea < end) { if (sea > from) ships.push(Math.round(sea)); sea += h === 'boats' ? 33 + r.rnd() * 5 : 70 + r.rnd() * 90 } }
      }
      const last = Math.max(cars[cars.length - 1], ships[ships.length - 1]);
      r.total = cars.length + ships.length; r.dawn = (last + [400, 500, 700][w]) * BEAT; r.world = { w, now: 0, cars, ships, state: 0, table: new Map<number, number[]>(), line: [] as Car[], sea: [] as number[], gap: -1, pos: 0, bell: false, free: 0, crash: 0, allow: [0, 0, 10][w], seen: [] as [number, boolean][], hot: 0, waited: 0, hurt: '', spark: false, act: [0, 0, 0, 0], tired: [0, 0], calm: Math.floor(ships.length * .03) };
    },
    consts: () => ({ STATES }),
    api: r => {
      const w = () => r.world, sense = (s: any) => [s.bell, s.line.some((c: Car) => c.s === 'line'), s.line.some((c: Car) => c.s === 'over'), s.gap >= 0, s.pos === 0, s.pos === LIFT], key = (s: any) => sense(s).reduce((k, b, i) => k | (b ? 1 : 0) << 9 + i, s.state);
      const bang = (n: number, why: string) => { const s = w(); s.crash += n; s.hurt = why; s.hot = s.now; r.lost += n; r.blame(why); r.emit('flood', { road: s.crash % 40 }) };
      const live = (act: number[]) => {
        const s = w(), now = ++s.now, [next, road, sea, motor] = act; s.act = act;
        const over = s.line.filter((c: Car) => c.s === 'over').length; if (motor > 0 && s.pos < LIFT) { if (over) { s.line = s.line.filter((c: Car) => c.s !== 'over'); bang(over, 'the bridge went up with a car on it') } s.pos++ } if (motor < 0 && s.pos > 0) { if (s.gap >= 0) { s.gap = -1; bang(1, 'the bridge came down on a ship') } s.pos-- }
        for (const c of s.line as Car[]) if (c.s === 'over') { if (--c.t <= 0) { c.t = -1; r.good++; r.emit('send', { road: r.good % 40, late: false }) } } else if (c.s === 'roll' && --c.t <= 0) { if (s.pos > 0) { c.t = -1; bang(1, 'a car still rolled, and the bridge was not flat') } else { c.s = 'over'; c.t = OVER } } s.line = s.line.filter((c: Car) => c.t >= 0);
        if (road && now >= s.free) { const c = s.line.find((c: Car) => c.s === 'line'); if (c) { c.s = 'roll'; c.t = ROLL; s.free = now + 2; s.waited += now - c.at } }
        if (s.gap >= 0 && --s.gap < 0) { r.good++; r.emit('link', { road: 0, n: 1 + r.good % 39 }) } else if (s.gap < 0 && sea && s.sea.length) { s.waited += now - s.sea.shift(); if (s.pos < LIFT) bang(1, 'a ship was sent in before the bridge was up'); else s.gap = PASS }
        s.state = next; s.spark = false; if (s.w === 2 && r.rnd() < (motor ? .035 : .0015)) { s.state ^= 1 << Math.floor(r.rnd() * 9); s.spark = true; r.emit('strike') } keep(s.seen, [s.state, s.spark], 20);
        s.bell = false; while (s.ships.length && s.ships[0] <= now) { s.sea.push(s.ships.shift()); s.bell = true; r.emit('arrive', {}) } while (s.cars.length && s.cars[0] <= now) s.line.push({ at: s.cars.shift(), s: 'line', t: 0 });
        while (s.sea.length && now - s.sea[0] > 300) { s.sea.shift(); r.lost++; s.tired[1]++; s.hurt = 'a ship waited 300 beats and sailed away'; r.blame(s.hurt); r.emit('lost', { road: 39 }) }
        while (s.line.length) { const i = s.line.findIndex((c: Car) => c.s === 'line' && now - c.at > 320); if (i < 0) break; s.line.splice(i, 1); r.lost++; s.tired[0]++; s.hurt = 'a car waited 320 beats and turned round'; r.blame(s.hurt); r.emit('lost', { road: 20 }) }
      };
      return {
        _open: () => r.left > 0,
        _beat: () => { const s = w(), act = s.table.get(key(s)); if (!act) return new Tuple([s.state, ...sense(s)]); live(act); r.vm.sleep(BEAT); return null },
        _burn: (_v, [x]) => {
          const s = w(), v = items(x); if (!v || v.length !== 4) raise('TypeError', 'step() must return four things: the next state, road lamp, ship lamp, motor'); const next = int(v![0], 'the next state', 0, STATES - 1), lamp = (y: Val, f: string) => typeof y === 'boolean' ? +y : y === 0 || y === 1 ? y as number : raise('TypeError', `${f} must be True or False, not ${typeName(y)}`), m = ['down', 'stop', 'up'].indexOf(v![3] as string);
          if (m < 0) raise('ValueError', "the motor must be 'up', 'down' or 'stop'"); s.table.set(key(s), [next, lamp(v![1], 'the road lamp'), lamp(v![2], 'the ship lamp'), m - 1]); return null;
        },
      };
    },
    judge: r => r.world.crash > r.world.allow ? `${r.world.crash} crashes on the bridge, and ${r.world.allow} are allowed` : r.world.tired[1] > r.world.calm ? `${r.world.tired[1]} ships sailed away, and ${r.world.calm} may` : '',
    score: r => Math.round(r.world.waited / Math.max(1, r.total)), unit: 'beats of waiting, on average',
    view: r => {
      const s = r.world, now = s.now, W = 19, g = Array(W * 7).fill(0), put = (x: number, y: number, v: number) => { g[y * W + x] = v }, bx = 11, line = s.line.filter((c: Car) => c.s === 'line').length;
      for (let y = 0; y < 7; y++) for (let x = 0; x < W; x++) if (x !== bx && x !== bx + 1 && y !== 3) put(x, y, 5);
      for (let i = 0; i < Math.min(6, line); i++) put(5 - i, 3, 1); for (const c of s.line as Car[]) if (c.s === 'roll') put(5 + ROLL + 1 - c.t, 3, 1);
      for (const x of [bx, bx + 1]) put(x, 3, s.pos === 0 ? 4 : s.pos === LIFT ? 0 : 5); for (const c of s.line as Car[]) if (c.s === 'over') put(bx + OVER - c.t, 3, 1);
      for (let i = 0; i < Math.min(3, s.sea.length); i++) put(bx, 2 - i, 1); if (s.gap >= 0) put(bx, Math.min(6, 3 + Math.floor((PASS - s.gap) / 2)), 1);
      put(5, 2, s.act[1] ? 2 : 5); put(bx + 2, 2, s.act[2] ? 2 : 5); if (s.crash && now - s.hot < 12) { put(bx, 3, 3); put(bx + 1, 3, 3) }
      const old = s.line.find((c: Car) => c.s === 'line');
      return [
        { kind: 'grid', label: `Yellow: a lamp says go. Blue: the bridge is flat. Red: a crash. ${s.crash} so far, ${s.allow} allowed`, w: W, v: g },
        { kind: 'bars', label: s.hurt ? `Longest wait, in percent. Last trouble: ${s.hurt}` : 'Longest wait, in percent of what they will take', v: [old ? share(now - old.at, 320) : 0, s.sea.length ? share(now - s.sea[0], 300) : 0], names: [`cars (${s.tired[0]} left)`, `ships (${s.tired[1]} left)`], max: 100, limit: 100, bad: [...(old && now - old.at > 260 ? [0] : []), ...(s.sea.length && now - s.sea[0] > 240 ? [1] : [])] },
        { kind: 'cells', label: 'The states your machine was in, newest on the right. Red: a spark threw it there', v: s.seen.map((x: any) => x[0]), bad: s.seen.flatMap((x: any, i: number) => x[1] ? [i] : []), mark: s.seen.length ? [s.seen.length - 1] : [] },
      ];
    },
    hints: ["Read what the last trouble was. A car is no longer at the line, and it is not yet on the bridge. Who sees it? And a ship rings while the bridge comes down. Who writes that down?",
      "The state is one number, but it can hold several. With state // 64 and state % 64 you get two numbers out of it. What do you have to know? What the bridge is doing. For how many beats already. And whether somebody still waits on the water.",
      "After the road lamp goes off, count until the last car must be over. Keep the bell in the state until the ship lamp says go. When ships come one after another, let the road run for a while in between. For the sparks: before you give an order, ask the bridge. Is it flat, before the road lamp says go? Is it up, before the ship lamp does? And what do you do with a state that makes no sense?",
      "def pack(phase, wanted, count):\n    return phase * 64 + wanted * 32 + min(count, 31)\n\ndef step(state, bell, car, on, gap, flat, up):\n    phase = state // 64\n    wanted = state // 32 % 2 == 1 or bell\n    count = state % 32\n    if phase == ROAD:\n        if not flat:            # a spark was here\n            ...\n        if wanted and (count == 31 or not car):\n            ...\n    # CLEAR: all lamps off, count to 7\n    # RAISE: motor up, but never with a car on the bridge\n    # SHIPS: lamp on, until nobody came for some beats\n    # and for LOWER and every other number:\n    #     lamps off, bridge down, then back to the road"],
    card: {
      name: "Finite state machine with interlocks and safe states",
      plain: "All memory is one small state. A table says for each state and each input what comes next. Lamps and motor also obey the real sensors, and every impossible state leads back to a safe one.",
      work: "This is how lifts, traffic lights, washing machines and network cards are controlled. In hardware the state sits in a register, and the table is logic or a small memory, as tonight. In software the same idea saves you from ten flags that contradict each other. Five phases need three boxes, and three boxes make eight states. So ask in every design review what happens in the other three. Flipped bits are real: particles from space do it, and engines and motors do it, so aircraft, cars and big servers plan for it. Tonight only one box flips at a time, and the sensors never lie. Real machines have two sensors for the things that matter.",
      practise: "LeetCode 8 String to Integer and 65 Valid Number: draw the states before you write code. Then draw the states of an order in a web shop. Which arrows are missing on purpose?",
      say: "Your state machine has 5 states in 3 flip-flops. What happens if it wakes up in state 7? How would you test that?",
      twist: "With ROAD = 0 and RAISE = 2, one spark is enough to lift the bridge in front of moving cars. Choose other numbers for your phases, so that no single flipped box leads from ROAD to RAISE. This is why safety codes keep a distance between their words.",
    },
    found: ["The first ship of the morning goes through, then a baker's van, then a dog who waits politely at the line. The road lamp says go. The dog goes.",
      "\"Would you trust it?\" you ask Orrin. He looks at the bridge, at the lamps, at the nine small boxes under the glass. It takes him a while. Then he walks across."],
  },
];
