import { Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { Flt, Host, int, method, num, shuffle } from '../kit.ts';

const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const between = (r: Run, a: number, b: number) => a + r.rnd() * (b - a);
/** A random number with the shape of a bell: middle 0, spread 1. */
const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const f1 = (x: number) => String(+x.toFixed(1));

// ---- steady-now: hoists with a motor, a crate and a goal ----
const TURN = 2000, DT = .02, NEAR = 1, PAST = 30, STILL = 50, SNAP = 40;
type Lift = { goal: number; hold: number; limit: number; jam: number };
type Hoist = { h: Host; n: number; y: number; v: number; motor: number; ask: number; raw: number; jobs: Lift[]; i: number; from: number; still: number; turns: number; stuck: number; teeth: number; red: number; hist: number[]; goals: number[]; asks: number[]; dead: boolean };

// ---- where-am-i: a cart with two wheels, a yard, and a few painted posts ----
const AXLE = .8, SIGHT = 13, BLUR = .6, CLOSE = 1, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- two-liars: machines on two legs, each with a gyroscope and a level ----
const WRONG = 4, FALL = 10, GRACE = 25;
type Walker = { h: Host; n: number; lean: number; wave: number[]; bias: number; shake: [number, number][]; t: number; len: number; done: number; said: number; wrong: number; down: number; told: number[]; real: number[]; level: number[] };

// ---- reach-for-it: an arm with two parts ----
const UPPER = 60, FORE = 45, LOW = -.9, HIGH = .9, FINGERS = 1, LINE = 2;
type Pose = [number, number];
const hand = ([s, e]: Pose) => [UPPER * Math.cos(s) + FORE * Math.cos(s + e), UPPER * Math.sin(s) + FORE * Math.sin(s + e)];
/** The pose that puts the hand on a point, with the elbow on one side, or null. */
const reach = (x: number, y: number, side: number): Pose | null => { const c = (x * x + y * y - UPPER ** 2 - FORE ** 2) / (2 * UPPER * FORE); if (Math.abs(c) > 1) return null; const e = side * Math.acos(c); return [wrap(Math.atan2(y, x) - Math.atan2(FORE * Math.sin(e), UPPER + FORE * Math.cos(e))), e] };
/** How sure we are that a point can be reached with the elbow on one side: 1 yes, -1 no, 0 too close to call. */
const sure = (x: number, y: number, side: number) => { const d = Math.hypot(x, y); if (d > UPPER + FORE + 3 || d < UPPER - FORE - 3) return -1; if (d > UPPER + FORE - 2 || d < UPPER - FORE + 2) return 0; const p = reach(x, y, side); return fits(p, -.04) ? 1 : fits(p, .04) ? 0 : -1 };
const fits = (p: Pose | null, room = 0) => !!p && p[0] >= LOW - room && p[0] <= HIGH + room;

export const robotA: Night[] = [
  {
    id: 'steady-now', place: 'yard', words: ['Standing still', 'Crashed or late', 'To move'],
    title: 'Steady now', job: 'Bring every crate to its height and make it stand still', need: [1, .85, .9], sizes: ['1 hoist, 6 crates', '2 hoists, 40 moves', '4 hoists, 160 moves'], par: 160,
    brief: ['Down by the harbour of Lowmere lies the walking yard. Tobias Rook built most of the machines in it, and he talks to all of them. "Easy now," he says to a hoist. The hoist drops a crate. "We are still getting to know each other," he explains.',
      'Every hoist has a crate and a goal, a height in centimetres. 50 times a second you choose how hard its motor pulls. A crate has arrived when it stays within 1 cm of its goal for one second. Then the next goal comes. One move may take 12 seconds, and a crate that goes 30 cm past its goal hits the next shelf.',
      'At dusk the hook is empty and the bearings are stiff. Then Tobias oils them, and the crates get heavy. Every crate has its own weight, and nobody tells you what it is. In the rush a rope sometimes catches, and the crate stands still for a few seconds, however hard you pull. Then it comes free.',
      'Many goals of the rush are only a few centimetres away. And mind the gears. Each has 30 teeth, and one breaks every time the power jumps by more than 40 from one turn to the next. A hoist without teeth is out for the night.'],
    calls: [['is_open()', 'free', 'True while there are crates to move'], ['HOISTS', 'free', 'All hoists, in a tuple. Each has a .name'], ['hoist.height, hoist.goal', 'part of a hoist, free', 'Where the crate is now, and where it should be, in cm'], ['hoist.pull(power)', 'part of a hoist, 1 tick', 'From -100 (down) to 100 (up). The motor cannot do more, so 500 is the same as 100. It holds this power until you change it'], ['turn()', 'the rest of the turn', 'Wait for the next turn, 0.02 seconds after the last one']],
    start: `# The further away the crate is, the harder we pull.
while is_open():
    for hoist in HOISTS:
        gap = hoist.goal - hoist.height
        hoist.pull(2 * gap)
    turn()
`,
    setup(r, w) {
      const K = [1, 2, 4][w], each = [6, 20, 40][w], names = ['Ada', 'Bo', 'Cleo', 'Dot'], hoists: Hoist[] = [];
      for (let n = 0; n < K; n++) {
        const jobs: Lift[] = []; let at = 100, hold = w ? between(r, 20, 50) : 0;
        for (let i = 0; i < each; i++) {
          const small = w === 2 ? i % 5 > 0 : w === 1 ? i % 2 > 0 : false; let goal: number;
          if (small) goal = at + (r.rnd() < .5 ? -1 : 1) * between(r, 3, 6); else { do goal = between(r, 30, 270); while (Math.abs(goal - at) < 70 || w === 2 && i % 10 === 0 && goal < at + 90 && at < 160); if (w) hold = between(r, 15, 62) }
          goal = clip(Math.round(goal), 25, 275); jobs.push({ goal, hold: Math.round(hold), limit: [15, 12, 12][w], jam: w === 2 && !small && Math.abs(goal - at) > 85 && r.rnd() < .75 ? between(r, 2.5, 4) : 0 }); at = goal;
        }
        const h = new Host('hoist', { name: names[n], height: new Flt(100), goal: jobs[0].goal }); hoists.push({ h, n, y: 100, v: 0, motor: jobs[0].hold, ask: jobs[0].hold, raw: jobs[0].hold, jobs, i: 0, from: 100, still: 0, turns: 0, stuck: 0, teeth: 30, red: -1, hist: [], goals: [], asks: [], dead: false });
      }
      r.total = K * each; r.dawn = Math.round(each * [15, 9, 9][w] * 50 * TURN + 20000); r.world = { K, hoists, turn: 0, rub: [3.2, 1.2, 1.2][w], focus: 0, over: [] as number[] };
    },
    consts: r => ({ HOISTS: new Tuple(r.world.hoists.map((h: Hoist) => h.h)) }),
    api: r => {
      const w = () => r.world;
      const next = (h: Hoist) => { h.i++; h.from = h.y; h.still = h.turns = h.stuck = 0; const j = h.jobs[h.i]; if (j) h.h.at.goal = j.goal };
      const bad = (h: Hoist, why: string) => { h.red = w().turn; w().focus = h.n; r.blame(why); r.emit('crash', { road: h.n }) };
      /** One turn of the real world: 20 milliseconds in 8 small steps. */
      const go = (h: Hoist) => {
        const s = w(), j = h.jobs[h.i]; h.turns++;
        for (let k = 0; k < 8; k++) {
          const dt = DT / 8; h.motor += (h.ask - h.motor) * dt / .06; const mass = .8 + j.hold / 80, a = (4 * (h.motor - j.hold) - s.rub * h.v) / mass;
          if (j.jam > 0 && Math.abs(h.y - h.from) > 12) { j.jam -= dt; h.stuck++; h.v = 0; continue }
          h.v += a * dt; h.y += h.v * dt; if (h.y < 0) { h.y = 0; h.v = Math.max(0, h.v) } if (h.y > 320) { h.y = 320; h.v = Math.min(0, h.v) }
        }
        h.h.at.height = new Flt(h.y); const way = Math.sign(j.goal - h.from) || 1, past = (h.y - j.goal) * way;
        h.still = Math.abs(h.y - j.goal) <= NEAR ? h.still + 1 : 0;
        if (past > PAST) { r.lost++; bad(h, `${h.h.at.name} went ${Math.round(past)} cm past its goal of ${j.goal} cm and hit the next shelf`); next(h) }
        else if (h.still >= STILL) { r.good++; r.emit('send', { road: h.n * 5 + h.i % 5, late: false }); next(h) }
        else if (h.turns - h.stuck / 8 > j.limit * 50) { r.late++; bad(h, `${h.h.at.name} did not come to rest at ${j.goal} cm. After ${j.limit} seconds it was at ${f1(h.y)} cm`); next(h) }
      };
      for (const h of w().hoists as Hoist[]) h.h.at.pull = method('pull(power)', (_v, [x]) => {
        const p = num(x, 'the power'); r.spend(1); if (h.dead) return null; const q = clip(p, -100, 100); h.raw = p;
        if (Math.abs(q - h.ask) > SNAP && h.jobs[h.i] && w().turn) { h.teeth--; w().focus = h.n; if (h.teeth <= 0) { h.dead = true; const n = h.jobs.length - h.i; r.lost += n; bad(h, `the gear of ${h.h.at.name} lost its last tooth. The power had jumped by more than ${SNAP} in one turn too many times`) } } h.ask = q; return null;
      });
      return {
        turn: () => {
          const s = w(); r.spend(1); rest(r, Math.floor(r.vm.now / TURN) * TURN + TURN); s.turn++;
          for (const h of s.hoists as Hoist[]) { if (!h.jobs[h.i] || h.dead) continue; go(h); if (s.turn % 3 === 0) { keep(h.hist, h.y, 75); keep(h.goals, h.h.at.goal as number, 75); keep(h.asks, clip(h.raw, -300, 300), 75) } if (r.left <= 0) break }
          return null;
        },
      };
    },
    score: r => Math.round(r.world.turn / 50), unit: 'seconds until the last crate stands still',
    view: r => {
      const s = r.world, K = s.K, wide = K * 5, high = 17, v = Array(wide * high).fill(0), row = (y: number) => clip(Math.round((300 - y) / 300 * (high - 1)), 0, high - 1), f: Hoist = s.hoists[s.focus], j = f.jobs[f.i], name = f.h.at.name, caught = j && j.jam > 0 && f.turns > 5 && f.stuck > 0;
      for (const h of s.hoists as Hoist[]) { const x = h.n * 5, a = row(h.y), g = row(h.h.at.goal as number) * wide + x; for (let i = 0; i < a; i++) v[i * wide + x + 2] = 1; const c = h.dead ? 5 : s.turn - h.red < 60 && h.red >= 0 ? 3 : 2; v[a * wide + x + 1] = v[a * wide + x + 2] = v[a * wide + x + 3] = c; v[g] = v[g + 4] = 4 }
      return [
        { kind: 'grid', label: `Ropes with crates. Blue: the goal. Red: went wrong. Dark: no teeth left`, w: wide, v },
        { kind: 'line', label: caught ? `${name}: height in cm. The rope has caught, and nothing moves` : `${name}: height in cm. Dashed: the goal${j ? `. It is ${f1(Math.abs(f.y - j.goal))} cm too ${f.y < j.goal ? 'low' : 'high'}` : ''}`, v: f.hist.slice(), v2: f.goals.slice() },
        { kind: 'line', label: `Power you ask ${name} for. It gives 100 at most. Teeth left: ${s.hoists.map((h: Hoist) => h.teeth).join(', ')}`, v: f.asks.slice(), limit: 100 },
      ];
    },
    hints: ['Look at the height on the board. After the bearings are oiled, the crate comes in fast and flies past the goal. The pull only becomes zero at the goal itself, and by then nothing stops the crate. If it does come to rest, it hangs below the goal. How much pull does a heavy crate get when the gap is zero?',
      'There are two faults, so you need two more voices beside the gap. What could you measure to brake a crate that comes in too fast? And if a crate hangs 10 cm too low for a whole second, and then for another one, what should slowly change?',
      'Pull = 3 * gap, minus 1.5 * speed, plus a memory. The memory grows by 1.2 * gap in each second, until it carries the weight alone. Now two traps. While the rope is caught, the gap stays large: what happens to your memory, although the motor already gives all it has? And if you take the speed from the change of the gap, what does it look like in the turn when the goal jumps?',
      '# One set of numbers for each hoist:\n#     memory = 0\n#     last = hoist.height\n# In every turn:\n#     gap = hoist.goal - hoist.height\n#     speed = (hoist.height - last) * 50     # from the height,\n#     last = hoist.height                    # not from the gap\n#     power = 3 * gap - 1.5 * speed + memory\n#     if ... :            # when may the memory grow?\n#         memory += 1.2 * gap / 50\n#     hoist.pull(power)'],
    card: { name: 'PID control, with anti-windup and derivative on measurement', plain: 'Three voices steer the motor: how far away it is now (P), what has been missing for a while (I), and how fast it moves (D). Stop the memory while the motor is already at its end, and take the speed from the thing itself, never from the gap.', work: 'Ovens, 3D printers, cruise control, drones and most machines in a factory use this loop. The words to know are windup (the memory grows while the motor can do no more, and then it overshoots for a long time) and derivative kick (a new goal looks like an endless speed for one turn). Most real loops use only P and I, because a real sensor is noisy and D makes noise louder. Those that use D smooth it first. Tonight the height is measured without noise, and the crates have simple friction and no swinging rope.', practise: 'Simulate an oven in 30 lines of Python: warmth goes up with the heater and down towards the room. Write a PID for it. Then limit the heater, open the oven door for a minute, and watch the memory wind up.', say: 'Your oven overshoots by 20 degrees after every cold start, but not after small changes. What is happening, and how do you stop it?', twist: 'The height now trembles by 2 mm in every reading. How big is the speed that you compute from two readings, and what do you do about it?' },
    found: ['The last crate stops at its shelf and does not even hum. Tobias pats the hoist. "Like that," he says. "Was that so hard?" It is not clear which of you he means.',
      'On clear nights you can see the Far Light from the yard, very small, out on the water. It blinks. "I used to blink back," says Tobias. "With a lantern. One gets lonely among machines, whatever they tell you."'],
  },
  {
    id: 'where-am-i', place: 'yard', words: ['On the mark', 'Missed or late', 'To bring'],
    title: 'Where am I', job: 'Bring every parcel to its mark, with a cart that cannot see where it is', need: [.75, .9, .75], sizes: ['8 parcels, a small yard', '30 parcels', '100 parcels, oil on the ground'], par: 3487462,
    brief: ['The oldest cart in the yard is called Mabel. Tobias tells her where to go, and she goes, more or less. "She knows how far she has rolled," he says. "She thinks that is the same as knowing where she is."',
      'Drop every parcel within 1 metre of its mark at parcel.x, parcel.y. roll(left, right) turns the two wheels by that many metres and gives back what the wheels have counted. The wheels are AXLE metres apart, and when one rolls further than the other, the cart turns. Nobody tells you where the cart is. The program on the desk adds it up from the wheels.',
      'But the wheels are not quite the same size, and stones push the cart about. The wheels do not notice. Painted posts stand in the yard, and their places are known. look() shows every post within 13 metres: how far ahead of the cart it is, and how far to the left. Each of these two numbers is usually off by half a metre or more.',
      'In the rush there is oil on the ground, and long ways lead through places without any post. pin() costs nothing. It draws the place where you think the cart is, beside the place where it really is.'],
    calls: [['is_open()', 'free', 'True while there are parcels to bring'], ['wait()', '1 tick', 'Sleep until the tray has a parcel'], ['take()', '2 ticks', 'Pick up the oldest parcel. It has .x, .y and .due'], ['START', 'free', 'Where the cart begins: x, y (metres) and facing (radians, 0 is along x, and growing means turning left)'], ['AXLE', 'free', 'Metres between the two wheels'], ['roll(left, right)', '1,000 ticks a metre, and 50', 'Turn the wheels. A number below 0 rolls back. Returns (left, right) as the wheels counted them'], ['look()', '300 ticks', 'All posts in sight, as a tuple. Each has .ahead and .left in metres, as the cart sees it, and .post.x and .post.y, its true place in the yard'], ['drop(parcel)', '10 ticks', 'Leave the parcel here'], ['pin(x, y, facing)', 'free', 'Draw on the board where you think the cart is']],
    start: `from math import atan2, cos, hypot, sin

x, y, facing = START    # metres, metres, radians

def wrap(angle):
    # The same angle, written between -pi and pi.
    return atan2(sin(angle), cos(angle))

def move(left, right):
    # The wheels count how far they rolled. Add it up.
    global x, y, facing
    left, right = roll(left, right)
    ahead = (left + right) / 2
    middle = facing + (right - left) / AXLE / 2
    x += ahead * cos(middle)
    y += ahead * sin(middle)
    facing = wrap(facing + (right - left) / AXLE)
    pin(x, y, facing)

while is_open():
    wait()
    parcel = take()
    while hypot(parcel.x - x, parcel.y - y) > 0.2:
        turn = wrap(atan2(parcel.y - y, parcel.x - x) - facing)
        move(-turn * AXLE / 2, turn * AXLE / 2)
        step = min(1, hypot(parcel.x - x, parcel.y - y))
        move(step, step)
    drop(parcel)
`,
    setup(r, w) {
      const X = [16, 40, 50][w], Y = [10, 24, 26][w], N = [8, 30, 100][w], posts: Host[] = [], put = (x: number, y: number) => posts.push(new Host('post', { name: 'P' + (posts.length + 1), x: new Flt(x), y: new Flt(y) }));
      if (!w) { put(1, 1); put(15, 1); put(8, 9.5) }
      else if (w === 1) for (const [x, y] of [[2, 2], [20, 1], [38, 3], [38, 22], [20, 23], [3, 21]]) put(x, y);
      else for (const [x, y] of [[1, 3], [6, 24], [10, 12], [40, 14], [44, 2], [49, 23]]) put(x, y);
      let x = X / 2, y = Y / 2, t = 0; const x0 = x, y0 = y; for (let i = 0; i < N; i++) { let a = 0, b = 0, d = 0; do { a = between(r, 2, X - 2); b = between(r, 2, Y - 2); d = Math.hypot(a - x, b - y) } while (d < X / 4 || posts.some(p => Math.hypot((p.at.x as Flt).f - a, (p.at.y as Flt).f - b) < 1.5)); t += d * 2400 + 6000; r.letter(i ? 1 : 0, t + 60000, i % 40, { x: new Flt(+a.toFixed(2)), y: new Flt(+b.toFixed(2)) }, 'parcel'); x = a; y = b }
      r.dawn = Math.round(t * 1.1 + 60000);
      const oil = w === 2 ? Array.from({ length: 5 }, () => [between(r, 5, X - 5), between(r, 4, Y - 4), 1.5]) : [];
      r.world = { X, Y, posts, oil, x: x0, y: y0, a: 0, px: x0, py: y0, pa: 0, big: w ? (r.rnd() < .5 ? -1 : 1) * between(r, .002, .004) : 0, slip: [.004, .012, .008][w], seen: [] as Host[], off: [] as number[], turned: [] as number[], path: [] as number[][] };
    },
    consts: r => ({ AXLE: new Flt(AXLE), START: new Tuple([new Flt(r.world.x), new Flt(r.world.y), new Flt(0)]) }),
    api: r => {
      const w = () => r.world;
      return {
        roll: (_v, [a, b]) => {
          const s = w(), L = num(a, 'the left wheel'), R = num(b, 'the right wheel'); if (!(Math.abs(L) <= 50 && Math.abs(R) <= 50)) raise('ValueError', 'roll() turns a wheel by at most 50 metres in one go');
          r.spend(Math.ceil(50 + 1000 * Math.max(Math.abs(L), Math.abs(R)))); const way = Math.max(Math.abs(L), Math.abs(R)), n = Math.max(1, Math.ceil(way / .25)), l = L * (1 + .01 * bell(r)), q = R * (1 + .01 * bell(r)); s.seen = [];
          for (let i = 0; i < n; i++) { const e = Math.sqrt(way / n), dl = l / n + s.slip * bell(r) * e * .4, dr = q / n * (1 + s.big) + s.slip * bell(r) * e * .4, oily = s.oil.some((o: number[]) => Math.hypot(o[0] - s.x, o[1] - s.y) < o[2]), d = (dl + dr) / 2, da = (dr - dl) / AXLE + (oily ? .03 * bell(r) : 0); s.a = wrap(s.a + da / 2); s.x += d * Math.cos(s.a); s.y += d * Math.sin(s.a); s.a = wrap(s.a + da / 2) }
          s.x = clip(s.x, 0, s.X); s.y = clip(s.y, 0, s.Y); return new Tuple([new Flt(l), new Flt(q)]);
        },
        look: () => { const s = w(); r.spend(300); const c = Math.cos(s.a), q = Math.sin(s.a); s.seen = s.posts.filter((p: Host) => Math.hypot((p.at.x as Flt).f - s.x, (p.at.y as Flt).f - s.y) < SIGHT); return new Tuple(s.seen.map((p: Host) => { const dx = (p.at.x as Flt).f - s.x, dy = (p.at.y as Flt).f - s.y; return new Host('sighting', { post: p, ahead: new Flt(dx * c + dy * q + BLUR * bell(r)), left: new Flt(-dx * q + dy * c + BLUR * bell(r)) }) })) },
        pin: (_v, [a, b, c]) => { const s = w(); s.px = num(a, 'x'); s.py = num(b, 'y'); s.pa = num(c, 'the angle'); if (!Number.isFinite(s.px + s.py + s.pa)) { s.px = s.py = s.pa = 0; raise('ValueError', 'pin() needs ordinary numbers, and one of these is endless') } keep(s.off, clip(Math.hypot(s.px - s.x, s.py - s.y), 0, 10), 70); if (!s.path.length || Math.hypot(s.path[s.path.length - 1][0] - s.x, s.path[s.path.length - 1][1] - s.y) > s.X / 40) keep(s.path, [s.x, s.y, clip(s.px, -1e3, 1e3), clip(s.py, -1e3, 1e3)], 16); keep(s.turned, Math.min(45, Math.abs(wrap(s.pa - s.a)) * 180 / Math.PI), 70); return null },
        drop: (_v, [h]) => { const s = w(), l = r.held(h, 'drop'); r.spend(10); const d = Math.hypot(s.x - (l.h.at.x as Flt).f, s.y - (l.h.at.y as Flt).f); if (d <= CLOSE) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`parcel ${l.h.at.id} fell ${f1(d)} metres from its mark`); r.emit('lost', { road: l.road }) } return null },
      };
    },
    view: r => {
      const s = r.world, X = s.X, Y = s.Y, at = (x: number, y: number, k: 0 | 1 | 2 | 3 | 4, name?: string) => { nodes.push({ x: clip(x / X, 0, 1), y: clip(1 - y / Y, 0, 1), s: k, name }); return nodes.length - 1 }, nodes: { x: number; y: number; s: 0 | 1 | 2 | 3 | 4; name?: string }[] = [], edges: { a: number; b: number; s: 0 | 1 | 2 | 3 | 4 }[] = [], v = (x: Val) => (x as Flt).f;
      const posts = s.posts.map((p: Host) => at(v(p.at.x), v(p.at.y), 0, p.at.name as string)), job = r.L.find(l => l.state === 'hand');
      for (const o of s.oil) at(o[0], o[1], 1); let last = -1; for (const q of s.path) { const k = at(q[0], q[1], 1); if (last >= 0) edges.push({ a: last, b: k, s: 1 }); last = k } last = -1; for (const q of s.path) { const k = at(q[2], q[3], 4); if (last >= 0) edges.push({ a: last, b: k, s: 4 }); last = k }
      const me = at(s.x, s.y, 2, 'cart'), nose = at(s.x + X * .07 * Math.cos(s.a), s.y + X * .07 * Math.sin(s.a), 2), you = at(s.px, s.py, 4, 'you think'), eye = at(s.px + X * .07 * Math.cos(s.pa), s.py + X * .07 * Math.sin(s.pa), 4); edges.push({ a: me, b: nose, s: 2 }, { a: you, b: eye, s: 4 }); for (const p of s.seen) edges.push({ a: me, b: posts[s.posts.indexOf(p)], s: 1 });
      if (job) at(v(job.h.at.x), v(job.h.at.y), 3, 'mark');
      return [
        { kind: 'graph', label: 'Yellow: cart. Blue: where you think it is. Red: mark. Dark: posts. Grey: its way, and oil', nodes, edges },
        { kind: 'line', label: 'Metres between the cart and your belief. A parcel may be 1 metre off', v: s.off.slice(), limit: CLOSE },
        { kind: 'line', label: 'Degrees between where the cart points and where you think it points', v: s.turned.slice() },
      ];
    },
    hints: ['Watch the yellow cart and the blue one. They start together. First they point in slightly different directions, and only later are they in different places. Compare the two lines on the board. Which of the two errors comes first, and which one makes the other grow?',
      'If you are wrong by 3 degrees, how far beside the mark are you after 20 metres? Now suppose that you correct only x and y whenever you see a post, and leave facing as it is. What happens on the next 20 metres?',
      'For each post there are two directions: the one in which it should be, seen from where you think you are, and the one in which you see it. The difference is mostly the error of your facing. Turn your belief by a part of it. Then work out where the post would be if your belief were right, and move x and y by a part of that miss. Take only a part, a fifth for example, because the eye is wrong too. And how much does the direction of a post tell you when it stands one metre away?',
      'def correct():\n    global x, y, facing\n    for sight in look():\n        post = sight.post\n        if hypot(post.x - x, post.y - y) > 3:\n            should = atan2(post.y - y, post.x - x)\n            seen = facing + atan2(sight.left, sight.ahead)\n            facing = wrap(facing + ...)\n        # where the post would be, if the belief were right:\n        px = x + sight.ahead * cos(facing) - sight.left * sin(facing)\n        py = y + sight.ahead * sin(facing) + sight.left * cos(facing)\n        x += ...\n        y += ...\n    pin(x, y, facing)\n# When should the cart call this? After every step?'],
    card: { name: 'Dead reckoning, and fusing it with landmarks', plain: 'Adding up small steps drifts without end, and an error in direction hurts most, because every further metre makes it bigger. Something with a known place pulls the belief back, a part of the way each time.', work: 'Robot vacuum cleaners, warehouse robots that read marks on the ground, ships and Mars rovers all do this. Adding up the wheels is called odometry. The usual tool is the extended Kalman filter: it also keeps a table of how unsure x, y and facing are, and works out the size of the part from it, where you used a fixed one. It does better after a long blind stretch, when a sighting deserves more trust. Tonight you always know which post you see. In a real yard, taking one post for another is the usual way to get lost.', practise: 'In plain Python, let 200 carts drive the same 50 metres straight on, each with a little random turning at every metre. Print or plot where they end. The cloud is bent like a banana, and much wider sideways than along the way.', say: 'A robot corrects its position at every landmark and still misses its goals by a metre. What did somebody forget, and how would you see it in a log?', twist: 'Two posts look exactly the same, and the cart sees one of them. What would you compare before you believe it?' },
    found: ['Mabel rolls into her corner and stops with one wheel exactly on the chalk line. Tobias looks at the line, then at you. "She has never done that," he says.',
      'One of the posts has a second coat of paint under the first, and a third one under that. Somebody has always gone out in the evening to keep them bright, even in the years when nothing in the yard moved.'],
  },
  {
    id: 'two-liars', place: 'yard', words: ['Walked home', 'Fell', 'To walk'],
    title: 'Two liars', job: 'Tell each walking machine how far it leans', need: [1, .9, .9], sizes: ['2 machines, 6 walks', '6 machines, 24 walks', '12 machines, 60 walks, and stamping'], par: 50,
    brief: ['Some of the machines walk on two legs. "You were a mistake," Tobias tells them, very kindly, "and I would make you again." They fall over a lot. Nothing is wrong with the legs. They get the wrong number.',
      'Each machine has two instruments for its lean, and both of them lie. The gyroscope measures how fast the lean is changing. It is smooth, but always wrong to the same side, by up to half a degree in every second. The level measures the lean itself, but every step shakes it. machine.shake says how many degrees the level is off just now, usually.',
      '50 times a second, tell every machine how far it leans. If your number is more than 4 degrees wrong for 10 turns in a row, it puts its foot in the wrong place and falls. The first half second of a walk does not count.',
      'After each walk, somebody sets the machine up again at some other lean, and machine.walk goes up by one. In the rush the machines stamp over rubble. For a second or two the level is then 30 to 50 degrees off, and between two such places it is almost right. Even the start of a walk is shaky.'],
    calls: [['is_open()', 'free', 'True while machines have walks left'], ['MACHINES', 'free', 'All machines, in a tuple. Each has a .name'], ['machine.walk', 'part of a machine, free', 'The number of its walk. A new number means a new start'], ['machine.spin', 'part of a machine, free', 'The gyroscope: how fast it leans over, in degrees a second'], ['machine.level, machine.shake', 'part of a machine, free', 'What the level says, in degrees, and how far off it usually is right now'], ['machine.lean_is(angle)', 'part of a machine, 1 tick', 'Tell the machine its lean, in degrees'], ['turn()', 'the rest of the turn', 'Wait for the next turn, 0.02 seconds after the last one']],
    start: `# The level says where we begin.
# From then on, add up every little turn of the gyroscope.
lean = {}
walk = {}

while is_open():
    for m in MACHINES:
        if walk.get(m.name) != m.walk:
            walk[m.name] = m.walk
            lean[m.name] = m.level
        lean[m.name] += m.spin * 0.02
        m.lean_is(lean[m.name])
    turn()
`,
    setup(r, w) {
      const K = [2, 6, 12][w], each = [3, 4, 5][w], names = ['Alma', 'Bert', 'Cora', 'Dov', 'Edda', 'Finn', 'Greta', 'Hugo', 'Ida', 'Jon', 'Klara', 'Leo'];
      const machines: Walker[] = Array.from({ length: K }, (_, n) => ({ h: new Host('machine', { name: names[n], walk: 0, spin: new Flt(0), level: new Flt(0), shake: new Flt(1) }), n, lean: 0, wave: [], bias: 0, shake: [], t: 0, len: 0, done: 0, said: 0, wrong: 0, down: 0, told: [], real: [], level: [] }));
      r.total = K * each; r.dawn = Math.round(each * [8, 20, 16][w] * 50 * TURN * 1.3 + 10000); r.world = { K, each, machines, turn: 0, focus: 0, err: 0, count: 0 };
    },
    consts: r => ({ MACHINES: new Tuple(r.world.machines.map((m: Walker) => m.h)) }),
    api: r => {
      const w = () => r.world, W = r.wave;
      const lean = (m: Walker) => { const t = m.t * DT, [a, f, p, b, g, q] = m.wave; return a * Math.sin(f * t + p) + b * Math.sin(g * t + q) };
      const sense = (m: Walker, was: number) => { m.lean = lean(m); const s = m.shake.find(x => m.t < x[0])?.[1] ?? 1, at = m.h.at; at.spin = new Flt((m.lean - was) / DT + m.bias + .5 * bell(r)); at.level = new Flt(m.lean + s * bell(r)); at.shake = new Flt(s) };
      const begin = (m: Walker) => {
        m.len = [8, 20, 16][W] * 50; m.t = 0; m.wrong = 0; m.bias = (r.rnd() < .5 ? -1 : 1) * [.2, .4, .42][W] * between(r, .8, 1.2); m.wave = [between(r, 6, 12), between(r, .8, 1.6), between(r, 0, 6.28), between(r, 2, 5), between(r, 2, 3.5), between(r, 0, 6.28)]; m.h.at.walk = (m.h.at.walk as number) + 1; m.shake = [];
        if (W === 0) m.shake.push([m.len, .6]); else if (W === 1) m.shake.push([40, 1], [m.len, 6]); else { let t = 0, wild = false; m.shake.push([t = 100, 5]); while (t < m.len) { t += Math.round((wild ? between(r, 1.5, 2.5) : between(r, 1.5, 3)) * 50); m.shake.push([t, wild ? between(r, 30, 50) : between(r, 1, 2)]); wild = !wild } }
        sense(m, lean(m));
      };
      for (const m of w().machines as Walker[]) if (!m.len) { begin(m); m.h.at.lean_is = method('lean_is(angle)', (_v, [x]) => { m.said = clip(num(x, 'the angle'), -1e6, 1e6); r.spend(1); return null }) }
      const over = (m: Walker) => { m.done++; if (m.done < w().each) begin(m); else m.h.at.level = m.h.at.spin = new Flt(0) };
      return {
        turn: () => {
          const s = w(); r.spend(1); rest(r, Math.floor(r.vm.now / TURN) * TURN + TURN); s.turn++;
          for (const m of s.machines as Walker[]) {
            if (m.down) m.down--; if (m.done >= s.each) continue; const off = Math.abs(m.said - m.lean); if (m.t >= GRACE) { s.err += Math.min(off, 90); s.count++ } m.wrong = m.t >= GRACE && off > WRONG ? m.wrong + 1 : 0;
            if (s.turn % 3 === 0) { keep(m.told, clip(m.said, -40, 40), 75); keep(m.real, m.lean, 75); keep(m.level, clip((m.h.at.level as Flt).f, -60, 60), 75) }
            if (m.wrong >= FALL) { r.lost++; m.down = 60; s.focus = m.n; r.blame(`${m.h.at.name} leaned ${f1(m.lean)} degrees and you said ${f1(m.said)}. It put its foot in the wrong place and fell`); r.emit('crash', { road: m.n }); over(m) }
            else if (m.t >= m.len) { r.good++; r.emit('send', { road: m.n * 3 % 40, late: false }); over(m) } else { const was = m.lean; m.t++; sense(m, was) }
            if (r.left <= 0) break;
          }
          return null;
        },
      };
    },
    score: r => Math.round(100 * r.world.err / Math.max(1, r.world.count)), unit: 'hundredths of a degree off, on average',
    view: r => {
      const s = r.world, K = s.K, nodes: { x: number; y: number; s: 0 | 1 | 2 | 3 | 4; name?: string }[] = [], edges: { a: number; b: number; s: 0 | 1 | 2 | 3 | 4 }[] = [], f: Walker = s.machines[s.focus];
      for (const m of s.machines as Walker[]) { const x = (m.n + .5) / K, tip = (deg: number, k: 0 | 1 | 2 | 3 | 4, long = 1) => { const a = clip(deg * 1.6, -80, 80) * Math.PI / 180; nodes.push({ x: clip(x + .4 * long * Math.sin(a), 0, 1), y: clip(.95 - .85 * long * Math.cos(a), 0, 1), s: k }); edges.push({ a: foot, b: nodes.length - 1, s: k }) }, foot = nodes.length, over = m.done >= s.each; nodes.push({ x, y: .95, s: m === f ? 2 : 0, name: m.h.at.name as string }); if (!over) tip(m.said, 4); tip(m.down ? 50 : over ? 0 : m.lean, m.down ? 3 : over ? 1 : 2, m.down ? .4 : 1) }
      return [
        { kind: 'graph', label: 'The machines. Yellow: how they lean, a bit larger than life. Blue: what you say. Red: fell', nodes, edges },
        { kind: 'line', label: `${f.h.at.name}: the number you give, in degrees. Dashed: how it really leans`, v: f.told.slice(), v2: f.real.slice() },
        { kind: 'line', label: `${f.h.at.name}: what the level says. Dashed: how it really leans`, v: f.level.slice(), v2: f.real.slice() },
      ];
    },
    hints: ['Look at the second panel, your number and the real lean. With the gyroscope alone, the two lines have the same shape, but they slowly slide apart. With the level alone, your line jumps around the real one. One instrument is wrong in the long run, the other one from moment to moment.',
      'The gyroscope is good for a second and bad for a minute. The level is the other way round. How could you follow the gyroscope from turn to turn and still let the level pull you back? Then look at the rush. Should the level pull equally hard when shake is 1 and when shake is 40? And how hard in the very first turn of a walk, when you know nothing at all?',
      'Keep two numbers for each machine: the lean you believe, and how unsure you are of it (a variance, in degrees squared). In each turn the gyroscope moves the lean, and the doubt grows by a little, 0.002 for example. Then the level comes in. The trust it gets is doubt / (doubt + shake * shake), a number between 0 and 1. Move the lean by trust * (level - lean). You have learned something, so what happens to the doubt?',
      '# For each machine, at the start of a walk:\n#     lean = 0\n#     doubt = 1000                      # we know nothing\n# In every turn:\n#     lean += m.spin * 0.02             # the gyroscope\n#     doubt += 0.002                    # it lies a little\n#     noise = m.shake * m.shake\n#     trust = ...                       # 0: keep the belief, 1: take the level\n#     lean += trust * (m.level - lean)\n#     doubt = ...                       # smaller than before. By how much?\n#     m.lean_is(lean)'],
    card: { name: 'Sensor fusion: the complementary filter and the Kalman filter', plain: 'Follow the instrument that is smooth, and let the one that does not drift pull you back. How hard it pulls depends on how unsure you are and how noisy it is.', work: 'A fixed blend, such as 98 parts gyroscope and 2 parts level, is called a complementary filter. Small drones use it, and on an even road it is enough. The Kalman filter works out the blend anew in every step. Phones, cars and aircraft use it, and the Apollo computers used it on the way to the Moon. If the noise never changes, it soon settles on a fixed blend itself. Real sensors do not hand you their noise. For a level (an accelerometer), people check whether the total pull is close to 1 g, and trust it less when it is not. The drift of tonight is the same in every turn. The filter assumes random errors, so its doubt has to grow a little faster than the pure numbers say.', practise: 'In plain Python, make 1,000 readings of a number that slowly changes, with noise, and follow it with a one-dimensional Kalman filter. It takes five lines. Print the trust in every step and watch it settle.', say: 'The level suddenly jumps by 40 degrees. How does your filter decide whether the machine is falling or only the sensor is shaking?', twist: 'The gyroscope is always wrong to the same side. Could the filter learn how much, and take it away? You need a second number to believe in, and its own doubt.' },
    found: ['Twelve machines cross the rubble and stand in a row, straight as candles. Tobias walks along the row and buttons up a cover here and there, like a father before a school concert.',
      'The names on the machines are painted by twelve different hands. "The children of the harbour did that," says Tobias. "They held a vote about the legs as well. I was against legs."'],
  },
  {
    id: 'reach-for-it', place: 'yard', words: ['Done right', 'Missed or late', 'To do'],
    title: 'Reach for it', job: 'Put the hand of the arm where it has to be', need: [.8, .9, .93], sizes: ['8 crates', '80 crates', '240 crates and panes of glass'], par: 93824,
    brief: ['Above the loading bench hangs an arm. It has a shoulder and an elbow, and it answers to the name of Hob. Hob can turn its joints. It has no idea where its hand is. "Nobody asked me either," says Tobias, "when I was young."',
      'The shoulder is at the point (0, 0). The upper part is ARM.upper cm long and the lower part ARM.fore cm. All angles are in radians, and larger means turning left, against the clock. With both at 0 the arm points straight along x. The elbow angle counts from the line of the upper part. Above is a beam and below is the floor, so the shoulder turns only between LOW and HIGH. The elbow turns freely.',
      'For each job, bring the hand to job.x, job.y and grab it. The fingers reach 1 cm. Some jobs cannot be done at all. Then skip(job) is the right answer, and a wrong skip is a mistake.',
      'In the rush, some jobs are panes of glass. Grab the pane at job.x, job.y, carry it along a straight line to job.to_x, job.to_y, and put it down. If the hand leaves this line by more than 2 cm, the pane breaks. In one move both joints turn evenly from the old angles to the new ones, and then the hand hardly ever goes straight.'],
    calls: [['is_open()', 'free', 'True while there are jobs'], ['wait()', '1 tick', 'Sleep until the tray has a job'], ['take()', '2 ticks', 'Pick up the oldest job: .x, .y, .due, and .glass (True or False). Glass also has .to_x and .to_y'], ['ARM', 'free', '.upper and .fore (cm), .shoulder and .elbow (the angles now, the elbow always between -3.14 and 3.14), .x and .y (the hand now)'], ['LOW', 'free', 'The smallest angle of the shoulder'], ['HIGH', 'free', 'The largest angle of the shoulder'], ['move(shoulder, elbow)', '8 ticks, and 100 for each radian', 'Turn both joints to these angles. The joint with the longer way decides the time. From 3 to -3 the elbow turns back by 6 radians, and from 3 to 3.28 it goes on by 0.28'], ['grab(job)', '10 ticks', 'Close the fingers. A crate is then done. Returns True or False'], ['put(job)', '10 ticks', 'Put a pane down at the end of its line, within 2 cm. Returns True or False'], ['skip(job)', '10 ticks', 'Say that this arm cannot do this job']],
    start: `from math import hypot

# Turn a joint a little. If the hand comes closer, keep it.
def away(job):
    return hypot(ARM.x - job.x, ARM.y - job.y)

while is_open():
    wait()
    job = take()
    step = 0.1
    while away(job) > 0.8 and step > 0.002:
        better = False
        for a, b in ((step, 0), (-step, 0), (0, step), (0, -step)):
            before = away(job)
            move(ARM.shoulder + a, ARM.elbow + b)
            if away(job) < before:
                better = True
            else:
                move(ARM.shoulder - a, ARM.elbow - b)
        if not better:
            step = step / 2
    grab(job)
`,
    setup(r, w) {
      const N = [8, 80, 240][w], g = [4000, 420, 760][w]; let t = 0;
      const point = () => [between(r, 5, 112), between(r, -72, 72)], both = (x: number, y: number) => [sure(x, y, 1), sure(x, y, -1)];
      const line = (a: number[], b: number[]) => { let u = 1, d = 1; for (let i = 0; i <= 40; i++) { const x = a[0] + (b[0] - a[0]) * i / 40, y = a[1] + (b[1] - a[1]) * i / 40, [p, q] = both(x, y); u = u < 0 || p < 0 ? -1 : Math.min(u, p); d = d < 0 || q < 0 ? -1 : Math.min(d, q) } return [u, d] };
      // Each kind of job is drawn on purpose, so that every night has all of them. mid and never: one elbow fits at both ends of the line and not between them.
      const crate = (kind: string): number[] => { for (; ;) { const [x, y] = point(), [u, d] = both(x, y); if (!u || !d) continue; if (kind === 'free' ? u > 0 && d > 0 : kind === 'one' ? u * d < 0 : u < 0 && d < 0) return [x, y] } };
      const spare: Record<string, number[][]> = { mid: [], never: [] }, glass = (kind: string): number[] => { for (; ;) { const old = spare[kind]?.pop(); if (old) return old; const a = point(), b = point(), n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 35 || n > 90) continue; const s = both(a[0], a[1]), e = both(b[0], b[1]); if ((kind === 'mid' || kind === 'never') && ![0, 1].some(k => s[k] > 0 && e[k] > 0 && [.2, .35, .5, .65, .8].some(t => sure(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1 - 2 * k) < 0))) continue; const [u, d] = line(a, b); if (!u || !d || s.includes(0) || e.includes(0)) continue; const start = Math.max(...s) > 0 && Math.max(...e) > 0, mid = s[0] > 0 && e[0] > 0 && u < 0 || s[1] > 0 && e[1] > 0 && d < 0; if (!start) continue; if (kind === 'mid' || kind === 'never') { const is = !mid ? '' : u * d < 0 ? 'mid' : u < 0 && d < 0 ? 'never' : ''; if (is) spare[is].push([...a, ...b]); continue } if (kind === 'free' ? u > 0 && d > 0 : kind === 'trap' ? u * d < 0 && s[0] > 0 && s[1] > 0 : u < 0 && d < 0) return [...a, ...b] } };
      const deck = shuffle(Array.from({ length: N }, (_, i) => { const u = i / N; return !w ? 'free' : w === 1 ? u < .4 ? 'free' : u < .77 ? 'one' : u < .8 ? 'edge' : 'none' : u < .12 ? 'free' : u < .36 ? 'one' : u < .39 ? 'edge' : u < .49 ? 'none' : u < .58 ? 'glass free' : u < .75 ? 'glass trap' : u < .87 ? 'glass mid' : u < .94 ? 'glass never' : 'glass none' }), r.rnd);
      r.world = { pose: [.7, -1.2] as Pose, jobs: new Map(), held: null as any, dots: [] as number[][], race: [] as number[], tail: [] as any[], now: null as any, bang: 0 };
      deck.forEach((kind, i) => {
        const q = kind.startsWith('glass') ? glass(kind.slice(6)) : kind === 'edge' ? (a => [105 * Math.cos(a), 105 * Math.sin(a)])(between(r, -.8, .8)) : crate(kind), v = q.map(x => +x.toFixed(2)), can = [1, -1].some(k => v.length > 2 ? line(v, v.slice(2))[k > 0 ? 0 : 1] > 0 : kind === 'edge' || both(v[0], v[1])[k > 0 ? 0 : 1] > 0);
        const l = r.letter(t, t + [30000, 3500, 9000][w], i % 40, { x: new Flt(v[0]), y: new Flt(v[1]), glass: v.length > 2, to_x: v.length > 2 ? new Flt(v[2]) : null, to_y: v.length > 2 ? new Flt(v[3]) : null }, 'job'); r.world.jobs.set(l, { v, can, kind }); t += g * between(r, .5, 1.5) * (v.length > 2 ? 1.5 : 1);
      });
      r.dawn = Math.round(t + 12000);
    },
    consts: r => { const w = r.world; w.arm ??= new Host('arm', { upper: UPPER, fore: FORE }); const [x, y] = hand(w.pose); Object.assign(w.arm.at, { shoulder: new Flt(w.pose[0]), elbow: new Flt(w.pose[1]), x: new Flt(x), y: new Flt(y) }); return { ARM: w.arm, LOW: new Flt(LOW), HIGH: new Flt(HIGH) } },
    api: r => {
      const w = () => r.world, lose = (l: any, why: string) => { l.state = 'gone'; r.lost++; r.blame(why); keep(w().tail, { id: l.h.at.id, ok: false }, 20); r.emit('lost', { road: l.road }) }, win = (l: any) => { const n = r.good; r.deliver(l, l.road); keep(w().tail, { id: l.h.at.id, ok: r.good > n }, 20) };
      return {
        move: (_v, [a, b]) => {
          const s = w(), S = num(a, 'the shoulder angle'), E = num(b, 'the elbow angle'), p: Pose = s.pose; if (!(Math.abs(S) + Math.abs(E) < 40)) raise('ValueError', 'move() takes angles in radians, and these are far too large. Half a turn is 3.14'); const q: Pose = [clip(S, LOW, HIGH), E]; if (S < LOW - 1e-6 || S > HIGH + 1e-6) { s.bang++; r.blame(`the shoulder was told to turn to ${f1(S * 180 / Math.PI)} degrees and hit the ${S > 0 ? 'beam' : 'floor'}. It stops at ${f1(HIGH * 180 / Math.PI)} either way`) }
          const far = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])), l = s.held; r.spend(Math.ceil(8 + 100 * far)); let worst = 0; const from = hand(p);
          if (l) { const [x, y, X, Y] = s.jobs.get(l).v, n = Math.hypot(X - x, Y - y); for (let i = 1; i <= 12; i++) { const h = hand([p[0] + (q[0] - p[0]) * i / 12, p[1] + (q[1] - p[1]) * i / 12]), u = clip(((h[0] - x) * (X - x) + (h[1] - y) * (Y - y)) / n / n, 0, 1); worst = Math.max(worst, Math.hypot(h[0] - x - u * (X - x), h[1] - y - u * (Y - y))) } }
          s.pose = [q[0], wrap(q[1])]; q[1] = s.pose[1]; const h = hand(q), go = Math.hypot(h[0] - from[0], h[1] - from[1]); Object.assign(s.arm.at, { shoulder: new Flt(q[0]), elbow: new Flt(q[1]), x: new Flt(h[0]), y: new Flt(h[1]) }); keep(s.dots, h, 20); if (l && go > .01) keep(s.race, Math.min(40, far * 180 / Math.PI / go), 70);
          if (worst > LINE) { s.held = null; lose(l, `the glass of job ${l.h.at.id} left its line by ${f1(worst)} cm and broke`) } return null;
        },
        grab: (_v, [h]) => {
          const s = w(), l = r.held(h, 'grab'), j = s.jobs.get(l); if (s.held) raise('ValueError', `the hand still holds the glass of job ${s.held.h.at.id}. Put it down first`); r.spend(10); s.now = j; const p = hand(s.pose), d = Math.hypot(p[0] - j.v[0], p[1] - j.v[1]);
          if (d > FINGERS) { lose(l, `the fingers closed ${f1(d)} cm beside job ${l.h.at.id}`); return false } if (j.v.length > 2) s.held = l; else win(l); return true;
        },
        put: (_v, [h]) => { const s = w(), l: any = r.byHost.get(h); if (l?.state === 'gone') { r.spend(1); return false } r.held(h, 'put'); if (s.held !== l) raise('ValueError', `the hand does not hold job ${l.h.at.id}. Grab it first`); r.spend(10); s.held = null; const p = hand(s.pose), j = s.jobs.get(l), d = Math.hypot(p[0] - j.v[2], p[1] - j.v[3]); if (d > LINE) { lose(l, `the glass of job ${l.h.at.id} was put down ${f1(d)} cm from the end of its line`); return false } win(l); return true },
        skip: (_v, [h]) => { const s = w(), l = r.held(h, 'skip'), j = s.jobs.get(l); r.spend(10); s.now = j; if (s.held === l) s.held = null; if (j.can) lose(l, `you skipped job ${l.h.at.id}, but the arm can do it`); else win(l); return null },
      };
    },
    view: r => {
      const s = r.world, X = (x: number) => clip((x + 70) / 250, 0, 1), Y = (y: number) => clip(1 - (y + 78) / 156, 0, 1), nodes: { x: number; y: number; s: 0 | 1 | 2 | 3 | 4; name?: string }[] = [], edges: { a: number; b: number; s: 0 | 1 | 2 | 3 | 4 }[] = [], at = (x: number, y: number, k: 0 | 1 | 2 | 3 | 4, name?: string) => { nodes.push({ x: X(x), y: Y(y), s: k, name }); return nodes.length - 1 }, join = (a: number, b: number, k: 0 | 1 | 2 | 3 | 4) => edges.push({ a, b, s: k });
      for (const [far, n] of [[UPPER + FORE, 9], [UPPER - FORE, 7]]) for (let i = 0; i < n; i++) { const a = -.8 + 1.6 * i / (n - 1), k = at(far * Math.cos(a), far * Math.sin(a), 0); if (i) join(k - 1, k, 0) }
      const base = at(0, 0, 1), e = at(UPPER * Math.cos(s.pose[0]), UPPER * Math.sin(s.pose[0]), 2), [hx, hy] = hand(s.pose), job = r.L.find(l => l.state === 'hand'), j = job && s.jobs.get(job);
      for (const a of [LOW, HIGH]) join(base, at(70 * Math.cos(a), 70 * Math.sin(a), 1), 1);
      if (j) { const v = j.v, k = at(v[0], v[1], 4, 'job'); if (v.length > 2) join(k, at(v[2], v[3], 4), 4); for (const side of [1, -1]) { const p = reach(v[0], v[1], side); if (!p || Math.abs(p[1] - s.pose[1]) < .1) continue; const g = at(UPPER * Math.cos(p[0]), UPPER * Math.sin(p[0]), fits(p) ? 0 : 3); join(base, g, fits(p) ? 0 : 3); join(g, k, fits(p) ? 0 : 3) } }
      for (const d of s.dots) at(d[0], d[1], 1); const h = at(hx, hy, 2, 'hand'); join(base, e, 2); join(e, h, 2);
      const tail: Panel = { kind: 'cells', label: `The last jobs. Red: missed, broken, late or wrongly skipped. Bumps on beam or floor: ${s.bang}`, v: s.tail.map((x: any) => x.id), bad: s.tail.flatMap((x: any, i: number) => x.ok ? [] : [i]) }, arm: Panel = { kind: 'graph', label: 'The arm, and the poses for the next job. Red: the beam or the floor is in the way', nodes, edges };
      return r.wave < 2 ? [arm, tail] : [arm, { kind: 'line', label: 'Degrees that a joint turns for each cm of the hand, carrying glass. Near the edges it races', v: s.race.slice() }, tail];
    },
    hints: ['Look at the arm on the board. It feels its way to every crate with many small turns, and the next jobs wait. And some jobs lie outside the two curves, where the hand can never go. How long does it try there?',
      'Draw the shoulder, the elbow and the job on paper. That is a triangle, and you know all three sides. What does this tell you about the angle at the elbow? Then draw it again with the elbow on the other side of the line. Which of the two may Hob use, when the beam is in the way?',
      'The rule of cosines gives cos(elbow) = (x*x + y*y - upper*upper - fore*fore) / (2 * upper * fore). The elbow is acos of that, or minus acos: two answers. Outside -1 to 1 there is none, but a job exactly at the edge may give 1.0000001. The shoulder is atan2(y, x) - atan2(fore * sin(elbow), upper + fore * cos(elbow)). For glass, cut the line into points one or two cm apart. Can you change from one answer to the other in the middle of a line?',
      'def pose(x, y, side):              # side is 1 or -1\n    c = (x*x + y*y - A*A - B*B) / (2*A*B)\n    if ... :                       # clearly out of reach\n        return None\n    elbow = side * acos(max(-1, min(1, c)))\n    shoulder = atan2(y, x) - atan2(B*sin(elbow), A + B*cos(elbow))\n    if ... :                       # beam or floor\n        return None\n    return shoulder, elbow\n\n# For each job:\n#   points = the crate, or many points along the line\n#   for each side: the poses for ALL points. Is one of them None?\n#   no side works for the whole way: skip(job)\n#   two sides work: which one is the shorter turn from here?'],
    card: { name: 'Inverse kinematics of a two-link arm', plain: 'From angles to the hand is easy and has one answer. From the hand back to angles there are two answers, or none, and you must look at the whole path before you choose.', work: 'Factory arms, 3D characters in games (a leg is also a two-part arm) and surgical robots solve this many times a second. Arms with six joints have up to 16 answers, and many use a numeric method instead: guess, measure the miss, correct. The places where answers meet, such as the stretched arm, are called singular poses. There a small step of the hand needs a huge turn of a joint, so real controllers slow down or keep away. Tonight only the shoulder has limits, joints start and stop at once, and nothing but the glass can break.', practise: 'Write forward and inverse for this arm in Python. Take 1,000 random pairs of angles, go forward and back, and check that one of the two answers is where you started.', say: 'Why do you use atan2(y, x) and not atan(y / x)? And what goes wrong when you call acos with a number you have just computed?', twist: 'The hand must also point straight down when it arrives, so you add a wrist, a third joint. How many answers are there now, and what does the wrist do to the reach?' },
    found: ['Hob sets the last pane down without a sound. Then, for no reason that is in your program, it waves. Tobias waves back.',
      '"There is half a letter on the bench," says Tobias. "Hob was learning to write when the city went quiet. It got as far as Dear." He has never cleaned the bench.'],
  },
];
