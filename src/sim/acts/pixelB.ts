import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { int, num, shuffle, Flt, Host } from '../kit.ts';

/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d); r.sync() } };
const f = (x: number) => new Flt(x), s = (n: number) => n === 1 ? '' : 's';
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
/** Counts one finished picture. bad: why it is wrong, or ''. */
const shown = (r: Run, i: number, bad: string, over: number) => { const road = i % 40; if (bad) { r.lost++; r.blame(bad); r.emit('lost', { road }) } else if (over > 0) { r.late++; r.blame(`picture ${i + 1} was ready ${over} ticks too late`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) } };

// ---- what-is-hidden: sheets of tin, already turned and flattened. x and y are lamps, far is the distance ----
const WIDE = 36, HIGH = 20, PAINT = 30, LOOK = [0, 1, 2, 4, 5];
type P3 = [number, number, number];
type Sheet = { p: P3[]; colour: number; both: boolean };
type Solid = { v: P3[]; t: [number, number, number][]; c: number[]; both: boolean; at: P3; turn: P3; spin: P3; sway: number };
const box = (w: number, h: number, d: number): Pick<Solid, 'v' | 't' | 'c' | 'both'> => ({ v: Array.from({ length: 8 }, (_, i): P3 => [i & 1 ? w : -w, i & 2 ? h : -h, i & 4 ? d : -d]), t: [[0, 1, 3], [0, 3, 2], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 3, 7], [1, 7, 5]], c: [1, 1, 2, 2, 3, 3, 4, 4, 2, 2, 3, 3], both: false });
const tent = (w: number, h: number): Pick<Solid, 'v' | 't' | 'c' | 'both'> => ({ v: [[-w, h, -w], [w, h, -w], [w, h, w], [-w, h, w], [0, -h, 0]], t: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [0, 1, 2], [0, 2, 3]], c: [2, 4, 1, 3, 1, 1], both: false });
const flag = (w: number, h: number, c: number): Pick<Solid, 'v' | 't' | 'c' | 'both'> => ({ v: [[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]], t: [[0, 1, 2], [0, 2, 3]], c: [c, c], both: true });
const turned = (p: P3, [a, b, c]: P3): P3 => { let [x, y, z] = p; [x, z] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; return [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c), z] };
/** Twice the area of a flat triangle: above 0 if its corners run like the hands of a clock (y grows downwards). */
const area = (a: P3, b: P3, c: P3) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const sheetsOf = (o: Solid, i: number): Sheet[] => {
  const at: P3 = [o.at[0] + o.sway * Math.sin(i / 9), o.at[1], o.at[2]], v = o.v.map(p => turned(p, [o.turn[0] + o.spin[0] * i, o.turn[1] + o.spin[1] * i, o.turn[2] + o.spin[2] * i])).map((p): P3 => [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
  return o.t.map(([a, b, c], k) => {
    const p: P3[] = [v[a], v[b], v[c]], [u, w] = [1, 2].map(j => [0, 1, 2].map(q => p[j][q] - p[0][q])), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (!o.both && n[0] * (p[0][0] - at[0]) + n[1] * (p[0][1] - at[1]) + n[2] * (p[0][2] - at[2]) > 0) [p[1], p[2]] = [p[2], p[1]]; return { p, colour: o.c[k], both: o.both };
  });
};
/** Calls put(lamp, far, sheet) for each lamp that a sheet covers. */
const cover = (t: Sheet, put: (k: number, far: number, t: Sheet) => void) => {
  const [a, b, c] = t.p, A = area(a, b, c), lo = (q: number) => Math.max(0, Math.ceil(Math.min(a[q], b[q], c[q]))), hi = (q: number, m: number) => Math.min(m - 1, Math.floor(Math.max(a[q], b[q], c[q]))); if (!A) return;
  for (let y = lo(1); y <= hi(1, HIGH); y++) for (let x = lo(0); x <= hi(0, WIDE); x++) { const q: P3 = [x, y, 0], u = area(b, c, q) / A, v = area(c, a, q) / A, w = area(a, b, q) / A; if (u >= 0 && v >= 0 && w >= 0) put(y * WIDE + x, u * a[2] + v * b[2] + w * c[2], t) }
};
type Picture = { sheets: Sheet[]; want: Uint8Array; h: Host[] };
/** One lamp to explain: a wrong one if there is one. Which sheets lie over each other there, which is nearest, and which one the player shows. */
const pile = (p: Picture, now: Uint8Array, wrong: number[]) => {
  const over: [number, Sheet][][] = Array.from({ length: WIDE * HIGH }, () => []); for (const t of p.sheets) cover(t, (k, far) => { over[k].push([far, t]) });
  const lamp = (wrong.length ? wrong : over.map((_, k) => k)).reduce((a, k) => over[k].length > over[a].length ? k : a, wrong[0] ?? 0), a = over[lamp].slice(0, 16), near = a.reduce((m, q, i) => q[0] < a[m][0] ? i : m, 0); return { lamp, far: a.map(q => q[0]), near, mine: wrong.length ? a.reduce((m, q, i) => i !== near && q[1].colour === now[lamp] && (m < 0 || q[0] < a[m][0]) ? i : m, -1) : -1 };
};

// ---- who-did-what: a table 40 steps wide, two halls and a long wire ----
const TABLE = 40, BACK = 20, clamp = (x: number) => Math.max(1, Math.min(TABLE - 2, x));
/** x: where the referee puts the bat after move n. */
type Beat = { move: number; x: number; puck: number; high: number; other: number; news: Host[]; strikes: { h: Host; fair: boolean; why: string }[]; pushed: number };

// ---- the-picture-house: a harbour front of cut-outs, and sparks above it ----
const COLS = 60, ROWS = 20, MID = 30, SKYLINE = 9, SPARK_AT = 24, STEP = 10, LIFE = 120, PULL = .02, CUT = [80, 15, 4], MADE = 50, SWEEP = 15000, LITTER = 20, IDLE = 25;
type Thing = { h: Host; n: number; x: number; far: number; tall: number; wide: number; look: number };
type Spark = { x: number; high: number; side: number; up: number; age: number };
/** What a cut-out looks like at column i of W and row j of H, counted from its top left: a colour, or 0 for a gap. */
const look = (t: Thing, i: number, j: number, W: number, H: number) => t.look === 0 ? (j < H * .3 && Math.abs(i + .5 - W / 2) > W / 2 * (j + 1) / (H * .3) ? 0 : H > 8 && j > H * .35 && j % 3 === 1 && i % 3 === 1 ? 2 : 1) : t.look === 1 ? (Math.abs(i + .5 - W / 2) <= Math.max(.5, W / 2 * (j + 1) / H) ? 4 : 0) : j < 1 && H > 3 ? 2 : Math.abs(i + .5 - W / 2) <= Math.max(.5, W / 4) || j > H * .8 ? 5 : 0;
/** Calls put(lamp, colour) for each lamp of a cut-out that is on the screen. */
const stand = (t: Thing, eye: number, put: (k: number, c: number) => void) => { const z = MID / t.far, H = Math.max(1, Math.round(t.tall * z)), W = Math.max(1, Math.round(t.wide * z)), foot = SKYLINE + Math.round(3.5 * z), left = Math.round(MID + (t.x - eye) * z - W / 2); for (let j = Math.max(0, H - 1 - foot); j < H; j++) { const y = foot - H + 1 + j; if (y >= ROWS) break; for (let i = Math.max(0, -left); i < W && left + i < COLS; i++) { const c = look(t, i, j, W, H); if (c) put(y * COLS + left + i, c) } } };
const spot = (x: number, high: number, eye: number): [number, number] => [MID + (x - eye) * MID / SPARK_AT, SKYLINE + (3.5 - high) * MID / SPARK_AT];
const needs = (t: Thing) => { const h = t.tall * MID / t.far; return h > 8 ? 2 : h > 3 ? 1 : 0 };

export const pixelB: Night[] = [
  {
    id: 'what-is-hidden', place: 'office', words: ['Right pictures', 'Wrong or late', 'To draw'],
    title: 'What is hidden', job: 'Draw solid things on a wall of lamps', need: [1, .95, .95], sizes: ['8 pictures, one box', '16 pictures, 4 things', '20 pictures, 9 things'], par: 447749,
    brief: ['The new screen is a wall of lamps, and Fen wants solid things on it: boxes, tents and flags that turn slowly in the air. Every thing is made of flat sheets of tin with three corners. The turning is already done for you. For each picture you get a list of sheets, and you light the lamps that Fen would see.',
      'A corner is (x, y, far). x and y are places on the wall, and y grows downwards. far is the distance from Fen\'s chair. Along a sheet the distance changes evenly. The chair is so far away that nothing looks smaller at the back. A lamp shows a sheet if the point (x, y) lies inside its three corners.',
      'Boxes and tents are closed. If you look at the outside of one of their sheets, the corners a, b, c run round like the hands of a clock. Flags have no inside and are seen from both sides. Things may stand in each other or lean on each other. More than 3 wrong lamps spoil a picture. You have BUDGET ticks for each picture. The wall keeps one finished picture waiting, so a single slow one does no harm, but if you are too slow again and again, everything comes late.'], calls: [
      ['draw(sheets)', 'you write this', 'Called once for each picture. All lamps are dark when it begins. Each sheet has .a, .b, .c, .colour (1 to 4) and .both_sides (True for flags)'],
      ['paint(x, y, colour)', '30 ticks', 'Give one lamp a colour. It keeps the last one it got'],
      ['WIDE', 'free', 'How many lamps are in a row. x goes from 0 to WIDE - 1'],
      ['HIGH', 'free', 'How many rows there are. y goes from 0 at the top to HIGH - 1'],
      ['BUDGET', 'free', 'The ticks you have for one picture'],
    ],
    driver: 'while _open():\n    draw(_next())\n    _show()\n',
    start: `# Paints every sheet, in the order in which they were carried in.
def side(p, q, x, y):
    # above 0 on one side of the line from p to q, below 0 on the other
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])

def draw(sheets):
    for sheet in sheets:
        a, b, c = sheet.a, sheet.b, sheet.c
        left, right = min(a[0], b[0], c[0]), max(a[0], b[0], c[0])
        top, bottom = min(a[1], b[1], c[1]), max(a[1], b[1], c[1])
        for y in range(max(0, int(top)), min(HIGH, int(bottom) + 1)):
            for x in range(max(0, int(left)), min(WIDE, int(right) + 1)):
                u, v, w = side(b, c, x, y), side(c, a, x, y), side(a, b, x, y)
                if (u >= 0 and v >= 0 and w >= 0) or (u <= 0 and v <= 0 and w <= 0):
                    paint(x, y, sheet.colour)
`,
    setup(r, w) {
      const n = [8, 16, 20][w], e = (k = 1) => between(r, -k, k), any = (): P3 => [e(3), e(3), e(3)], spin = (k: number): P3 => [between(r, .08, .16) * k, between(r, .03, .08) * k, 0], O: Solid[] = [], put = (o: Pick<Solid, 'v' | 't' | 'c' | 'both'>, at: P3, turn: P3, sp: P3, sway = 0) => O.push({ ...o, at, turn, spin: sp, sway });
      if (!w) { put(box(5, 5, 5), [17.3 + e(), 9.6 + e(), 30], any(), spin(1)); put(flag(9, 6, 1), [18.4 + e(), 9.3, 55], [.2, 0, .1], [.03, 0, 0]) }
      else {
        const big = w === 1;
        put(box(4.6, 4.6, 4.6), [(big ? 11 : 8) + e(), 9.4 + e(), 30], any(), spin(1), 2); put(tent(5.2, 5.5), [(big ? 15 : 12) + e(), 10.3 + e(), 31], [e(3), .3, 0], [.07, .01, 0], -3); // these two stand in each other
        put(flag(5, 3.4, 2), [27.3 + e(), 6.4 + e(), 27], [2.5 + e(.2), e(.4), e(.5)], [w === 1 ? .12 : .1, .02, .01]); put(box(1.1, 9, 1.1), [24.4 + e(), 10.2, 29], [e(3), .25, .15], [.04, 0, .01], 3);
        if (!big) { for (let k = 0; k < 3; k++) { const a = k * 2.094 + 1; put({ ...box(7, 1.5, .5), c: Array(12).fill(2 + k) }, [26.4 + 3.1 * Math.cos(a + 1.57), 11.8 + 3.1 * Math.sin(a + 1.57), 22], [.3, 0, 0], [0, 0, 0]); O[O.length - 1].turn = [.42, 0, a]; O[O.length - 1].spin = [0, 0, .05] } put(box(14, 8.2, .8), [17.6, 9.4, 46], [.1, .05, .02], [0, .004, .002], 1); put(flag(4.5, 4.5, 3), [9.7 + e(), 6.1, 38], any(), spin(.8)) }
      }
      const pics: Picture[] = Array.from({ length: n }, (_, i) => {
        let sheets = O.flatMap(o => sheetsOf(o, i)); if (w) sheets = shuffle(sheets, r.rnd); else sheets.sort((a, b) => +b.both - +a.both || area(a.p[0], a.p[1], a.p[2]) - area(b.p[0], b.p[1], b.p[2]));
        const z = new Float64Array(WIDE * HIGH).fill(Infinity), want = new Uint8Array(WIDE * HIGH); for (const t of sheets) cover(t, (k, far) => { if (far < z[k]) { z[k] = far; want[k] = t.colour } });
        return { sheets, want, h: sheets.map(t => new Host('sheet', { a: new Tuple(t.p[0].map(f)), b: new Tuple(t.p[1].map(f)), c: new Tuple(t.p[2].map(f)), colour: t.colour, both_sides: t.both })) };
      });
      const SLOT = [20000, 13000, 28500][w]; r.total = n; r.dawn = SLOT * n * 4; r.world = { SLOT, pics, i: -1, now: new Uint8Array(WIDE * HIGH), coats: 0, last: null, used: [] as number[] };
    },
    consts: r => ({ WIDE, HIGH, BUDGET: r.world.SLOT }),
    api: r => {
      const w = () => r.world;
      return {
        _open: () => r.left > 0,
        _next: () => { const o = w(); o.i++; rest(r, o.i * o.SLOT); o.from = r.vm.now; o.now = new Uint8Array(WIDE * HIGH); o.coats = 0; return new List(o.pics[o.i].h.slice()) },
        paint: (_v, [x, y, c]) => { const a = int(x, 'x', 0, WIDE - 1), b = int(y, 'y', 0, HIGH - 1), q = int(c, 'the colour', 0, 4); r.spend(PAINT); w().now[b * WIDE + a] = q; w().coats++; return null },
        _show: vm => {
          const o = w(), p: Picture = o.pics[o.i], wrong: number[] = []; p.want.forEach((c, k) => { if (c !== o.now[k]) wrong.push(k) });
          o.used.push(vm.now - o.from); o.last = { i: o.i, v: o.now, wrong, coats: o.coats, need: p.want.reduce((a, c) => a + +(c > 0), 0), ...pile(p, o.now, wrong) }; const k = wrong[0], over = vm.now - (o.i + 2) * o.SLOT;
          shown(r, o.i, wrong.length > 3 ? `picture ${o.i + 1} had ${wrong.length} wrong lamps. One of them is x ${k % WIDE}, y ${Math.floor(k / WIDE)}` : '', over); return null;
        },
      };
    },
    view: r => {
      const o = r.world, q = o.last, bad = new Set<number>(q?.wrong), v: number[] = Array.from(q?.v ?? o.now, (c: number, k) => bad.has(k) ? 3 : LOOK[c]);
      return [
        { kind: 'grid', label: !q ? 'The wall of lamps. The first picture is being painted' : `Picture ${q.i + 1} of ${r.total}. ${q.wrong.length ? `Red: ${q.wrong.length} lamp${s(q.wrong.length)} with the wrong colour` : 'Every lamp is right'}`, w: WIDE, v },
        { kind: 'cells', label: !q ? 'No picture is finished yet' : `Sheets over lamp x ${q.lamp % WIDE}, y ${Math.floor(q.lamp / WIDE)}, and how far. Bright: the nearest${q.mine >= 0 ? '. Red: the one you show' : q.wrong.length ? `. Your lamp ${q.v[q.lamp] ? 'shows none of them' : 'is dark'}` : ''}`, v: q ? q.far.map((x: number) => x.toFixed(1)) : [], mark: q && q.far.length ? [q.near] : [], bad: q && q.mine >= 0 ? [q.mine] : [] },
        { kind: 'line', label: q ? `Ticks for each picture. Dashed: BUDGET. Last time: ${q.coats} coats of paint for ${q.need} lamps` : 'Ticks for each picture. Dashed: BUDGET', v: o.used.slice(-60), limit: o.SLOT, max: o.SLOT * 1.3 },
      ];
    },
    hints: ['Look at the second panel. It takes one lamp and lists every sheet that lies over it, with its distance at exactly that place. Compare the bright one with the red one. Why did your code end with the red one?',
      'You could sort the sheets and paint the far ones first. Now think of a tent that stands halfway inside a box, or of three planks in a ring, each lying on the next. Which sheet is the first? Take a pencil and try. If the question has no answer for a whole sheet, for what smaller thing does it have one?',
      'Never ask which sheet is nearer. Ask it for one lamp. Each lamp can remember how far away the thing is that it shows now, and take a new colour only from something nearer. The distance changes along a sheet, so work it out at each lamp. And when you are right but too slow: paint costs thirty times as much as looking at a number. Which sheets of a closed box can never be seen?',
      '# whole = side(a, b, c[0], c[1])      twice the area. What does it mean when it is below 0?\n# u = side(b, c, x, y) / whole        how much of corner a is in this point\n# v = side(c, a, x, y) / whole        how much of corner b\n# w = side(a, b, x, y) / whole        how much of corner c. Together they make 1\n# far = ...                           mix the three distances in the same way\n# if far < what this lamp remembers:\n#     ...'],
    card: { name: 'Depth buffer, rasterising and back-face culling', plain: 'Keep one distance for each pixel and let only a nearer thing change it. Then the order of the triangles does not matter for the picture, and shapes may even cut through each other. Sheets that turn their back are thrown away before any work is done.', work: 'Every graphics card does this in hardware. In OpenGL it is glEnable(GL_DEPTH_TEST) and glEnable(GL_CULL_FACE), and the clock rule is called the winding order. Games draw near things first, because a pixel that fails the depth test early never runs its expensive shader. Painting a pixel more than once is called overdraw, and there are tools that show it in colours. Glass is the exception: things you can see through are still sorted from far to near. Simplified here: the chair is very far away. With real perspective, distance does not change evenly over the flat picture, but 1 / distance does.', practise: 'LeetCode 836 and 223 for overlapping shapes. Then write a program of 100 lines that saves a turning cube as a PPM picture, a text format that needs no library', say: 'Why can you not simply draw the triangles from far to near? Give an example with three of them.', twist: 'Two sheets lie almost exactly on each other, and the depth buffer has only 16 bits. What will you see when the camera moves, and what can you do about it?' },
    found: ['The box turns, the tent stands in it, and the three planks lie on each other in a ring that nobody can take apart. Fen gets up, goes to the wall and looks behind it. There is only wire.', 'Fen writes in their book: "Saw a box. There is no box." They underline the second part.'],
  },
  {
    id: 'who-did-what', place: 'network', storm: .3, words: ['Beats in the right place', 'Wrong or late', 'To play'],
    title: 'Who did what', job: 'Play one game in two halls', need: [.95, .8, .7], sizes: ['120 beats, short wire', '400 beats, long wire', '900 beats, long and shaky wire'], par: 18575,
    brief: ['The picture house has a second hall on the island. Tonight two people play one game: a puck, a table, and a bat for each of them. Between the halls lies a long wire. A referee in the middle keeps the real table and has the last word. You do three jobs for them.',
      'First, the bat. On every beat a player moves the lever, and draw() must return the place where the screen shows that player\'s own bat. The move also goes to the referee by itself. News comes back over the wire many beats later. A beat is right if the bat was drawn within 1 step of the place where the referee puts it after that same move. Now and then the puck hits the bat and pushes it away, and only the referee sees that at once. In the rush, some moves and some news get lost, and news can overtake other news.',
      'Second, the puck and the strikes. watch() is called on every beat with the place of the real puck. A player strikes at what is on their own screen, and that picture is already old. strike.saw is the beat that was on the screen, strike.x is where they hit. The strike is fair if the puck was within 1 step of strike.x on that beat. But a strike that saw something more than OLDEST beats ago does not count. One wrong word in 20 is the most that players forgive.'], calls: [
      ['draw(beat, move, news)', 'you write this', 'Called on every beat. move is -1, 0 or 1. news is a list, often empty: each has .done, the number of the last move that is in it (moves are numbered like beats), and .x, the bat after that move. Return a place'],
      ['watch(beat, puck)', 'you write this', 'Called on every beat, after draw(). puck is where the real puck is now'],
      ['fair(strike)', 'you write this', 'Called after watch() for each strike that has just come in. strike.x and strike.saw. Return True or False'],
      ['step(x, move)', 'free', 'The rule of the table: where a bat at x stands after a move. It stops at the edge. The referee uses the same rule'],
      ['START', 'free', 'Where the bat stands before beat 0'],
      ['OLDEST', 'free', 'How many beats old a strike may be'],
      ['BEAT', 'free', 'A beat has this many ticks. All your work for it must fit in'],
    ],
    driver: 'while _open():\n    _show(draw(*_beat()))\n    watch(*_puck())\n    for _i in range(_strikes()):\n        _judge(_i, fair(_strike(_i)))\n    _end()\n',
    start: `# Shows the bat where the referee last saw it.
here = START
puck_now = 0

def draw(beat, move, news):
    global here
    for n in news:
        here = n.x
    return here

def watch(beat, puck):
    global puck_now
    puck_now = puck

def fair(strike):
    return abs(strike.x - puck_now) <= 1
`,
    setup(r, w) {
      const n = [120, 400, 900][w], TRIP = [1, 7, 12][w], JIT = [0, 1, 4][w], SLOT = 200, B: Beat[] = []; let x = 20, goal = 30, stay = 0, px = 12, py = 4, vx = 1, vy = 1, ox = 20, push = Math.floor(between(r, 60, 100));
      for (let i = 0; i < n; i++) {
        let pushed = 0; if (w && i === push) { pushed = (x > 20 ? -1 : 1) * Math.floor(between(r, 5, 8)); push += Math.floor(between(r, 90, 130)) }
        x = clamp(x + pushed); if (x === goal) { if (stay-- <= 0) { goal = x > 20 ? Math.floor(between(r, 5, 15)) : Math.floor(between(r, 25, 35)); stay = Math.floor(between(r, 0, 6)) } }
        const move = Math.sign(goal - x), lost = w === 2 && r.rnd() < .03; if (!lost) x = clamp(x + move);
        if (px + vx < 1 || px + vx > TABLE - 2) vx = -vx; if (py + vy < 0 || py + vy > 8) { vy = -vy; vx = Math.sign(vx) * (!w || r.rnd() < .5 ? 1 : 2) } px = clamp(px + vx); py += vy; ox += Math.sign(px - ox) * +(r.rnd() < .7);
        B.push({ move, x, puck: px, high: py, other: clamp(ox), news: [], strikes: [], pushed });
      }
      B.forEach((b, i) => { if (w && r.rnd() < .04) return; const at = i + TRIP + Math.floor(r.rnd() * (JIT + 1)); if (at < n) B[at].news.push(new Host('news', { done: i, x: b.x })) });
      for (let i = 6; i < n; i += 4 + Math.floor(r.rnd() * 6)) {
        const back = Math.ceil(TRIP / 2) + Math.floor(r.rnd() * (JIT + 1)), saw = i - back, u = r.rnd(); if (saw < 0) continue; let sx = B[saw].puck + (w ? Math.floor(r.rnd() * 3) - 1 : 0), at = saw, fair = true, why = 'it hit what was on that screen';
        if (w && u < .2) { sx = B[i].puck; fair = Math.abs(sx - B[saw].puck) <= 1; why = 'the puck was not there on that screen' } else if (u < .32) { sx = clamp(B[saw].puck + (B[saw].puck > 20 ? -1 : 1) * (4 + Math.floor(r.rnd() * 8))); fair = false; why = 'the puck was not there on that screen' }
        else if (w && u < .48) { at = Math.max(0, i - BACK - 1 - Math.floor(r.rnd() * 30)); sx = B[at].puck; fair = i - at <= BACK; why = 'it is older than ' + BACK + ' beats' }
        B[i].strikes.push({ h: new Host('strike', { x: sx, saw: at }), fair, why });
      }
      r.total = n; r.dawn = n * SLOT * 4; r.world = { B, SLOT, TRIP, i: -1, mine: [] as number[], bad: [] as number[], used: [] as number[], calls: [] as { t: string; ok: boolean }[], judged: 0, unfair: 0 };
    },
    consts: r => ({ START: 20, OLDEST: BACK, BEAT: r.world.SLOT }),
    api: r => {
      const w = () => r.world, at = (): Beat => w().B[w().i];
      return {
        _open: () => r.left > 0,
        _beat: () => { const o = w(); o.i++; rest(r, o.i * o.SLOT); o.from = r.vm.now; return new Tuple([o.i, at().move, new List(at().news.slice())]) },
        step: (_v, [x, m]) => { const a = num(x, 'x'), b = int(m, 'the move', -1, 1), y = clamp(a + b); return Number.isInteger(y) ? y : f(y) },
        _show: (_v, [x]) => { if (x === null || x === undefined) raise('TypeError', 'draw() returned nothing. Return the place of the bat'); const o = w(), v = num(x, 'the place that draw() returns'); o.mine.push(Math.max(-1e3, Math.min(1e3, v))); return null },
        _puck: () => new Tuple([w().i, at().puck]),
        _strikes: () => at().strikes.length, _strike: (_v, [k]) => at().strikes[k].h,
        _judge: (vm, [k, x]) => {
          const o = w(), q = at().strikes[k]; if (x === null || x === undefined) raise('TypeError', 'fair() returned nothing. Return True or False'); const yes = vm.truth(x), ok = yes === q.fair; o.judged++; o.calls.push({ t: `${yes ? 'fair' : 'no'} ${o.i - q.h.at.saw}`, ok });
          if (!ok) { o.unfair++; r.blame(`the strike at ${q.h.at.x}, seen on beat ${q.h.at.saw} and judged on beat ${o.i}, was ${q.fair ? 'fair' : 'not fair'}: ${q.why}`) } return null;
        },
        _end: vm => {
          const o = w(), b = at(), d = Math.abs(o.mine[o.i] - b.x), over = vm.now - (o.i + 1) * o.SLOT; o.used.push(vm.now - o.from); if (!(d <= 1)) o.bad.push(o.i);
          shown(r, o.i, d <= 1 ? '' : `on beat ${o.i} the bat was drawn at ${+o.mine[o.i].toFixed(1)}, but the referee had it at ${b.x}`, over); return null;
        },
      };
    },
    judge: r => { const w = r.world; return w.unfair > w.judged / 20 ? `${w.unfair} of ${w.judged} strikes were judged wrongly. One in 20 is the most that players forgive` : '' },
    view: r => {
      const o = r.world, i = Math.max(0, o.mine.length - 1), b: Beat = o.B[i], me = Math.round(o.mine[i] ?? 20), off = Math.abs((o.mine[i] ?? 20) - b.x) > 1, v: number[] = Array(TABLE * 13).fill(0), bar = (row: number, x: number, c: number) => { for (let k = -1; k < 2; k++) if (x + k >= 0 && x + k < TABLE) v[row * TABLE + x + k] = c };
      bar(0, b.other, 1); v[(b.high + 1) * TABLE + b.puck] = 1; bar(10, me, off ? 3 : 2); bar(12, b.x, 4); const from = Math.max(0, o.mine.length - 60), c = o.calls.slice(-16);
      return [
        { kind: 'grid', label: `Beat ${i}. Lowest row: where the referee puts this bat. Above it: where your screen shows it`, w: TABLE, v },
        { kind: 'line', label: `The bat, last 60 beats. Dashed: the referee. ${o.bad.length} beat${s(o.bad.length)} wrong so far`, v: o.mine.slice(from), v2: o.B.slice(from, from + Math.max(1, o.mine.length - from)).map((q: Beat) => q.x), max: TABLE },
        { kind: 'cells', label: `Last strikes: your word, and how many beats old each was. Red: unjust, ${o.unfair} of ${o.judged}`, v: c.map((q: any) => q.t), bad: c.flatMap((q: any, k: number) => q.ok ? [] : [k]) },
      ];
    },
    hints: ['Look at the two curves on the board. If yours has the same shape but comes later, you show old news. If yours has the right shape but sits too high or too low, you missed a push and never heard about it. If it is full of teeth, you jump back each time news arrives.',
      'News says: "after move 40 the bat was at 12." It is beat 52 now. The referee was right, and still 12 is the wrong place to draw. What do you know that the referee did not know when this was sent?',
      'Move at once, and keep a list of the moves that the referee has not answered yet. When news comes, believe it, throw away the moves that are already in it, and do the rest again from there. For the strikes, turn it round: the referee knows more than the player did. So go back to the table as it was on the beat that the player saw.',
      '# moves = [(beat, move), ...]       those without an answer\n# def draw(beat, move, news):\n#     remember this move\n#     for n in news:\n#         newer than the last news I believed?  ...\n#     forget the moves up to the newest n.done\n#     x = the place from the news\n#     for each move that is left:  x = step(...)\n#     return x\n#\n# def watch(beat, puck):  one place for each beat, but only the last OLDEST'],
    card: { name: 'Client-side prediction, server reconciliation and lag compensation', plain: 'Show the player\'s own move at once, because the rule is the same on both sides. When the server answers, start from its answer and play the unanswered moves again. For shots, the server winds the world back to what the shooter saw.', work: 'Fast online games work this way: Quake and the Source engine made it famous. The server alone decides, so a cheating client can only fool its own screen. Apps do the same when they show your message at once and correct it later, which is called optimistic UI. The price of winding back is that you can be hit just after you stepped behind a wall. Real servers do not simply believe strike.saw. They work it out from the measured delay, and they set a limit, as you did here.', practise: 'Write it with two loops in one Python program and a queue between them that delivers everything 10 steps later. Then lose 5% of the messages', say: 'Your own character moves at once, but the other players come to you with a delay. What do you draw for them, and at which moment in time?', twist: 'Turn the prediction off for a push from the puck and the bat jumps. How would you hide a correction of six steps so that nobody notices, without lying about where the bat is?' },
    found: ['Two people who have never met play until midnight. Afterwards each of them says the other one played fair. Neither says a word about the wire.', 'Fen has watched both screens at the same time, with one eye each. "They were never the same," says Fen. "And both were true enough. I do not like that at all. Do it again tomorrow."'],
  },
  {
    id: 'the-picture-house', place: 'yard', storm: .8, boss: true, words: ['Good pictures', 'Wrong or late', 'To show'],
    title: 'The picture house', job: 'Run the whole show', need: [1, .9, .9], sizes: ['30 pictures, 40 things', '120 pictures, 800 things', '200 pictures, 5,000 things, big fireworks'], par: 559670,
    brief: ['Opening night. The film is a ride along the harbour of Lowmere: houses, trees and masts as flat cut-outs, and fireworks above them. The last fireworks are the biggest. The house is full, and Fen sits in the last row with a notebook. A new picture is due every BUDGET ticks, and if one is late, the next one starts late too.',
      'The camera stands at eye, a place along the harbour in metres, and sees as far to each side as it looks ahead: a cut-out that is 40 metres away is in sight if some part of it is within 40 metres to the left or right of eye. Near things cover far things. What you draw later covers what you drew before. On the screen a cut-out is thing.tall * 30 / thing.far lamps high. Higher than 8 lamps it must be FINE, higher than 3 at least PLAIN, and below that nobody sees a difference.',
      'The sparks jump off the ground, so they must move exactly as in Fen\'s own copy of the film: in steps of STEP milliseconds, never longer or shorter. Pictures do not take the same time. ms says how much time has passed since the last one, and it is hardly ever a whole number of steps. A spark is gone after LIFE steps.',
      'Each spark needs a tin plate to glow on. Plates that no longer glow lie about in the yard, and when too many lie there, the next cut() has to wait until somebody has swept. What you do above your functions happens before the doors open, and it makes nothing late.'], calls: [
      ['show(ms, eye, born)', 'you write this', 'Called for each picture. born is a list of new sparks, often empty. Each is (x, high, side, up): place and height in metres, and the way it goes in one step. They are born at the beginning of these ms'],
      ['draw(thing, detail)', '4, 15 or 80 ticks', 'Paint a cut-out: ROUGH costs 4, PLAIN 15, FINE 80. It costs the same when nobody can see it'],
      ['ROUGH', 'free', 'The number 0. PLAIN is 1 and FINE is 2'],
      ['cut()', '50 ticks', 'A new tin plate for one spark'],
      ['glow(plate, x, high)', '1 tick', 'Let a plate glow in this picture. Sparks shine in front of everything'],
      ['THINGS', 'free', 'A list of all cut-outs. Each has .x (its middle), .far, .tall, .wide in metres, and .kind. They never move'],
      ['STEP', 'free', 'The length of one step, 10 ms'],
      ['LIFE', 'free', 'A spark disappears after this many steps'],
      ['PULL', 'free', 'How much the ground pulls in one step. The rule is move() in the code you start with, and it is right'],
      ['BUDGET', 'free', 'Ticks from one picture to the next'],
    ],
    driver: 'while _open():\n    show(*_next())\n    _end()\n',
    start: `# Everything, always, as fine as possible.
class Spark:
    def __init__(self, x, high, side, up):
        self.x, self.high, self.side, self.up = x, high, side, up
        self.age = 0

sparks = []

def move(spark):
    spark.age += 1
    spark.up -= PULL
    spark.x += spark.side
    spark.high += spark.up
    if spark.high < 0:
        spark.high = -spark.high
        spark.up = -spark.up * 0.8

def show(ms, eye, born):
    global sparks
    for x, high, side, up in born:
        sparks.append(Spark(x, high, side, up))
    for spark in sparks:
        move(spark)
    sparks = [spark for spark in sparks if spark.age < LIFE]
    for thing in THINGS:
        draw(thing, FINE)
    for spark in sparks:
        glow(cut(), spark.x, spark.high)
`,
    setup(r, w) {
      const n = [30, 120, 200][w], T = [40, 800, 5000][w], LONG = T * 2, SLOT = [8000, 3000, 4600][w], every = [9, 8, 7][w], many = (i: number) => w < 2 ? [2, 12][w] : i < 140 ? 24 : 36, // the last fireworks are the biggest
         things: Thing[] = [], seen = new Set<number>();
      for (let i = 0; i < T; i++) { let far = 0; do far = +(12 + 78 * Math.sqrt(r.rnd())).toFixed(2); while (seen.has(far * 100)); seen.add(far * 100); const kind = Math.floor(r.rnd() * 3), tall = +[between(r, 5, 9), between(r, 4, 8), between(r, 7, 11)][kind].toFixed(1), wide = +[between(r, 5, 9), between(r, 3, 5), between(r, 2, 3)][kind].toFixed(1), x = +between(r, 0, LONG).toFixed(1); things.push({ h: new Host('thing', { x: f(x), far: f(far), tall: f(tall), wide: f(wide), kind: ['house', 'tree', 'mast'][kind] }), n: i, x, far, tall, wide, look: kind }) }
      if (!w) things.sort((a, b) => b.far - a.far);
      let eye = between(r, .3, .6) * LONG, speed = w ? 3 : .8; const pics = Array.from({ length: n }, (_, i) => { if (r.rnd() < .03) speed = -speed; if (eye + speed < 60 || eye + speed > LONG - 60) speed = -speed; eye += speed; const born = i % every === 0 ? (() => { const cx = eye + between(r, -14, 14) + speed * 12, cy = between(r, 3, 6); return Array.from({ length: many(i) }, () => { const a = between(r, 0, 6.283), v = between(r, .02, .12); return [cx, cy, Math.cos(a) * v, Math.sin(a) * v + .2] }) })() : []; return { ms: !w ? 10 : r.rnd() < .04 ? Math.floor(between(r, 50, 90)) : Math.floor(between(r, 7, 26)), eye: +eye.toFixed(2), born } });
      r.total = n; r.dawn = SLOT * n * 5; r.world = { SLOT, pics, things, byHost: new Map(things.map(t => [t.h, t])), i: -1, spare: 0, swept: 0, real: [] as Spark[], drawn: [] as [Thing, number][], glows: [] as [number, number][], plates: new Map<Host, number>(), lit: new Map<Host, number>(), made: 0, last: null, used: [] as number[], bill: [0, 0, 0, 0] };
    },
    consts: r => ({ ROUGH: 0, PLAIN: 1, FINE: 2, STEP, LIFE, PULL: f(PULL), BUDGET: r.world.SLOT, THINGS: new List(r.world.things.map((t: Thing) => t.h)) }),
    api: r => {
      const w = () => r.world, pay = (k: number, n: number) => { w().bill[k] += n; r.spend(n) };
      return {
        _open: () => r.left > 0,
        _next: () => {
          const o = w(); o.i++; o.t0 ??= r.vm.now; rest(r, o.t0 + o.i * o.SLOT); o.from = r.vm.now; const p = o.pics[o.i]; o.drawn = []; o.glows = []; o.bill = [0, 0, 0, 0];
          for (const [x, high, side, up] of p.born) o.real.push({ x, high, side, up, age: 0 }); o.spare += p.ms; for (; o.spare >= STEP; o.spare -= STEP) for (const q of o.real) { q.age++; q.up -= PULL; q.x += q.side; q.high += q.up; if (q.high < 0) { q.high = -q.high; q.up = -q.up * .8 } } o.real = o.real.filter((q: Spark) => q.age < LIFE + 2);
          return new Tuple([p.ms, f(p.eye), new List(p.born.map((b: number[]) => new Tuple(b.map(f))))]);
        },
        draw: (_v, [h, d]) => { const o = w(), t: Thing = o.byHost.get(h) ?? raise('TypeError', `draw() needs a thing from THINGS, not ${typeName(h ?? null)}`), k = int(d, 'the detail', 0, 2); pay(0, CUT[2 - k]); if (o.drawn.length < 2e4) o.drawn.push([t, k]); return null },
        cut: () => {
          const o = w(), old = [...o.lit].filter(([, i]) => i < o.i - IDLE); if (old.length >= LITTER) { for (const [h] of old) o.lit.delete(h); r.blame(`${old.length} plates lay on the ground unused, so cut() had to wait ${SWEEP.toLocaleString('en')} ticks while somebody swept`); o.swept++; pay(3, SWEEP) }
          pay(2, MADE); o.made++; const h = new Host('plate', { id: o.made }); o.plates.set(h, -1); return h;
        },
        glow: (_v, [h, x, y]) => { const o = w(), i = o.plates.get(h) ?? raise('TypeError', `glow() needs a plate from cut(), not ${typeName(h ?? null)}`), a = num(x, 'x'), b = num(y, 'high'); if (i === o.i) raise('ValueError', `plate ${h.at.id} already glows in this picture. One plate is one spark`); o.plates.set(h, o.i); o.lit.set(h, o.i); pay(1, 1); o.glows.push([a, b]); return null },
        _end: vm => {
          const o = w(), eye = o.pics[o.i].eye, N = COLS * ROWS, want = new Uint8Array(N), who = new Int32Array(N).fill(-1), v = new Uint8Array(N), mine = new Int32Array(N).fill(-1), poor = new Set<number>();
          for (const t of o.things.filter((t: Thing) => Math.abs(t.x - eye) < t.far + t.wide).sort((a: Thing, b: Thing) => b.far - a.far)) stand(t, eye, (k, c) => { want[k] = c; who[k] = t.n }); let off = 0;
          for (const [t, d] of o.drawn) { if (Math.abs(t.x - eye) >= t.far + t.wide) { off++; continue } if (d < needs(t)) poor.add(t.n); stand(t, eye, (k, c) => { v[k] = c; mine[k] = t.n }) }
          const f0 = [0, 0, 0, 0], bad: number[] = []; for (let k = 0; k < N; k++) { const kind = mine[k] !== who[k] ? (mine[k] < 0 || !o.drawn.some(([t]: [Thing, number]) => t.n === who[k]) ? 0 : 1) : mine[k] >= 0 && poor.has(mine[k]) ? 2 : -1; if (kind >= 0) { f0[kind]++; bad.push(k) } }
          const inside = (q: [number, number]) => q[0] >= 0 && q[0] < COLS && q[1] >= 0 && q[1] < ROWS, free = o.glows.map(([x, y]: [number, number]) => spot(x, y, eye)).filter(inside), got: [number, number][] = free.slice(); let miss = 0;
          for (const q of [...o.real.filter((q: Spark) => q.age < LIFE - 2), ...o.real.filter((q: Spark) => q.age >= LIFE - 2)]) { const p = spot(q.x, q.high, eye); let m = -1, d = 1; for (let j = 0; j < free.length; j++) { const e = Math.max(Math.abs(free[j][0] - p[0]), Math.abs(free[j][1] - p[1])); if (e < d) { d = e; m = j } } if (m >= 0) free.splice(m, 1); else if (q.age < LIFE - 2 && inside(p) && p[0] > .5 && p[0] < COLS - .5 && p[1] > .5) miss++ }
          const stray = free.length, no = Math.max(miss, stray), live = o.real.filter((q: Spark) => q.age < LIFE).length; for (const k of bad) v[k] = 6; for (const [x, y] of got) { const k = Math.floor(y) * COLS + Math.floor(x); if (v[k] !== 6) v[k] = 7 } for (const [x, y] of free) v[Math.floor(y) * COLS + Math.floor(x)] = 6;
          const late = vm.now - o.t0 - (o.i + 1) * o.SLOT, all = vm.now - o.from, sum = o.bill.reduce((a: number, b: number) => a + b, 0); o.used.push(all);
          const lamps = bad.length > 5 ? f0.indexOf(Math.max(...f0)) : -1, sparks = no > 2 + live * .04, why = lamps >= 0 ? [`${f0[0]} lamps are wrong because a thing is missing`, `${f0[1]} lamps show a far thing in front of a near one`, `${f0[2]} lamps belong to things that are too rough for their size`][lamps] : sparks ? `${no} sparks are not where they should be` : '';
          o.last = { i: o.i, v, f0, no, off, why, late, bill: [...o.bill, all - sum], live }; shown(r, o.i, why ? `picture ${o.i + 1}: ${why}` : '', late); return null;
        },
      };
    },
    view: r => {
      const o = r.world, q = o.last; if (!q) return [{ kind: 'grid', label: 'The screen. The first picture is not ready yet', w: COLS, v: Array(COLS * ROWS).fill(0) }];
      return [
        { kind: 'grid', label: q.why ? `Picture ${q.i + 1}: ${q.why}. Shown in red` : `Picture ${q.i + 1} of ${r.total}, ${q.live} sparks. It is right${q.late > 0 ? `, but ${q.late.toLocaleString('en')} ticks late` : ''}`, w: COLS, v: Array.from(q.v as Uint8Array, c => c === 6 ? 3 : c === 7 ? 2 : c) },
        { kind: 'line', label: `Ticks for each picture, and the limit. Last time ${q.off} thing${s(q.off)} drawn outside the screen`, v: o.used.slice(-60), limit: o.SLOT, max: o.SLOT * 1.3 },
        { kind: 'bars', label: `Where the last ticks went. The yard was swept ${o.swept} time${s(o.swept)} so far`, names: ['things', 'sparks', 'cutting', 'sweeping', 'your lists'], v: q.bill, max: o.SLOT, bad: q.bill[3] ? [3] : [] },
      ];
    },
    hints: ['Look at the lowest panel first: it says who used up the ticks. Then read the line above the screen: it names the worst fault in the last picture. Mend one thing, run again, and look which name is on top now.',
      'There are thousands of things and about fifty are in sight. Which work could you do once, before the first picture? And of the fifty, how many are higher than 8 lamps? For the sparks: how many steps are in 26 milliseconds, and where do the other 6 go?',
      'Six small jobs, each of which you can test alone. Find what is in sight without looking at the rest. Far things first. No finer than needed. Whole steps, and keep the remainder. A dead spark gives its plate to a new one. And cut a pile of plates before anybody watches.',
      'from bisect import bisect_left\n# above the functions, once:\n#     the things in the order of x, and a list of their places\n#     plates = [cut() for ...]\n# def show(ms, eye, born):\n#     new sparks:   a plate from the pile, or a new one if the pile is empty\n#     rest += ms    how many whole steps are in it?\n#     each spark:   that many steps. If it is dead, its plate goes ...\n#     in sight:     from bisect_left(places, eye - reach) to ...\n#     far first:    draw(thing, as rough as possible)\n#     glow(...)'],
    card: { name: 'A real-time frame: culling, level of detail, pooling and a fixed step', plain: 'A picture has a budget, and the budget does not care why you are late. Do not touch what nobody sees, do not polish what nobody notices, make nothing new while people are watching, and let the world move in equal steps however long the pictures take.', work: 'Every game engine has these four parts, and so has a good web page: a long list draws only the rows in sight, which is called virtual scrolling, and pictures are sent in the size that is needed. The sweeping is a garbage collector. In JavaScript, Java or C# a pause of a few milliseconds is a dropped frame, so games reuse objects from a pool. At 60 pictures a second you have 16.7 milliseconds for each. Simplified here: flat cut-outs that face you can be sorted from far to near. Solid things need a depth for each pixel.', practise: 'Open the performance panel of your browser on a page that stutters and find the longest frame. Say what kind of work it was: scripting, layout, painting or garbage collection', say: 'Your game runs at 60 pictures a second on average, and players still say it stutters. What do you measure, and what do you suspect first?', twist: 'A house that stands right behind a bigger house is drawn and then covered completely. How could you know that before you pay for it, and when is it not worth asking?' },
    found: ['The lamps go up. Nobody claps at first, because most of them are looking for the door to the harbour, to see whether it is still there. It is. Then they clap.', 'Fen has filled the whole notebook. On the last page is one line: "Saw it. Believed it. Will check tomorrow."', 'Fen shows the last reel in the empty hall, the one with the Far Light in it. They have counted its blinks picture by picture for years. "I do not say what it means," says Fen. "I only say what I saw." The thirteenth word is FREEZES.'],
  },
];
