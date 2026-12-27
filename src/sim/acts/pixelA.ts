import { List, PSet, Deque, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { Flt, Host, int, method, num } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const f1 = (x: number) => String(+x.toFixed(1));

// ---- one-frame: one puppet, many halls, and a lamp that blinks at its own pace in each ----
const STEP = .05, GAP = .25, SEC = 1e6, FALLING = 1000, NEAR = 3;
type Dot = { x: number; y: number; s: 0 | 1 | 2 | 3 | 4 };
type Hall = { h: Host; n: number; name: string; pace: number; gaps: number[]; i: number; next: number; last: number; y: number; v: number; jump: number; time: number; book: number; strip: [number, number][]; good: number; seen: number; open: boolean; lag: number; bad: boolean; dark: number; told: number[]; real: number[] };
/** Moves a puppet by dt seconds, the way a simple game does it: first the speed, then the height. */
const hop = (p: { y: number; v: number; jump: number }, dt: number, jumps: number[]) => { p.v -= FALLING * dt; p.y += p.v * dt; if (p.y <= 0) { p.y = 0; p.v = jumps[p.jump++ % jumps.length] } };
const bookAt = (b: number[], t: number) => { const k = clip(t / STEP, 0, b.length - 1.001), i = Math.floor(k); return b[i] + (b[i + 1] - b[i]) * (k - i) };
/** The strip looks smooth if its last pictures are all late by the same amount, at most two steps. Returns that amount, or -1. */
const smooth = (h: Hall, book: number[]) => { const fits = (L: number) => h.strip.every(([t, y]) => Math.abs(bookAt(book, t - L) - y) <= NEAR); if (h.lag >= 0 && fits(h.lag)) return h.lag; for (let i = 0; i <= 16; i++) if (fits(i * STEP / 8)) return i * STEP / 8; return -1 };

// ---- did-they-touch: paper things on glass, and a noise for every touch ----
const FRAME = 33333;
type Paper = { h: Host; n: number; kind: string; x: number; y: number; dx: number; dy: number; r: number };
type Strip = { n: number; at: number; h: Host; list: Paper[]; W: number; H: number };
/** The smallest distance between two things on their way, and the part of the way where that is. */
const closest = (a: Paper, b: Paper): [number, number] => { const px = b.x - a.x, py = b.y - a.y, vx = b.dx - a.dx, vy = b.dy - a.dy, vv = vx * vx + vy * vy, t = vv ? clip(-(px * vx + py * vy) / vv, 0, 1) : 0; return [Math.hypot(px + vx * t, py + vy * t), t] };
const far = (t: Paper) => Math.hypot(t.dx, t.dy) > 3;
const key = (a: number, b: number) => a < b ? a * 1000 + b : b * 1000 + a;
/** All pairs that touch, and the pairs that are too close to call. */
const touching = (p: Strip) => { const yes = new Set<number>(), maybe = new Set<number>(), left = (t: Paper) => Math.min(t.x, t.x + t.dx) - t.r, L = p.list.slice().sort((a, b) => left(a) - left(b)); for (let i = 0; i < L.length; i++) { const a = L[i], end = Math.max(a.x, a.x + a.dx) + a.r; for (let j = i + 1; j < L.length && left(L[j]) <= end; j++) { const b = L[j], d = closest(a, b)[0] - a.r - b.r; if (Math.abs(d) < 1e-3) maybe.add(key(a.n, b.n)); else if (d < 0) yes.add(key(a.n, b.n)) } } return { yes, maybe } };

// ---- from-here: a stage full of things, some standing on others, and a seat ----
type V3 = [number, number, number];
type Card = { n: number; name: string; shape: string; x: number; y: number; z: number; turn: number; tilt: number; size: number; on: number | null };
type Line = { n: number; k: number; a: number[]; b: number[] };
type Shot = { n: number; at: number; h: Host; seat: number[]; cards: Card[]; truth: Map<number, Line | null> | null; hosts: (Host | null)[] };
const LIMIT = 100000, ZOOM = 2.5, SLIP = .02, SHAPES: Record<string, [V3[], number[][]]> = {
  box: [[[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-.5, 1, -.5], [.5, 1, -.5], [.5, 1, .5], [-.5, 1, .5]], [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]],
  roof: [[[-.6, 0, -.6], [.6, 0, -.6], [.6, 0, .6], [-.6, 0, .6], [0, .7, 0]], [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]]],
  plate: [[[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], [[0, 1], [1, 2], [2, 3], [3, 0]]],
  carpet: [[[-.03, 0, 0], [.03, 0, 0], [.03, 0, 1], [-.03, 0, 1]], [[0, 1], [1, 2], [2, 3], [3, 0]]],
  flag: [[[0, 0, 0], [0, 1, 0], [.5, .8, 0], [0, .6, 0]], [[0, 1], [1, 2], [2, 3]]],
  sail: [[[0, 0, 0], [-.18, 1, 0], [.18, 1, 0]], [[0, 1], [1, 2], [2, 0]]],
  post: [[[0, 0, 0], [0, 1, 0]], [[0, 1]]],
};
const spun = ([x, y, z]: V3, a: number): V3 => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
const nodded = ([x, y, z]: V3, a: number): V3 => [x, y * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - y * Math.sin(a)];
/** The part of a line on the canvas, x from -2 to 2 and y from -1 to 1, or null. */
const inside = (a: number[], b: number[]): number[][] | null => { let lo = 0, hi = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (const [p, q] of [[-d[0], a[0] + 2], [d[0], 2 - a[0]], [-d[1], a[1] + 1], [d[1], 1 - a[1]]]) { if (p === 0) { if (q < 0) return null } else if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p) } return lo >= hi ? null : [[a[0] + d[0] * lo, a[1] + d[1] * lo], [a[0] + d[0] * hi, a[1] + d[1] * hi]] };
/** What really can be seen from the seat: every line, or null if none of it is on the canvas. */
const seen = (s: Shot): Map<number, Line | null> => s.truth ??= (() => {
  const out = new Map<number, Line | null>(), [sx, sy, sz, turn, tilt] = s.seat;
  for (const c of s.cards) {
    const [corners, edges] = SHAPES[c.shape], pts = corners.map(p => { let q = p, t: Card | undefined = c; while (t) { q = spun(nodded([q[0] * t.size, q[1] * t.size, q[2] * t.size], t.tilt), t.turn); q = [q[0] + t.x, q[1] + t.y, q[2] + t.z]; t = t.on === null ? undefined : s.cards[t.on] } return nodded(spun([q[0] - sx, q[1] - sy, q[2] - sz], -turn), -tilt) });
    edges.forEach(([i, j], k) => { let a = pts[i], b = pts[j]; const N = .01; let l: number[][] | null = null; if (a[2] > N || b[2] > N) { const cutAt = (p: V3, q: V3): V3 => { const t = (N - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, N] }; if (a[2] < N) a = cutAt(a, b); else if (b[2] < N) b = cutAt(b, a); l = inside([ZOOM * a[0] / a[2], ZOOM * a[1] / a[2]], [ZOOM * b[0] / b[2], ZOOM * b[1] / b[2]]) } out.set(c.n * 100 + k, l && { n: c.n, k, a: l[0], b: l[1] }) });
  }
  return out;
})();
/** The stage at the moment t (0 to 1). Wave 0 stands still and square, wave 1 turns and piles up, wave 2 also tilts, and runs under the seat. */
const stage = (w: number, t: number, q: number[]): { cards: Card[]; seat: number[] } => {
  const cards: Card[] = [], put = (name: string, shape: string, x: number, y: number, z: number, size: number, on: number | null = null, turn = 0, tilt = 0) => { cards.push({ n: cards.length, name, shape, x, y, z, turn, tilt, size, on }); return cards.length - 1 }, wave = (a: number, f: number) => Math.sin(6.28 * (t * a + f));
  if (!w) { for (let i = 0; i < 5; i++) put('crate', 'box', -5 + i * 2.5 + q[i], 0, 2 + 6 * q[i + 5], 1 + q[i + 10]); return { cards, seat: [-2 + 4 * t, 1.7, -5, 0, 0] } }
  if (w === 1) {
    const plate = put('round table', 'plate', 0, .5, 4, 6, null, t * 5 + q[0]); for (let i = 0; i < 3; i++) { const b = put('house', 'box', .33 * Math.cos(2.1 * i), 0, .33 * Math.sin(2.1 * i), .2 + .08 * q[i], plate, 1 + q[i + 3]); put('roof', 'roof', 0, 1, 0, 1, b); if (i < 2) put('flag', 'flag', .3, 1, .3, .8, b, wave(2, q[i])) }
    put('crate', 'box', -4.5, 0, 6 + q[6], 1.5, null, q[7] * 1.5); put('crate', 'box', 4.5, 0, 5 + q[8], 1.3, null, -q[9]); const u = Math.max(0, t - .25) / .75; return { cards, seat: [3 * Math.sin(6.28 * u), 2.5 + .5 * q[10] + 1.5 * Math.min(1, 4 * u), -6, -.4 * Math.sin(6.28 * u), -.3 * Math.min(1, 4 * u)] }; // the seat looks straight ahead at first
  }
  put('carpet', 'carpet', 0, 0, -16, 30); for (const x of [-1, 1]) put('rope', 'carpet', x * 1.6, .1, -16, 26); // these run from behind the last row to the stage
  for (let i = 0; i < 6; i++) { const p = put('lamp post', 'post', i % 2 ? 2.4 : -2.4, 0, -14 + i * 2.6, 2.2); if (i > 3) put('flag', 'flag', 0, .6, 0, .5, p, wave(2, q[i])) }
  const table = put('round table', 'plate', 0, .6, 6, 7, null, t * 4 + q[6], .12 * wave(1, q[7])); for (let i = 0; i < 3; i++) { const b = put('house', 'box', .33 * Math.cos(2.1 * i), 0, .33 * Math.sin(2.1 * i), .22 + .06 * q[i + 8], table, q[i + 11] * 2); put('roof', 'roof', 0, 1, 0, 1, b); if (i < 2) put('flag', 'flag', .3, 1, .3, .8, b, wave(2, q[i])) }
  const mill = put('mill', 'box', -4.5, 0, 5, 2, null, .5 + q[14] * .5), beam = put('beam', 'post', 0, 1, -.5, .6, mill, 0, -1.4 + .3 * wave(1, q[15])); for (let i = 0; i < 3; i++) put('sail', 'sail', 0, 1, 0, 1.6, beam, 2.1 * i + t * 6, .9); 
  const swing = put('swing', 'plate', 4.5, 2.2, 5, 1.6, null, q[16], .6 * wave(2, q[17])), cat = put('box', 'box', 0, 0, 0, .5, swing, .4, .2); put('hat', 'roof', 0, 1, 0, .7, cat, 0, .3 * wave(3, q[18]));
  return { cards, seat: [.35 * wave(1, q[19]), 1.8, -11 + 9 * t, .5 * wave(1.3, q[20]), -.08 + .16 * wave(1.7, q[21])] };
};

export const pixelA: Night[] = [
  {
    id: 'one-frame', place: 'network', words: ['Good pictures', 'Bad pictures', 'To show'],
    title: 'One frame', job: 'Show the same puppet in every hall, at the same speed', need: [1, .95, .95], sizes: ['1 hall', '4 halls', '8 halls, and film that jams'], par: 2908177,
    brief: ["The picture house of Lowmere has eight halls and one puppet, and the puppet jumps. Fen Albright runs the house. They only believe what they see. \"Tell me nothing,\" they say, and sit down in hall Rose. \"Show me.\"",
      "The same show has to run in every hall, as it stands in the book. The book was written in moves of STEP, 0.05 seconds each. But every hall has its own lamp, and each lamp wants its pictures at its own pace, from 13 to 144 in a second. A second is 1,000,000 ticks.",
      "A puppet may be a little late, up to two STEPs. Nobody sees that. But in one hall it must always be equally late. If one picture is later than the next, the eye sees the puppet tremble.",
      "In the rush the film jams now and then, and a hall goes dark. People should not miss a jump because of that. So a wait of more than 0.25 seconds counts as 0.25 seconds, and the show goes on from there."],
    calls: [['is_open()', 'free', 'True while there are pictures to show'], ['next_frame()', '1 tick and the wait', 'Wait until a hall needs its next picture. Returns that hall'], ['hall.passed', 'part of a hall, free', 'Seconds since the last picture in this hall'], ['hall.height', 'part of a hall, free', 'Where the puppet of this hall is now, in cm'], ['hall.move(seconds)', 'part of a hall, 1,000 ticks', 'Move the puppet of this hall on by so many seconds'], ['hall.show(height)', 'part of a hall, 100 ticks', 'Show the picture, with the puppet at this height'], ['STEP', 'free', '0.05 seconds, the step the book was written with']],
    start: `# A hall wants a picture. We move the puppet and show it.
while is_open():
    hall = next_frame()
    hall.move(STEP)
    hall.show(hall.height)
`,
    setup(r, w) {
      const paces = [[20], [60, 24, 90, 37], [144, 60, 24, 120, 13, 75, 48, 30]][w], names = ['Rose', 'Fern', 'Moss', 'Plum', 'Rust', 'Sand', 'Teal', 'Wine'], T = [10, 14, 16][w];
      const jumps = Array.from({ length: 60 }, () => Math.round(between(r, 380, 640))), book: number[] = [0], p = { y: 0, v: 0, jump: 0 }; for (let i = 0; i < T * 3 / STEP; i++) { hop(p, STEP, jumps); book.push(p.y) }
      const halls: Hall[] = paces.map((pace, n) => {
        const gaps: number[] = [], jams = w < 2 ? [] : [between(r, 1.5, 5), between(r, 7, 13)]; let t = 0;
        while (t < T) { if (jams.length && t > jams[0]) { jams.shift(); gaps.push(between(r, .5, 2.2)) } else gaps.push(w ? between(r, .9, 1.1) / (w === 2 && n === 5 && t > 8 ? 33 : pace) : 1 / pace); t += gaps[gaps.length - 1] }
        return { h: new Host('hall', { name: names[n], passed: new Flt(0), height: new Flt(0) }), n, name: names[n], pace, gaps, i: 0, next: Math.round(gaps[0] * SEC), last: 0, y: 0, v: 0, jump: 0, time: 0, book: 0, strip: [], good: 0, seen: 0, open: false, lag: -1, bad: false, dark: 0, told: [], real: [] };
      });
      r.total = halls.reduce((a, h) => a + h.gaps.length, 0); r.dawn = Math.round(T * 1.6 * SEC); r.world = { halls, jumps, book, focus: 0, now: null as Hall | null, why: '' };
    },
    consts: r => ({ STEP: new Flt(STEP) }),
    api: r => {
      const w = () => r.world;
      const wrong = (h: Hall, why: string, note: string) => { const s = w(), f: Hall = s.halls[s.focus]; h.bad = true; r.lost++; r.blame(why); r.emit('lost', { road: h.n * 5 }); if (f === h || !f.bad || h.good * f.seen < f.good * h.seen) { s.focus = h.n; s.why = note } };
      for (const h of w().halls as Hall[]) {
        h.h.at.move = method('move(seconds)', (_v, [x]) => { const d = num(x, 'the seconds'); if (!(d >= 0 && d <= 10)) raise('ValueError', `move() takes from 0 to 10 seconds, not ${d}`); r.spend(1000); hop(h, d, w().jumps); h.y = clip(h.y, 0, 1e6); h.time += d; h.h.at.height = new Flt(h.y); return null });
        h.h.at.show = method('show(height)', (_v, [x]) => {
          const y = clip(num(x, 'the height'), -1e6, 1e6), s = w(); if (!h.open) raise('RuntimeError', `hall ${h.name} already has its picture. Call next_frame() for the next one`);
          r.spend(100); h.open = false; h.seen++; keep(h.strip, [h.book, y], 4); keep(h.told, clip(y, -50, 260), 70); keep(h.real, bookAt(s.book, h.book - STEP), 70); h.lag = smooth(h, s.book);
          const off = h.time - h.book;
          if (h.lag >= 0) { h.good++; h.bad = false; r.good++; if (h.seen % 8 === 0) r.emit('send', { road: h.n * 5, late: false }) }
          else if (off > .04 || off < -.08) { const o = `${+Math.abs(off).toFixed(2)} seconds ${off > 0 ? 'ahead of' : 'behind'} the book`; wrong(h, `in hall ${h.name} the show is ${o}`, `Now ${o}`) }
          else if (y < -NEAR) wrong(h, `in hall ${h.name} the puppet sinks ${f1(-y)} cm into the floor`, 'It sinks into the floor');
          else if ([0, .25, .5, .75, 1].some(k => Math.abs(bookAt(s.book, h.book - k * STEP) - y) <= NEAR)) wrong(h, `the puppet trembles in hall ${h.name}: some pictures are later than others`, 'Some are later than others');
          else wrong(h, `in hall ${h.name} the puppet is at ${f1(y)} cm, and in the book it is at ${f1(bookAt(s.book, h.book - STEP))} cm`, 'It jumps differently');
          return null;
        });
      }
      return {
        next_frame: () => {
          const s = w(); r.spend(1); if (s.now?.open) { s.now.open = false; s.now.seen++; wrong(s.now, `hall ${s.now.name} got no picture and stayed dark`, 'A picture is missing'); if (r.left <= 0) return null }
          let h: Hall | null = null; for (const q of s.halls as Hall[]) if (q.i < q.gaps.length && (!h || q.next < h.next)) h = q; if (!h) return null;
          rest(r, h.next); const now = r.vm.now, d = (now - h.last) / SEC; h.last = now; h.book += Math.min(d, GAP); h.h.at.passed = new Flt(d); h.open = true; h.dark = 0; s.now = h; h.i++; if (h.i < h.gaps.length) { h.next = now + Math.round(h.gaps[h.i] * SEC); if (h.gaps[h.i] > .4) h.dark = 1 } return h.h;
        },
      };
    },
    view: r => {
      const s = r.world, K = s.halls.length, wide = K * 5, high = 23, v = Array(wide * high).fill(0), row = (y: number) => clip(high - 2 - Math.round(y / 10), 0, high - 1), f: Hall = s.halls[s.focus];
      for (const h of s.halls as Hall[]) { const x = h.n * 5; for (let i = 0; i < 5; i++) v[(high - 1) * wide + x + i] = 1; if (h.dark) { for (let i = 0; i < high - 1; i++) v[i * wide + x + 2] = 5; continue } const b = row(bookAt(s.book, h.book - STEP)) * wide + x, y = h.told.length ? row(h.told[h.told.length - 1]) : high - 2, c = h.bad ? 3 : 2; v[b] = v[b + 4] = 4; v[y * wide + x + 1] = v[y * wide + x + 2] = v[y * wide + x + 3] = c; if (y) v[(y - 1) * wide + x + 2] = c }
      return [
        { kind: 'grid', label: 'One puppet in each hall. Blue: the height in the book. Red: a bad picture. Dark: film jammed', w: wide, v },
        { kind: 'line', label: `Hall ${f.name}, height in each picture. Dashed: the book${f.bad ? '. ' + s.why : ''}`, v: f.told.slice(), v2: f.real.slice() },
        { kind: 'bars', label: 'Good pictures of every 100 in each hall. You need 95', v: s.halls.map((h: Hall) => h.seen ? Math.round(100 * h.good / h.seen) : 100), names: s.halls.map((h: Hall) => `${h.name}, ${h.pace} a second`), max: 100, least: true, limit: 95, bad: s.halls.flatMap((h: Hall) => h.seen && h.good < h.seen * .95 ? [h.n] : []) },
      ];
    },
    hints: ["Look at the first panel. In the hall with the most pictures a second, the puppet hurries. In the slow hall it crawls. Your code moves it once for each picture. What does the lamp of a hall have to do with the time of the show?",
      "Moving by hall.passed gives the right speed, and still the puppet lands at another moment than in the book. Try it on paper: fall for 0.05 seconds in one move, and then in two moves of 0.025. The speed changes only at the start of a move. Do you end at the same height? So which moves are allowed, and what do you do with a picture that comes in the middle of one?",
      "Give each hall a box for time. Every picture puts hall.passed into it, at most 0.25. As long as there is a whole STEP in the box, take it out and move the puppet by one STEP. A rest stays in the box. If you show the puppet where it stands now, you forget the rest, and that is the trembling. You know the height before the last step and after it. The rest tells you how far you are on the way.",
      "# For each hall: box, before, after\n#     box += min(hall.passed, 0.25)\n#     while box >= STEP:\n#         before = hall.height\n#         hall.move(STEP)\n#         after = hall.height\n#         box -= STEP\n#     part = ...            # 0: just after a step, near 1: almost at the next\n#     hall.show(...)        # between before and after"],
    card: { name: "The fixed timestep with an accumulator, and interpolation", plain: "Let the world move in steps of one fixed size, as many as the real time pays for, and draw the picture between the last two steps.", work: "Unity calls its fixed step FixedUpdate, 0.02 seconds by default, and can smooth the drawing between two steps. Minecraft moves its world 20 times a second, whatever your screen does. In Quake III, players could jump a little higher when the game ran at 125 pictures a second, because the step followed the picture and speeds were rounded after each step. Fixed steps also make a run easier to repeat, for a replay or for a test. The limit of 0.25 seconds has a second reason: if one step costs more time than it moves the world, catching up makes you later still, and the game freezes. This is called the spiral of death. The price of all this is that the picture is always up to one step old.", practise: "Write a ball that falls and jumps in plain Python, with the speed changed first and then the height. Run ten seconds of it with steps of 1/30, 1/60 and 1/144, and print the highest point of each jump.", say: "A game runs well at 60 pictures a second. On a new screen with 144, everybody moves more than twice as fast. What did somebody write? And if you only multiply every speed by the time that passed, what is still different?", twist: "You could also guess ahead: take the last speed and draw where the puppet will be. That is never late. What does it look like in the moment when the puppet lands?" },
    found: ["Eight puppets touch the floor in eight halls, each a hair apart from the next, like one long drum roll. Fen walks from door to door and looks in. \"It is the same one,\" they say at last. From Fen, this is applause.",
      "On the wall of the lamp room hangs a list of all shows since the house was built. The last line has a title and a time, and no date: \"Whenever somebody comes.\""],
  },
  {
    id: 'did-they-touch', place: 'office', words: ['Pictures right', 'Wrong or late', 'To come'],
    title: 'Did they touch', job: 'Make one noise for every two things that touch', need: [1, .9, .9], sizes: ['14 things, 20 pictures', '100 things, 40 pictures', '300 things, 30 pictures'], par: 135969,
    brief: ["Tonight there is a silent film. Paper leaves, small bells, a few balls and one large moon slide over a sheet of glass. You sit behind the curtain and make the noises. \"I saw the ball go through the bell,\" says Fen after the first try. \"I did not hear it. So which of us is wrong?\"",
      "It is an old film, with 30 pictures a second. From one picture to the next, each thing moves in a straight line, by dx and dy. They are paper, so they slide over each other and nothing bounces. Two things touch when their middles are not further apart than their two radii together.",
      "For every picture, make one noise for each two things that touch at any moment on their way to the next picture. That includes things that already lie on each other at the start. A noise too many is as bad as one too few. All noises must be ready before the next picture, 33,333 ticks later."],
    calls: [['is_open()', 'free', 'True while there are pictures to come'], ['next_picture()', '1 tick and the wait', 'Wait for the next picture. It has .n, .due and .things'], ['picture.things', 'part of a picture, 1 tick for each thing', 'Everything in the picture. thing.n is its number, from 0'], ['thing.x, thing.y', 'part of a thing, free', 'Where its middle is in this picture, in cm'], ['thing.dx, thing.dy', 'part of a thing, free', 'How far it moves before the next picture, in cm, along a straight line'], ['thing.r', 'part of a thing, free', 'Its radius in cm. All things are round'], ['noise(picture, pairs)', '10 ticks, and 1 for each pair', 'Make the noises. pairs is a list or a set of (thing, thing) or (n, n). Each touching pair once']],
    start: `# Move everything, then look which two lie on each other.
while is_open():
    picture = next_picture()
    pairs = []
    for a in picture.things:
        for b in picture.things:
            if a.n < b.n:
                x = (a.x + a.dx) - (b.x + b.dx)
                y = (a.y + a.dy) - (b.y + b.dy)
                if x * x + y * y <= (a.r + b.r) ** 2:
                    pairs.append((a, b))
    noise(picture, pairs)
`,
    setup(r, w) {
      const N = [14, 100, 300][w], P = [20, 40, 30][w], [W, H] = [[48, 24], [70, 36], [100, 50]][w], fast = [0, 1, 8][w], bells = [4, 40, 100][w], strips: Strip[] = [];
      const fresh = (i: number): Paper => {
        const kind = i < fast ? 'ball' : i === fast && w ? 'moon' : i < fast + 1 + bells ? 'bell' : 'leaf', a = between(r, 0, 2 * Math.PI), rad = kind === 'moon' ? [0, 5, 8][w] : kind === 'bell' ? .4 : kind === 'ball' ? .5 : w ? between(r, .5, 1) : between(r, 1.2, 2.4), v = kind === 'ball' ? between(r, ...(w < 2 ? [8, 13] : [14, 32]) as [number, number]) : kind === 'bell' ? 0 : w < 2 ? between(r, .02, .12) : between(r, .1, .5);
        return { h: null as any, n: i, kind, x: between(r, rad, W - rad), y: between(r, rad, H - rad), dx: v * Math.cos(a), dy: v * Math.sin(a), r: +rad.toFixed(2) };
      };
      let now = Array.from({ length: N }, (_, i) => fresh(i));
      for (let k = 0; k < P; k++) {
        // Whatever would leave the glass turns round.
        for (const t of now) { if (t.x + t.dx < t.r || t.x + t.dx > W - t.r) t.dx = -t.dx; if (t.y + t.dy < t.r || t.y + t.dy > H - t.r) t.dy = -t.dy; t.x = clip(t.x, t.r, W - t.r); t.y = clip(t.y, t.r, H - t.r) }
        const p: Strip = { n: k + 1, at: k * FRAME + 1000, h: null as any, list: now, W, H };
        // At dusk nothing touches only on the way: whoever touches also lies there at the end.
        if (!w) for (let go = 0; go < 200; go++) { let again = false; for (const a of now) for (const b of now) if (a.n < b.n && closest(a, b)[0] <= a.r + b.r + .01 !== Math.hypot(a.x + a.dx - b.x - b.dx, a.y + a.dy - b.y - b.dy) <= a.r + b.r - .01) { now[b.n] = fresh(b.n); again = true } if (!again) break }
        for (const t of now) t.h = new Host('thing', { n: t.n, x: new Flt(t.x), y: new Flt(t.y), dx: new Flt(t.dx), dy: new Flt(t.dy), r: new Flt(t.r) });
        p.list = now.slice(); p.h = new Host('picture', { n: p.n, due: p.at + FRAME, things: new Tuple(p.list.map(t => t.h)) }); strips.push(p); now = now.map(t => ({ ...t, x: t.x + t.dx, y: t.y + t.dy }));
      }
      r.total = P; r.dawn = (P + 3) * FRAME + 20000; r.world = { strips, i: 0, open: null as Strip | null, W, H, last: null as any, took: [] as number[], from: 0, right: 0, missed: 0, extra: 0 };
    },
    api: r => {
      const w = () => r.world, name = (p: Strip, n: number) => `${p.list[n].kind} ${n}`;
      const close = (p: Strip, said: Set<number>, twice: number) => {
        const s = w(), { yes, maybe } = touching(p), missed = [...yes].filter(k => !said.has(k)), extra = [...said].filter(k => !yes.has(k) && !maybe.has(k)), late = r.vm.now > p.at + FRAME; s.right = yes.size - missed.length; s.missed = missed.length; s.extra = extra.length + twice;
        s.took.push(r.vm.now - s.from); if (s.took.length > 40) s.took.shift(); s.open = null; s.last = { p, yes, missed, extra };
        const split = (k: number) => [Math.floor(k / 1000), k % 1000];
        if (missed.length || extra.length || twice) {
          r.lost++; r.emit('lost', { road: p.n % 40 });
          if (missed.length) { const [a, b] = split(missed[0]), [, t] = closest(p.list[a], p.list[b]), A = p.list[a], B = p.list[b], end = Math.hypot(A.x + A.dx - B.x - B.dx, A.y + A.dy - B.y - B.dy) - A.r - B.r; r.blame(`picture ${p.n}: ${name(p, a)} touched ${name(p, b)} and nobody heard it. It was after ${Math.round(t * 100)} of 100 parts of the way. At the end they were ${end > 0 ? (end < 1 ? end.toFixed(2) : f1(end)) + ' cm apart' : 'still touching'}`) }
          else if (extra.length) { const [a, b] = split(extra[0]), [d] = closest(p.list[a], p.list[b]); r.blame(`picture ${p.n}: a noise for ${name(p, a)} and ${name(p, b)}, but they never came closer than ${(d - p.list[a].r - p.list[b].r).toFixed(2)} cm`) } else r.blame(`picture ${p.n}: two noises for one touch`);
        } else if (late) { r.late++; r.blame(`picture ${p.n} was right, but ${r.vm.now - p.at - FRAME} ticks late. The audience heard the noises after the touch`); r.emit('send', { road: p.n % 40, late: true }) } else { r.good++; r.emit('send', { road: p.n % 40, late: false }) }
      };
      return {
        next_picture: () => { const s = w(); r.spend(1); if (s.open) { close(s.open, new Set(), 0); if (r.left <= 0) return null } const p: Strip = s.strips[s.i++]; if (!p) return null; rest(r, p.at); s.open = p; s.from = r.vm.now; return p.h },
        noise: (_v, [h, x]) => {
          const s = w(), p: Strip | null = s.open; if (!(h instanceof Host) || h.kind !== 'picture') raise('TypeError', `noise() needs the picture first, not ${typeName(h)}`); if (!p || p.h !== h) return raise('ValueError', 'that picture is over. Call next_picture() for the next one');
          if (!(x instanceof List || x instanceof PSet || x instanceof Tuple || x instanceof Deque)) raise('TypeError', `the pairs must be a list or a set, not ${typeName(x)}`);
          const items: Val[] = x instanceof PSet ? [...x.m.values()] : (x as List).a, said = new Set<number>(); let twice = 0; r.spend(10 + items.length);
          const who = (q: Val) => { if (q instanceof Host && q.kind === 'thing') { if (p.list[q.at.n as number]?.h !== q) raise('ValueError', 'that thing is from another picture'); return q.at.n as number } return int(q, 'the number of a thing', 0, p.list.length - 1) };
          for (const q of items) { if (!(q instanceof Tuple || q instanceof List) || q.a.length !== 2) raise('TypeError', 'each pair must be two things, such as (a, b)'); const a = who((q as Tuple).a[0]), b = who((q as Tuple).a[1]); if (a === b) raise('ValueError', `thing ${a} cannot touch itself`); const k = key(a, b); if (said.has(k)) twice++; said.add(k) }
          close(p, said, twice); return null;
        },
      };
    },
    view: r => {
      const s = r.world, L = s.last, p: Strip = L?.p ?? s.strips[0], w = 48, h = 24, v = Array(w * h).fill(0), panels: Panel[] = [];
      // The window stands where something went wrong, or else around the first thing.
      const eye = L?.missed.length ? [Math.floor(L.missed[0] / 1000), L.missed[0] % 1000] : L?.extra.length ? [Math.floor(L.extra[0] / 1000), L.extra[0] % 1000] : [0, 0], slow = p.list[eye[1]], x0 = Math.round(clip(slow.x + (eye[0] === eye[1] ? slow.dx / 2 : 0) - w / 2, 0, p.W - w)), y0 = Math.round(clip(slow.y + (eye[0] === eye[1] ? slow.dy / 2 : 0) - h / 2, 0, p.H - h));
      const dot = (x: number, y: number, rad: number, c: number) => { for (let j = Math.floor(y - rad - y0 + .5); j <= y + rad - y0; j++) for (let i = Math.floor(x - rad - x0 + .5); i <= x + rad - x0; i++) if (i >= 0 && j >= 0 && i < w && j < h && (rad < 1.2 || (i + x0 - x) ** 2 + (j + y0 - y) ** 2 <= rad * rad) && (c > 1 || !v[j * w + i])) v[j * w + i] = c };
      const rang = new Set<number>(), hush = new Set<number>(); if (L) { for (const k of L.yes) { rang.add(Math.floor(k / 1000)); rang.add(k % 1000) } for (const k of [...L.missed, ...L.extra]) { hush.add(Math.floor(k / 1000)); hush.add(k % 1000) } }
      for (const t of p.list) { const q = far(t); dot(t.x + (q ? 0 : t.dx), t.y + (q ? 0 : t.dy), Math.max(.5, t.r), q ? 2 : 1) }
      for (const t of p.list) if (far(t)) for (let i = 0, n = Math.ceil(Math.hypot(t.dx, t.dy)); i <= n; i++) dot(t.x + t.dx * i / n, t.y + t.dy * i / n, .4, 2);
      for (const t of p.list) if (!far(t) && (hush.has(t.n) || rang.has(t.n))) dot(t.x + t.dx, t.y + t.dy, Math.min(1.1, Math.max(.5, t.r)), hush.has(t.n) ? 3 : 4);
      return [
        { kind: 'grid', label: 'A part of the last picture. Yellow: the way of a fast ball. Blue: touched. Red: got it wrong', w, v },
        { kind: 'bars', label: 'Noises for the last picture', v: [s.right, s.missed, s.extra], names: ['right', 'missing', 'too many'], bad: [s.missed ? 1 : -1, s.extra ? 2 : -1].filter(i => i > 0) },
        { kind: 'line', label: `Ticks you needed for each picture. The next one comes after ${FRAME.toLocaleString('en')}`, v: s.took.slice(), limit: FRAME },
      ];
    },
    hints: ["Look at the yellow line on the board and at the red spots beside it. The ball is before the bell in one picture, and far behind it in the next. In which of the two pictures do they touch?",
      "More looks on the way help a little, but a faster ball slips through again, and every look costs time. Is there one moment that matters more than all the others? Then the second trouble: in the rush there are 300 things. How many pairs is that, and how many of them are even in the same corner of the glass?",
      "Sit on thing a and watch thing b go by. Then a stands still, and b moves by (b.dx - a.dx, b.dy - a.dy) in a straight line. Work out at which part of the way b is nearest to you, between 0 and 1, and look only then. To save pairs, cut the glass into square cells. Write each thing into every cell that its whole way may cross, and compare only things that share a cell. Two things can share two cells. How many noises do they get?",
      "# nearest moment, with b seen from a:\n#     x, y = b.x - a.x, b.y - a.y\n#     vx, vy = b.dx - a.dx, b.dy - a.dy\n#     t = -(x * vx + y * vy) / (vx * vx + vy * vy)\n#     t must stay between ... and ...   (and if nothing moves?)\n#     they touch if the distance at t is not more than a.r + b.r\n#\n# for each thing a:\n#     left  = lowest cell that min(a.x, a.x + a.dx) - a.r is in\n#     right = ...                       (the same for y)\n#     for each cell (i, j) of this box:\n#         test a against all that are already in the cell\n#         put a into it\n# collect the pairs in a set"],
    card: { name: "Collision detection: broad phase, narrow phase and swept tests", plain: "First throw away all pairs that are not even near each other. Then test the rest over the whole way, not only at its end.", work: "A fast thing that passes a thin one between two pictures is called tunnelling. Physics engines have a switch against it: continuous detection in Unity, the bullet flag in Box2D. It is off for most things, because it costs more. The rough first look is the broad phase. A grid is good when things have similar sizes. Box2D keeps a tree of boxes instead, and another classic way is to sort by the left edge and sweep across. All three work tonight. The same trick finds shops near you on a map and planes that come too close. Here nothing bounces. In a real engine the first touch changes the way of both things, so the rest of the step has to be worked out again.", practise: "LeetCode 836 Rectangle Overlap and 1401 Circle and Rectangle Overlapping for the exact tests.", say: "In your game, bullets sometimes fly through thin doors, but only on slow machines. Why only there, and what are two ways to repair it?", twist: "One thing is as large as half the glass, and a thousand are as small as a coin. How large do you make the cells?" },
    found: ["The ball crosses the moon, a leaf and three bells, and every one of them is heard. In the third row somebody laughs, a second before anything funny happens. They have seen this film before.",
      "Behind the curtain lies everything that once made a noise here: coconut shells, a sheet of tin for thunder, a box of gravel with two worn hollows, where somebody walked for years without getting anywhere."],
  },
  {
    id: 'from-here', place: 'yard', words: ['Pictures right', 'Wrong or late', 'To draw'],
    title: 'From here', job: 'Draw the stage as somebody sees it from their seat', need: [1, .9, .9], sizes: ['12 pictures, 5 crates', '30 pictures, 11 things', '40 pictures, 28 things'], par: 633268,
    brief: ["Two seats in the picture house cost the same, and one of them stands behind a pillar. So Fen wants to hang a drawing beside every seat. \"Not how the stage is,\" they say. \"How it looks from here.\"",
      "Each thing has a card with its corners, in its own measure, and with the edges between them. Its size, its tilt and its turn all work round its own point (0, 0, 0). It is tilted first and turned afterwards, and .x, .y and .z say where that point stands. A thing can also stand on another one. Then its place is measured on that thing, and whatever happens to the lower one happens to both. The person in the seat works the same way: they tilt their head, turn, and sit at a place.",
      "Draw every edge that can be seen on the canvas. What sticks out over the side is cut off for you. A picture counts when all its lines are right, and it must be ready before the next one, 100,000 ticks later. The stage moves, so the cards change with every picture.",
      "In the rush you are carried down the aisle. Some things are behind you then. A carpet and two ropes begin behind the last row, run under your seat, and end at the stage."],
    calls: [['is_open()', 'free', 'True while there are pictures to draw'], ['next_picture()', '1 tick and the wait', 'Wait for the next picture. It has .n, .due and .seat'], ['picture.seat', 'part of a picture, free', 'The eye: .x (right), .y (up), .z (towards the stage) in metres, .turn (to the right) and .tilt (up) in radians'], ['THINGS', 'free', 'How many things there are, numbered from 0'], ['thing(n)', '500 ticks', 'Read the card of a thing: .name, .x, .y, .z, .turn, .tilt, .size, .on (the number of the thing it stands on, or None), .corners and .edges'], ['line(n, k, start, end)', '10 ticks', 'Draw edge k of thing n. start and end are places on the canvas, (x, y). The middle is (0, 0), the canvas goes from -2 to 2 across and from -1 to 1 up'], ['show()', '10 ticks', 'The picture is ready'], ['ZOOM', 'free', '2.5. A point 1 metre to the side and 1 metre away lies at 2.5 on the canvas']],
    start: `from math import sin, cos

def turned(p, a):         # to the right, seen from above
    x, y, z = p
    return (x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a))

def tilted(p, a):         # up
    x, y, z = p
    return (x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a))

def on_stage(p, t):       # from the thing to the stage
    x, y, z = p
    p = (x * t.size + t.x, y * t.size + t.y, z * t.size + t.z)
    return turned(tilted(p, t.tilt), t.turn)

def from_seat(p, seat):   # from the stage to the eye
    x, y, z = tilted(turned(p, -seat.turn), -seat.tilt)
    return (x - seat.x, y - seat.y, z - seat.z)

def on_canvas(p):         # what is far away looks small
    x, y, z = p
    return (ZOOM * x / z, ZOOM * y / z)

while is_open():
    picture = next_picture()
    for n in range(THINGS):
        t = thing(n)
        spots = []
        for corner in t.corners:
            p = from_seat(on_stage(corner, t), picture.seat)
            spots.append(on_canvas(p))
        for k, (i, j) in enumerate(t.edges):
            line(n, k, spots[i], spots[j])
    show()
`,
    setup(r, w) {
      const P = [12, 30, 40][w], q = Array.from({ length: 24 }, () => r.rnd()), shots: Shot[] = [];
      for (let k = 0; k < P; k++) { const { cards, seat } = stage(w, k / P, q), at = k * LIMIT + 1000; shots.push({ n: k + 1, at, seat, cards, truth: null, hosts: cards.map(() => null), h: new Host('picture', { n: k + 1, due: at + LIMIT, seat: new Host('seat', { x: new Flt(seat[0]), y: new Flt(seat[1]), z: new Flt(seat[2]), turn: new Flt(seat[3]), tilt: new Flt(seat[4]) }) }) }) }
      r.total = P; r.dawn = (P + 3) * LIMIT; r.world = { shots, i: 0, open: null as Shot | null, drawn: new Map<number, Line>(), last: null as any, took: [] as number[], from: 0, tally: [0, 0, 0, 0] };
    },
    consts: r => ({ THINGS: r.world.shots[0].cards.length, ZOOM: new Flt(ZOOM) }),
    api: r => {
      const w = () => r.world, shapes = new Map(Object.entries(SHAPES).map(([n, [c, e]]) => [n, [new Tuple(c.map(p => new Tuple(p.map(x => new Flt(x))))), new Tuple(e.map(p => new Tuple(p)))]]));
      const now = (what: string): Shot => w().open ?? raise('RuntimeError', `there is no open picture. Call next_picture() before ${what}`);
      const show = (say = true) => {
        const s = w(), p: Shot = s.open, right: Line[] = [], wrong: Line[] = [], gone: Line[] = []; let bad = '', far = 0, miss = 0, ghost = 0; s.open = null; const same = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < SLIP, at = (a: number[]) => `(${a[0].toFixed(2)}, ${a[1].toFixed(2)})`;
        for (const [k, t] of seen(p)) {
          const d: Line | undefined = s.drawn.get(k), l = d && inside(d.a, d.b), who = `line ${k % 100} of the ${p.cards[Math.floor(k / 100)].name}, thing ${Math.floor(k / 100)},`; if (!t && !l) continue; if (t && !l && same(t.a, t.b) || l && !t && same(l[0], l[1])) continue;
          const mine = l && { n: Math.floor(k / 100), k: k % 100, a: l[0], b: l[1] }; if (t && l && (same(t.a, l[0]) && same(t.b, l[1]) || same(t.a, l[1]) && same(t.b, l[0]))) { right.push(t); continue }
          if (!t) { ghost++; wrong.push(mine!); bad ||= `${who} is on the canvas, but it cannot be seen from this seat` } else if (!l) { miss++; gone.push(t); bad ||= `${who} is missing. From this seat it runs from ${at(t.a)} to ${at(t.b)}` } else { far++; wrong.push(mine!); gone.push(t); bad ||= `${who} runs from ${at(l[0])} to ${at(l[1])}. From this seat it runs from ${at(t.a)} to ${at(t.b)}` }
        }
        keep(s.took, r.vm.now - s.from, 40); s.tally = [right.length, far, miss, ghost]; s.last = { p, right, wrong, gone }; const late = r.vm.now - p.at - LIMIT;
        if (bad) { r.lost++; r.blame(`picture ${p.n}: ${say ? bad : 'nobody called show()'}`); r.emit('lost', { road: p.n % 40 }) } else if (late > 0) { r.late++; r.blame(`picture ${p.n} was right, but ${late} ticks late`); r.emit('send', { road: p.n % 40, late: true }) } else { r.good++; r.emit('send', { road: p.n % 40, late: false }) }
      };
      return {
        next_picture: () => { const s = w(); r.spend(1); if (s.open) { show(false); if (r.left <= 0) return null } const p: Shot = s.shots[s.i++]; if (!p) return null; rest(r, p.at); s.open = p; s.from = r.vm.now; s.drawn = new Map(); return p.h },
        thing: (_v, [x]) => { const p = now('thing()'), n = int(x, 'the number of the thing', 0, p.cards.length - 1), c = p.cards[n], [corners, edges] = shapes.get(c.shape)!; r.spend(500); return p.hosts[n] ??= new Host('thing', { n, name: c.name, x: new Flt(c.x), y: new Flt(c.y), z: new Flt(c.z), turn: new Flt(c.turn), tilt: new Flt(c.tilt), size: new Flt(c.size), on: c.on, corners, edges }) },
        line: (_v, [x, y, a, b]) => {
          const p = now('line()'), n = int(x, 'the number of the thing', 0, p.cards.length - 1), k = int(y, 'the number of the edge', 0, SHAPES[p.cards[n].shape][1].length - 1);
          const spot = (q: Val, what: string) => { if (!(q instanceof Tuple || q instanceof List) || q.a.length !== 2) raise('TypeError', `the ${what} of a line must be a place on the canvas, such as (0.5, -0.2)`); return (q as Tuple).a.map(c => clip(num(c, `the ${what} of a line`), -1e9, 1e9)) };
          const s = spot(a, 'start'), e = spot(b, 'end'); r.spend(10); w().drawn.set(n * 100 + k, { n, k, a: s, b: e }); return null;
        },
        show: () => { now('show()'); r.spend(10); show(); return null },
      };
    },
    view: r => {
      const s = r.world, L = s.last, nodes: Dot[] = [], edges: { a: number; b: number; s: 0 | 1 | 2 | 3 | 4 }[] = [], spots = new Map<string, number>();
      const dot = (p: number[], k: 1 | 3 | 4, n: number) => { const id = `${n} ${k} ${p[0].toFixed(3)} ${p[1].toFixed(3)}`; let i = spots.get(id); if (i === undefined) { spots.set(id, i = nodes.length); nodes.push({ x: clip(p[0] / 4 + .5, 0, 1), y: clip(.5 - p[1] / 2, 0, 1), s: k }) } return i }, draw = (l: Line, k: 1 | 3 | 4) => { if (nodes.length < 59) edges.push({ a: dot(l.a, k, l.n), b: dot(l.b, k, l.n), s: k }) };
      if (L) { const n = L.gone.length ? 9 : 0; L.wrong.slice(0, 14).forEach((l: Line) => draw(l, 3)); L.gone.slice(0, n).forEach((l: Line) => draw(l, 1)); const many = (l: Line) => SHAPES[L.p.cards[l.n].shape][0].length; L.right.slice().sort((a: Line, b: Line) => many(a) - many(b) || a.n - b.n || a.k - b.k).forEach((l: Line) => draw(l, 4)) }
      return [
        { kind: 'graph', label: 'Your last picture, or a part of it. Blue: right. Red: wrong. Grey: where a line should be', nodes, edges },
        { kind: 'bars', label: 'Lines of the last picture', v: s.tally.slice(), names: ['right', 'in the wrong place', 'missing', 'cannot be seen from here'], bad: s.tally.flatMap((x: number, i: number) => i && x ? [i] : []) },
        { kind: 'line', label: `Ticks you needed for each picture. The next one comes after ${LIMIT.toLocaleString('en')}`, v: s.took.slice(), limit: LIMIT },
      ];
    },
    hints: ["Look at the first pictures of the second wave. There the seat still looks straight ahead, and only the things are turned. Two crates stand at the sides, on nothing but the stage. The drawing has them far away from their place. What happens to a crate at x = 4.5 when you first carry it there, and then turn it round the point (0, 0, 0)?",
      "So the order matters. Which of these has to come first for a thing: size, tilt, turn, place? Then the seat. You do not want to put the eye on the stage. You want to undo it, so that the eye is at (0, 0, 0) and looks straight ahead. If somebody puts on socks and then shoes, in which order do they take them off?",
      "For a corner: size, tilt, turn, place. If the thing stands on another one, do the same four with the lower card, and so on down to the stage. For the seat, go backwards: take away the place, turn by minus turn, tilt by minus tilt. Now z says how far in front of the eye a corner is. If z is below 0, dividing by it throws the corner to the other side of the canvas, upside down. What should happen to a rope with one end in front of you and one end behind you? And how often do you read the same card?",
      "# at the start of a picture: cards = every card, read once\n# corner -> stage:\n#     x, y, z = turned(tilted(size * corner, t.tilt), t.turn)\n#     add t.x, t.y, t.z\n#     t.on is not None?  Again, with cards[t.on]\n# stage -> eye:\n#     ...                          (three things, backwards)\n# for each edge, with ends a and b seen from the eye:\n#     both z below 0.05:  nothing to draw\n#     one of them:        move that end along the edge until z is 0.05\n#         part = (0.05 - a[2]) / (b[2] - a[2])\n#         a = ...\n#     then divide by z, and draw"],
    card: { name: "Model, view and projection transforms, and clipping at the near plane", plain: "Carry every point from its own space to the world, then into the space of the eye by undoing the eye, then divide by the distance. The order of turning and moving matters.", work: "Every 3D game, map and drawing program does this for each corner of each picture. Each step is written as a table of 4 by 4 numbers, a matrix, so that a whole chain can be multiplied into one. That is done once for each thing, and the graphics card then uses it for all its corners. With columns, the matrix on the right works first, so the code reads place * turn * tilt * size. Things that stand on things are called a scene graph. The card also cuts at the near plane for you, before it divides. Real programs measure turns with four numbers, called quaternions, because three angles can lock into each other. Tonight you see through the crates. Hiding what lies behind something else is another job.", practise: "LeetCode 48 Rotate Image for the feeling of a turn. Then write 40 lines of plain Python that put a turning cube into an SVG file, and open it in a browser.", say: "You wanted a door to swing on its hinge, and instead it flies in a circle round the whole house. What went wrong, and how do you repair it?", twist: "The two rails of a straight track meet far away on the canvas. Work out the point where they meet, only from the turn and the tilt of the seat." },
    found: ["Fen sits down in the last row, holds your drawing up at arm's length, and closes one eye. The lines on the paper and the edges of the stage fall together. They stay like that for quite a while.",
      "\"People think a picture shows a thing,\" says Fen. \"It shows where somebody stood.\" Then they take the drawing for the seat behind the pillar. It is a very good drawing of a pillar. They hang it up all the same, and lower the price."],
  },
];
