import { List, raise, Tuple, type Val, type VM } from '../../lang/vm.ts';
import { an, type Letter, type Night, type Panel, type Run } from '../run.ts';
import { answer, gap, int, js, num, py, question, shuffle } from '../kit.ts';

const some = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const WAIT: Night['calls'] = [['is_open()', 'free', 'True while more are coming or waiting'], ['wait()', '1 tick', 'Sleep until somebody is there']];

const timed = (r: Run, vm: VM) => { const w = r.world; w.pace.push(vm.now - w.from); if (w.pace.length > 60) w.pace.shift() };
/** take() and answer() for a night that asks questions. They remember how long each one took, for the board. `came` tells the night which one is on the table now. */
const asked = (r: Run, check: (a: Val[]) => Val, came?: (l: Letter) => void) => {
  Object.assign(r.world, { pace: [], from: 0, cur: null, last: null }); const give = answer(r);
  return {
    take: (vm: VM) => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? `nobody is waiting yet. Call wait() first` : `no more ${r.kind}s will come tonight`); l.state = 'hand'; const w = r.world; w.from = vm.now - 2; w.cur = l; came?.(l); return l.h },
    answer: (vm: VM, a: Val[]) => { const l = r.held(a[0] as any, 'answer'), v = check(a), lost = r.lost; give(vm, [a[0], v]); timed(r, vm); r.world.last = { l, v, ok: r.lost === lost }; return null },
  };
};
/** The time each question took, with the time there is before the next one comes. */
const pace = (r: Run): Panel => ({ kind: 'line', label: `Ticks you spent on each ${r.kind}. The mark is the usual time until the next one comes`, v: r.world.pace.map((x: number) => Math.min(x, r.world.gap * 5)), limit: r.world.gap, max: r.world.gap * Math.min(5, Math.max(2, ...r.world.pace.map((x: number) => x / r.world.gap))) });
const WORDS: Night['words'] = ['Answered in time', 'Late or wrong', 'Waiting'];

// ---------- first-letters ----------
type Step = { ch: string; n: number; kids: Map<string, Step> };
const step = (ch: string): Step => ({ ch, n: 0, kids: new Map() });
const carve = (top: Step, name: string) => { let s = top; s.n++; for (const c of name) { let k = s.kids.get(c); if (!k) s.kids.set(c, k = step(c)); k.n++; s = k } };
/** The steps that fit the beginning, level by level. */
const climb = (top: Step, ask: string): Step[][] => { const lv = [[top]]; for (const c of ask) lv.push(lv[lv.length - 1].flatMap(s => c === '?' ? [...s.kids.values()] : s.kids.has(c) ? [s.kids.get(c)!] : [])); return lv };
const CLAN = ['mar', 'mor', 'mal', 'mer', 'bra', 'bre', 'tor', 'tam', 'el', 'os', 'win', 'har', 'ker', 'pel', 'ro', 'san', 'ul', 'iv', 'gar', 'dun'], MID = ['a', 'e', 'i', 'o', 'an', 'en', 'il', 'or', 'ad', 'es', 'un', 'ar'], END = ['wick', 'ley', 'mond', 'ric', 'bert', 'stan', 'gard', 'dale', 'vin', 'lin', 'ness', 'row', 'ton', 'lock', 'far', 'thorn'];
const person = (r: Run) => { const u = r.rnd(); return CLAN[Math.floor(u * u * CLAN.length)] + pick(r, MID) + pick(r, END) };

/** The part of the stair around the beginning on the table: the steps that fit, and a few beside them. */
const stair = (top: Step, ask: string, wrong: boolean): Panel => {
  const lv = climb(top, ask), at = new Map<Step, number>(), nodes: any[] = [], edges: any[] = [], end = lv.length - 1;
  lv.forEach((fit, d) => {
    const row: [Step, Step | null, boolean][] = d ? [] : [[top, null, true]], on = new Set(fit);
    if (d) for (const up of lv[d - 1]) if (at.has(up)) for (const k of up.kids.values()) if (on.has(k) ? row.filter(x => x[2]).length < 9 : row.filter(x => !x[2]).length < 4) row.push([k, up, on.has(k)]);
    row.sort((a, b) => a[0].ch < b[0].ch ? -1 : a[0].ch > b[0].ch ? 1 : 0);
    row.forEach(([k, up, yes], i) => { if (nodes.length >= 60) return; at.set(k, nodes.length); nodes.push({ x: .03 + .94 * d / Math.max(1, end), y: (i + 1) / (row.length + 1), name: d === end && yes ? `${k.ch} ${k.n}` : k.ch, s: yes ? d === end ? wrong ? 3 : 2 : 1 : 0 }); if (up) edges.push({ a: at.get(up)!, b: nodes.length - 1, s: yes ? 1 : 0 }) });
  });
  return { kind: 'graph', label: `The cliff as a stair, one letter for each step. Somebody looks for ${ask}`, nodes, edges };
};

// ---------- middle-one ----------
const place = (row: number[], x: number, after = false) => { let lo = 0, hi = row.length; while (lo < hi) { const m = (lo + hi) >> 1; if (after ? row[m] <= x : row[m] < x) lo = m + 1; else hi = m } return lo };

export const dsaA: Night[] = [
  {
    id: 'first-letters', place: 'ridge', words: WORDS,
    title: 'First letters', job: 'Count the names that begin the same way', need: [1, .97, .97], sizes: ['40 climbers', '400 climbers', '3,000 climbers'], par: 162184,
    brief: ['Behind the last village a stair goes up into the cloud. Nobody lives on it. At the first landing the cliff is smooth, and one line is cut into it: "Add your name. Then find your people."', 'Climbers come up all night. Each one first cuts climber.name into the cliff. Then they ask how many names on the cliff begin with climber.looks_for. Their own name counts too, and a name that is there twice counts twice.', 'People do not remember every letter. A "?" in looks_for stands for exactly one letter, and any letter fits. Answer before climber.due.'],
    calls: [...WAIT, ['take()', '2 ticks', 'Meet the next climber: .name is their own name, .looks_for is a beginning'], ['answer(climber, count)', '10 ticks', 'Tell them how many names on the cliff begin like that. Do it before climber.due']],
    start: `# Reads the whole cliff for every climber.
cliff = []

def fits(name, beginning):
    if len(name) < len(beginning):
        return False
    for i in range(len(beginning)):
        if beginning[i] != "?" and beginning[i] != name[i]:
            return False
    return True

while is_open():
    wait()
    climber = take()
    cliff.append(climber.name)
    count = 0
    for name in cliff:
        if fits(name, climber.looks_for):
            count += 1
    answer(climber, count)
`,
    setup(r, w) {
      const n = [40, 400, 3000][w], g = [200, 200, 160][w], top = step(''), names: string[] = []; let t = 0;
      for (let i = 0; i < n; i++) {
        const name = person(r); names.push(name); carve(top, name); const like = r.rnd() < .85 ? pick(r, names) : person(r), a = like.slice(0, some(r, 3, Math.min(8, like.length))).split(''), worn = r.rnd() < .6 ? r.rnd() < .3 ? 2 : 1 : 0;
        for (let k = 0; k < worn; k++) a[Math.floor(r.rnd() ** 1.5 * a.length)] = '?';
        const ask = a.join(''); question(r, t, t + 4000, i % 40, { name, looks_for: ask }, climb(top, ask).pop()!.reduce((x, s) => x + s.n, 0), 'climber'); t += 1 + gap(r, g);
      }
      r.world.gap = g; r.world.top = step(''); r.world.on = 0; r.dawn = t + 6000;
    },
    api: r => asked(r, ([, x]) => int(x, 'the count', 0), l => { carve(r.world.top, l.h.at.name as string); r.world.on++ }),
    view: r => { const w = r.world, ask = w.cur?.h.at.looks_for; if (!ask) return []; const fit = climb(w.top, ask).pop()!.reduce((x, s) => x + s.n, 0); return [stair(w.top, ask, w.last?.l === w.cur && !w.last.ok), { kind: 'bars', label: 'Names on the cliff, and names that fit', v: [w.on, fit], names: ['all', 'fit'], max: Math.max(20, w.on), mark: [1] }, pace(r)] },
    hints: ['Look at the two bars. You read every name on the cliff, and nearly all of them do not fit. The cliff grows, so each climber waits longer than the one before.', 'Think of marwick, marley and marness. When somebody looks for "marl", how many times do you read m, a, r? How many times would be enough?', 'Do not keep the names as a list. Keep them as a stair: from the foot, one step for each first letter, from there one step for each second letter, and so on. Names that begin the same walk over the same steps. Each step remembers how many names went over it. What does a "?" mean when you stand on a step?', 'class Step:\n    def __init__(self):\n        self.count = 0\n        self.next = {}  # letter -> Step\n\ndef carve(name):\n    step = foot\n    for letter in name:\n        # go to the next step, make it if it is missing, count it\n\ndef count(step, beginning, i):\n    if i == len(beginning):\n        return step.count\n    # a letter: go on from one step\n    # a "?": go on from every step, and add the answers'],
    card: { name: 'Trie (prefix tree)', plain: 'Words that begin the same share one path, and each step knows how many words passed. A question walks along its own letters and never meets the words that do not fit.', work: 'Suggestions while you type, the routers in web frameworks such as Gin and Fastify, and the tables that send internet traffic to the longest matching address. Real ones often press a chain of single steps into one, which is called a radix tree.', practise: 'LeetCode 208 Implement Trie, 211 Design Add and Search Words Data Structure, 648 Replace Words, 212 Word Search II', say: 'The cliff now has a million names. What happens to the cost of one question, and what happens to the memory?', twist: 'A dict with every beginning as a key holds the same counts, and it is shorter to write. What must it do when it meets a "?"' },
    found: ['In the morning the climbers go up in small groups. They have the same first letters, and now they have somebody to talk to.', 'Low on the cliff, under all the names, a small lamp with two flames is cut into the stone. There is no name beside it. The cut is clean, and not eleven years old.'],
  },
  {
    id: 'middle-one', place: 'ridge', words: WORDS,
    title: 'Bread for the camp', job: 'Give the whole camp the shortest walk', need: [1, .97, .97], sizes: ['12 groups of 3 tents', '100 groups of 4 tents', '2,000 groups of 8 tents'], par: 700900,
    brief: ['At the second landing hangs a lift, a basket on a long rope. Tomorrow it will bring up bread and hot water for everybody. It can stop at one height only, and from there people carry their share to their own tents, some up the steep path and some down.', 'Climbers arrive in groups and put up tents along the path. group.tents is a list with the height of each new tent, in centimetres. No tent is taken down tonight. After each group, answer with the height where the basket should stop, so that all the tents that stand by then have the shortest walk together: add up the way from the stop to every tent, up or down. If several heights are equally good, take any of them.', 'The night gets colder, so later groups camp lower down. And a few people always camp right under the summit, to be the first in the morning.'],
    calls: [...WAIT, ['take()', '2 ticks', 'Meet the next group: .tents is a list with the heights of their tents, in centimetres'], ['answer(group, height)', '10 ticks', 'Say where the basket stops now. Do it before group.due']],
    start: `# Tries every tent as the stop, and adds up all the walks.
tents = []

def walk(stop):
    total = 0
    for tent in tents:
        total += abs(tent - stop)
    return total

while is_open():
    wait()
    group = take()
    for tent in group.tents:
        tents.append(tent)
    best = min(tents, key=walk)
    answer(group, best)
`,
    setup(r, w) {
      const n = [12, 100, 2000][w], k = [3, 4, 8][w], g = [900, 1300, 1300][w], row: number[] = [], good = new Map<Letter, [number, number]>(); let t = 0;
      for (let i = 0; i < n; i++) { const tents = Array.from({ length: k }, () => r.rnd() < .06 ? some(r, 380000, 400000) : Math.round(230000 * (1 - .8 * i / n) + 120000 * r.rnd() * r.rnd())); for (const x of tents) row.splice(place(row, x), 0, x); good.set(r.letter(t, t + 12000, i % 40, { tents: py(tents) }, 'group'), [row[(row.length - 1) >> 1], row[row.length >> 1]]); t += 1 + gap(r, g) }
      Object.assign(r.world, { gap: g, row: [], good, best: 0 }); r.dawn = t + 20000;
    },
    api: r => ({
      // The shortest walk grows by the way from each new tent to the best stops so far.
      take: asked(r, () => null, l => { const w = r.world, row: number[] = w.row; for (const x of js(l.h.at.tents)) { if (row.length) w.best += Math.max(0, row[(row.length - 1) >> 1] - x, x - row[row.length >> 1]); row.splice(place(row, x), 0, x) } }).take,
      // Every height between the two tents in the middle is equally good, so all of them are right.
      answer: (vm, [h, x]) => {
        const l = r.held(h, 'answer'), said = num(x, 'the height'), w = r.world, row: number[] = w.row, [lo, hi] = w.good.get(l), ok = said >= lo && said <= hi; let sum = w.best; if (!ok) { sum = 0; for (const y of row) sum += Math.abs(y - said) } r.spend(10);
        w.last = { id: l.h.at.id, said, ok, walk: (sum / 100).toFixed(2), best: (w.best / 100).toFixed(2), n: row.length, below: place(row, said), above: row.length - place(row, said, true) };
        if (ok) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`group ${l.h.at.id}: with the basket at ${said} the camp walks ${w.last.walk} metres, but ${w.last.best} was possible`); r.emit('lost', { road: l.road }) } timed(r, vm); return null;
      },
    }),
    view: r => {
      const w = r.world, row: number[] = w.row, l = w.last; if (!row.length) return []; const v = Array(41).fill(0), band = (h: number) => Math.max(0, Math.min(40, Math.floor(h / 10000))); for (const h of row) v[band(h)]++;
      const p: Panel[] = [{ kind: 'bars', label: `The ${row.length} tents along the path, low on the left, the summit on the right. ${l ? 'Marked: where the basket stopped last' : 'The basket has no stop yet'}`, v, [l && !l.ok ? 'bad' : 'mark']: l ? [band(l.said)] : [] }];
      if (l) p.push({ kind: 'bars', label: `Tents below and above your last stop, ${Math.round(l.said)}. The camp walks ${l.walk} metres. The shortest possible: ${l.best}`, v: [l.below, l.above], names: ['below', 'above'], max: Math.max(12, l.n), bad: l.ok ? [] : [l.below > l.above ? 0 : 1] }); return [...p, pace(r)];
    },
    hints: ['Each group costs you more than the last one. With twice as many tents you try twice as many stops, and each try is twice as long.', 'Forget the total for a moment. Move the basket one centimetre up. Who walks a centimetre more now, and who a centimetre less? When is it worth moving on?', 'The best stop has as many tents above it as below it. How far away they are does not matter. So cut the camp into two halves at the stop. From the lower half you only ever need its highest tent, and from the upper half its lowest. Which tool keeps just one end of a pile ready? When new tents make one half too big, a tent must change sides.', 'from heapq import heappush, heappop\nlower = []  # heapq keeps the smallest on top, so store -tent here\nupper = []\n\n# for each tent:\n#   put it in the right half (which tent do you compare it with?)\n#   if one half is now too big, move its top tent to the other one\n# the tent on top of the bigger half is a good stop'],
    card: { name: 'Running median with two heaps', plain: 'The place with the least walking for all is the median, the tent in the middle of the row. Two piles meet there: the lower half with its highest on top, the upper half with its lowest on top. Keep them equally big, and the middle is always ready.', work: 'The median response time of a service, which one very slow request cannot spoil the way it spoils an average. The average is the answer to another question: it makes the squares of the distances small, so far tents pull it hard. With another cut than the middle, two heaps give the 95th percentile. Very large systems keep a small summary and accept a small error.', practise: 'LeetCode 295 Find Median from Data Stream, 462 Minimum Moves to Equal Array Elements II, 480 Sliding Window Median, 502 IPO', say: 'One sorted list with insort is short to write, and in real Python it stays fast for quite long rows. What makes it slow in the end, and why do the two heaps not have this problem?', twist: 'Now people also take their tents down. How do you take a tent out of the middle of a heap? And if all heights were whole numbers from 0 to 100, would you still want heaps?' },
    found: ['In the morning the basket stops, and half the camp comes down to it while the other half climbs up. They meet in the middle, and somebody has brought jam.', 'The lift has not been used for years, but the rope is new. On the landing stands a stove with a kettle on it. The kettle is full, and still warm.'],
  },
  {
    id: 'crossing-hours', place: 'river', words: ['Days that went well', 'Bad or late', 'Waiting'],
    title: 'Crossing hours', job: 'Hire the boats and find the quiet time', need: [1, .95, .95], sizes: ['8 days, 8 crossings each', '20 days, 60 crossings each', '40 days, 500 crossings each'], par: 500520,
    brief: ['Above the lift lies a lake in an old crater, black and very cold. The ferry people want to start again. For each day they send you a sheet. It lists the crossings in no order, and each one is (leaves, lands), in seconds of the day.', 'Open the day with open_day(sheet, boats, start, end). boats is how many boats you hire. Every crossing needs one, and nobody pays for a boat that never leaves the pier. A boat that lands at second 900 can leave again at second 900. Some barges are slow, and many small boats can come and go while one barge is still out.', 'The pier must be mended too. The workers stand on it from second start to second end, and all that time no boat may be on the water. Give them the longest quiet time between two crossings of that day. There is always one. If two are the same length, take either.'],
    calls: [...WAIT, ['take()', '2 ticks', 'Read the next day sheet: .crossings is a list of (leaves, lands), in seconds of the day'], ['open_day(sheet, boats, start, end)', '10 ticks', 'Hire this many boats, and send the workers to the pier from second start to second end. Do it before sheet.due']],
    start: `# For each boat, looks at every other boat.
while is_open():
    wait()
    sheet = take()
    boats = 0
    start = end = 0
    for leaves, lands in sheet.crossings:
        on_water = 0      # at the moment this boat leaves
        next_boat = None  # the first one that is out after this one lands
        for a, b in sheet.crossings:
            if a <= leaves < b:
                on_water += 1
            if b > lands and (next_boat is None or a < next_boat):
                next_boat = a
        boats = max(boats, on_water)
        if next_boat is not None and next_boat - lands > end - start:
            start, end = lands, next_boat
    open_day(sheet, boats, start, end)
`,
    setup(r, w) {
      const n = [8, 20, 40][w], k = [8, 60, 500][w], g = [900, 3150, 36000][w]; let t = 0; r.world.truth = new Map();
      for (let i = 0; i < n; i++) { const d = day(r, k, w > 0), l = r.letter(t, t + g * 3, i % 40, { crossings: new List(d.a.map(c => new Tuple(c))) }, 'sheet'); r.world.truth.set(l, d); t += 1 + Math.round(g * (.8 + .4 * r.rnd())) }
      r.world.gap = g; r.dawn = t + g * 5;
    },
    api: r => ({
      take: asked(r, () => null).take,
      open_day: (vm, [h, b, x, y]) => {
        const l = r.held(h, 'open_day'), boats = int(b, 'the number of boats', 0), from = int(x, 'the start for the workers', 0), to = int(y, 'the end for the workers', 0), w = r.world, d: Day = w.truth.get(l); r.spend(10);
        const p = played(d, boats, from, to); if (p.why) { l.state = 'gone'; r.lost++; r.blame(`day ${l.h.at.id}: ${p.why}`); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); timed(r, vm); w.last = { id: l.h.at.id, boats, max: d.boats, ...p }; return null;
      },
    }),
    view: r => {
      const w = r.world, p = w.last, d: Day = w.cur && w.truth.get(w.cur); if (!p) return d ? [{ kind: 'line', label: 'Boats on the water through the first day', v: d.water }] : [];
      return [
        { kind: 'grid', label: `Day ${p.id}, morning to evening${p.why ? `: ${p.why}` : ''}. One line for each crossing${p.of > 16 ? `, 16 of ${p.of}` : ''}. The tall block: workers on the pier`, w: 60, v: p.rows },
        { kind: 'line', label: `Boats on the water that day. The mark is the ${p.boats} you hired`, v: p.water, max: Math.min(p.max * 2, Math.max(p.max, p.boats)) + 1, limit: Math.min(p.max * 2, p.boats) },
        pace(r),
      ];
    },
    hints: ['For each boat you look at every other boat. With 8 boats that is 64 looks. How many is it with 500?', 'Look at the line on the board. It goes up and down. At which moments can it change? What do you have to know about the time in between?', 'Only two things ever happen: a boat leaves, or a boat lands. Put all these moments in one list, in order of time, and walk through it once with a counter. Think about what must happen first when both are at the same second. And what does it mean when the counter reaches 0?', 'events = []\nfor leaves, lands in sheet.crossings:\n    events.append((leaves, 1))\n    events.append((lands, -1))\nevents.sort()  # look at two events at the same second: who is first?\n\nout = 0\nfor second, change in events:\n    # was the water empty until now, and since when?\n    out += change\n    # is this the most so far? is the water empty from now on?'],
    card: { name: 'Sweep over intervals', plain: 'Between two events nothing changes, so only look at the events. Sort the starts and the ends together, walk through them once, and keep a count.', work: 'How many meeting rooms, workers or database connections you need at the busiest moment, bills based on the most users at once, joining busy times in a calendar, and finding a quiet hour for maintenance.', practise: 'LeetCode 56 Merge Intervals, 253 Meeting Rooms II, 435 Non-overlapping Intervals, 732 My Calendar III', say: 'At second 900 one boat lands and one leaves. Why does the order of these two events matter, and who decides which order is right?', twist: 'There is no sheet any more. Crossings are added and cancelled all day, and after each change somebody asks for the most boats. What do you keep, so that you do not sort everything again?' },
    found: ['The first boat goes out at dawn with a lamp in front. The people on the other side have waited eleven years, so they do not mind the cold.', 'The pier is old, but one plank is of newer wood. A mark is burned into its end: a lamp with two flames.'],
  },
  {
    id: 'highest-lamp', place: 'ridge', storm: .3, words: WORDS,
    title: 'The highest lamp', job: 'Name the highest lamp that still burns', need: [1, .97, .97], sizes: ['60 lamps, about 12 burning', '600 lamps, about 55 burning', '5,000 lamps, about 1,000 burning'], par: 94179,
    brief: ['Over the lake the cloud never opens. Balloon pilots fly through it, and they steer by one light: the highest lamp on the ridge that still burns.', 'Lamplighters climb to the top and light new lamps on their way down. When one is at the bottom, the next one starts at the top. Each lamp burns for BURN minutes and then goes out: a lamp lit at minute 100 is dark at minute 100 + BURN.', 'You hear of each new lamp as it is lit. Answer with the height of the highest lamp that burns at lamp.minute, the new one included, before lamp.due.'],
    calls: [...WAIT, ['BURN', 'free', 'How many minutes a lamp burns'], ['take()', '2 ticks', 'See the next lamp being lit: .height, and .minute, when it was lit'], ['answer(lamp, height)', '10 ticks', 'Tell the pilots the height of the highest lamp burning at lamp.minute. Do it before lamp.due']],
    start: `# Keeps the lamps that still burn, then looks at all of them.
burning = []
while is_open():
    wait()
    lamp = take()
    burning.append(lamp)
    burning = [x for x in burning if x.minute + BURN > lamp.minute]
    answer(lamp, max(x.height for x in burning))
`,
    setup(r, w) {
      const n = [60, 600, 5000][w], burn = [24, 110, 2000][w], g = [90, 111, 110][w], a: [number, number][] = []; let t = 0, minute = 100, h = 9000, lo = 0;
      for (let i = 0; i < n; i++) {
        if (r.rnd() < 1 / (burn * .8)) h = 7000 + 3000 * r.rnd(); else h = Math.max(1000, h - 7000 / (burn * .75) * r.rnd());
        const height = Math.round(h * (r.rnd() < .3 ? .55 + .4 * r.rnd() : 1)); a.push([minute, height]); while (a[lo][0] + burn <= minute) lo++; let top = 0; for (let j = lo; j <= i; j++) if (a[j][1] > top) top = a[j][1];
        question(r, t, t + [3000, 6000, 20000][w], i % 40, { height, minute }, top, 'lamp'); t += 1 + gap(r, g); minute += some(r, 1, 3);
      }
      Object.assign(r.world, { gap: g, burn, a, at: -1 }); r.dawn = t + 25000;
    },
    consts: r => ({ BURN: r.world.burn }),
    api: r => asked(r, ([, x]) => int(x, 'the height', 0)),
    view: r => {
      const w = r.world; if (!w.cur) return []; const i = (w.cur.h.at.id as number) - 1, a: [number, number][] = w.a; let lo = i; while (lo > 0 && a[lo - 1][0] + w.burn > a[i][0]) lo--;
      const n = i - lo + 1, per = Math.ceil(n / 50), v: number[] = [], mark: number[] = []; for (let j = lo; j <= i; j += per) v.push(Math.max(...a.slice(j, Math.min(i + 1, j + per)).map(x => x[1]))); let top = -1; for (let k = v.length - 1; k >= 0; k--) if (v[k] > top) { top = v[k]; mark.push(k) }
      return [{ kind: 'bars', label: `The ${n} lamps that burn, oldest first${per > 1 ? ` (the highest of each ${per})` : ''}. The marked ones can be seen from the newest lamp when you look back`, v, mark, max: 10000 }, ...(w.last && !w.last.ok ? [{ kind: 'bars', label: 'Your last answer was wrong. What you said, and the highest lamp that burned', v: [Math.min(w.last.v, 10000), js(w.want.get(w.last.l))], names: ['you', 'highest'], max: 10000, bad: [0] } as Panel] : []), pace(r)];
    },
    hints: ['For every new lamp you look at all burning lamps again. With 1,000 of them burning, one answer costs more than the time you have.', 'A new lamp is lit, higher than the one before it. Which of the two goes out first? Can the older one ever be the highest again?', 'A lamp that is older and lower than another can be forgotten at once, forever. Which lamps are left, and in what order do their heights stand? Then look at both ends of that row: which end do you ask, at which end do lamps go out, and at which end does the new lamp push others away?', 'from collections import deque\nrow = deque()  # only lamps that can still become the highest\n\n# for each new lamp:\n#   while the last lamp in the row can never win again: forget it\n#   put the new lamp at the end\n#   while the first lamp has gone out: forget it\n#   the answer is ...'],
    card: { name: 'Monotonic deque (sliding window maximum)', plain: 'A newer and higher lamp makes all older, lower ones useless, so drop them at once. What stays is in order: the highest in front, the newest at the back.', work: 'The worst response time in the last five minutes for an alert, the highest price in the last hour, and other "highest in a recent window" numbers over a stream of events.', practise: 'LeetCode 239 Sliding Window Maximum, 1438 Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit, 862 Shortest Subarray with Sum at Least K', say: 'One new lamp can push a thousand others out of the row. Why is the work for each lamp still small on average?', twist: 'The pilots also want the second highest lamp, in case the highest one fails. Which lamps may you forget now?' },
    found: ['A horn sounds in the cloud, then a second one, higher up. The pilots have found the ridge.', 'The oil for the lamps was already here, twelve full cans in a dry hole. On each lid somebody has scratched a lamp with two flames.'],
  },
];

type Day = { a: [number, number][]; boats: number; quiet: number; water: number[] };
/** One day of crossings: a few busy spells with quiet water between them. Slow barges cover many small boats, and some boats leave at the very second another one lands. */
function day(r: Run, k: number, mixed: boolean): Day {
  for (; ;) {
    const spells = Math.max(2, Math.round(Math.sqrt(k) / 2)), a: [number, number][] = [], span = 80000 / spells;
    for (let i = 0; i < k; i++) { const s = i % spells, from = 2000 + s * span, len = span * (.45 + .35 * ((s * 7) % 5) / 5), slow = r.rnd() < .06, last = a.filter((_, j) => j % spells === s), x = last.length && r.rnd() < .3 ? pick(r, last)[1] : Math.round(from + len * r.rnd() * .85), y = Math.round(x + (slow ? len * (.3 + .4 * r.rnd()) : 60 + r.rnd() * span * 6 / Math.max(10, k / spells))); a.push([x, y]) }
    shuffle(a, r.rnd); const d = sweep(a, 0), near = [...a].sort((x, y) => x[0] - y[0] || x[1] - y[1]), wrong = Math.max(0, ...near.slice(1).map((c, i) => c[0] - near[i][1]));
    if (d.quiet > 0 && (!mixed || wrong !== d.quiet && sweep(a, 1).boats !== d.boats)) return { a, ...d, water: level(a, columns(a)) };
  }
}
/** Follows the day from event to event. touch 1 is the common mistake: a boat that lands still counts at that second. */
function sweep(a: [number, number][], touch: 0 | 1) {
  const e = a.flatMap(([x, y]) => [[x, 1], [y, -1]]).sort((p, q) => p[0] - q[0] || (touch ? q[1] - p[1] : p[1] - q[1])); let on = 0, boats = 0, quiet = 0, from = -1;
  for (const [t, d] of e) { if (d === 1 && !on && from >= 0) quiet = Math.max(quiet, t - from); on += d; boats = Math.max(boats, on); if (!on) from = t } return { boats, quiet };
}
/** Which of 60 columns on the board a second falls in. */
function columns(a: [number, number][]) { const t0 = Math.min(...a.map(c => c[0])), wide = (Math.max(...a.map(c => c[1])) - t0) / 60; return (t: number) => Math.max(0, Math.min(59, Math.floor((t - t0) / wide))) }
/** The most boats on the water in each column. */
function level(a: [number, number][], col: (t: number) => number) { const v = Array(60).fill(0), e = a.flatMap(([x, y]) => [[x, 1], [y, -1]]).sort((p, q) => p[0] - q[0] || p[1] - q[1]); let on = 0, c = 0; for (const [t, d] of e) { while (c < col(t)) v[++c] = on; on += d; v[c] = Math.max(v[c], on) } return v }
/** Runs one day the way the player opened it: what went wrong first, and 16 of its boats for the board, the slow ones first. 1 is a crossing, 3 one that went wrong, 4 the workers. */
function played(d: Day, boats: number, from: number, to: number) {
  const order = [...d.a].sort((x, y) => x[0] - y[0] || x[1] - y[1]), left = new Set<[number, number]>(), busy: number[] = [], first = order[0][0], last = Math.max(...order.map(c => c[1])), hit = order.filter(([x, y]) => x < to && y > from);
  for (const c of order) { let k = busy.findIndex(t => t <= c[0]); if (k < 0 && busy.length < boats) k = busy.length; if (k < 0) left.add(c); else busy[k] = c[1] }
  const miss = order.find(c => left.has(c)), idle = boats - d.boats;
  const why = miss ? `no boat was left for the crossing at second ${miss[0]}. You hired ${boats}` : idle > 0 ? `${idle} of the ${boats} boats you hired never left the pier` : to <= from ? `the workers came at second ${from} and had to go at second ${to}` : hit.length ? `a boat was on the water at second ${Math.max(from, hit[0][0])}, while the workers stood on the pier` : from < first || to > last ? 'the workers must come between two crossings, not before the first or after the last' : to - from < d.quiet ? `the workers had ${to - from} seconds, but there was a quiet time of ${d.quiet}` : '';
  const col = columns(d.a), bad = new Set([...left, ...hit]), long = [...d.a].sort((x, y) => y[1] - y[0] - x[1] + x[0]), rest = long.slice(4), show = [...new Set([...[...bad].slice(0, 3), ...long.slice(0, 4), ...rest.filter((_, i) => i % Math.ceil(rest.length / 12) === 0)])].slice(0, 16).sort((x, y) => x[0] - y[0]);
  return { why, of: d.a.length, water: d.water, rows: show.flatMap(c => Array.from({ length: 60 }, (_, i) => i >= col(c[0]) && i <= col(c[1]) ? bad.has(c) ? 3 : 1 : to > from && i > col(from) && i < col(to) ? 4 : 0)) };
}
