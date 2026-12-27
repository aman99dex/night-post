// Act 6, first half: machines run the offices now, and winter is hard on them.
// These nights are small event simulations. `after` books something for a later tick, `catchUp` plays everything that is due by now.
import { List, Host, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { py, int, shuffle } from '../kit.ts';

type Fn = (t: number) => void;
const after = (r: Run, t: number, f: Fn) => { const q: [number, number, Fn][] = r.world.q ??= [], s = r.world.seq = (r.world.seq ?? 0) + 1; t = Math.round(t); let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m][0] > t || (q[m][0] === t && q[m][1] < s)) lo = m + 1; else hi = m } q.splice(lo, 0, [t, s, f]) }; // soonest is last
const catchUp = (r: Run) => { const q = r.world.q; while (q.length && q[q.length - 1][0] <= r.vm.now) { const e = q.pop(); e[2](e[0]) } };
const spend = (r: Run, n: number) => { r.vm.charge(n); catchUp(r) };
const nap = (r: Run, to: number) => { const d = Math.max(0, to - r.vm.now); r.waited += d; r.vm.sleep(d); catchUp(r) };
/** Sleeps until something new has happened. News that came while the program was busy counts, so nothing is slept through. */
const waitNews = (r: Run) => { spend(r, 1); while (!r.world.news && r.left > 0) { const q = r.world.q; nap(r, q.length ? q[q.length - 1][0] : r.dawn + 1) } r.world.news = false; return null };
const open = (r: Run) => () => { catchUp(r); return r.left > 0 };
const lately = (a: (number | string)[], x: number | string, n = 60) => { a.push(x); if (a.length > n) a.shift() };
/** Calls f every `step` ticks until dawn. For histories on the board. */
const everyTick = (r: Run, step: number, f: Fn) => { const go = (t: number) => { f(t); if (t + step < r.dawn) after(r, t + step, go) }; after(r, step, go) };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const whole = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];

/* ---------- hungry-machines ---------- */
type Job = { h: Host; kind: number; road: number; peak: number; dur: number; due: number; state: 'far' | 'waiting' | 'running' | 'done'; limit: number; t0: number; cells: number[] };
const MOST = 100;
const using = (j: Job, now: number) => Math.min(j.limit, Math.max(1, Math.round(j.peak * Math.min(1, (now - j.t0) / (j.dur * .9)))));

/* ---------- packing ---------- */
type Copy = { h: Host; s: Service; m: Mach | null; since: number };
type Service = { name: string; size: number; road: number; copies: Copy[]; up: boolean; over: boolean };
type Mach = { name: string; line: number; free: number; lit: boolean; on: Copy[] };
const ROOM = 16;

/* ---------- is-it-alive ---------- */
type Slip = { due: number; at: number; road: number; settled: boolean };
type Worker = { name: string; door: boolean; up: boolean; born: number; q: Slip[]; cur: Slip | null; done: number; jam: boolean; stuck: boolean; life: number; before: number; rate: number };
const HOLDS = 12;

/* ---------- build-line ---------- */
type Part = { step: number; tool: string; stamps: string[]; kids: Part[]; truth: string };
type Order = { id: number; at: number; due: number; road: number; vers: number[]; tools: number[] };
// name, what it is built from, layer (for the drawing). The list is always in an order that works.
const PLANS: [string, string[], number][][] = [
  [['planks', [], 0], ['nails', [], 0], ['runners', ['planks', 'nails'], 1], ['frame', ['planks', 'nails'], 1], ['sledge', ['runners', 'frame'], 2]],
  [['planks', [], 0], ['nails', [], 0], ['rope', [], 0], ['runners', ['planks', 'nails'], 1], ['frame', ['planks', 'nails'], 1], ['harness', ['rope'], 1], ['steering', ['runners', 'frame'], 2], ['box', ['frame', 'rope'], 2], ['sledge', ['steering', 'box', 'harness'], 3]],
  [['planks', [], 0], ['nails', [], 0], ['rope', [], 0], ['glass', [], 0], ['runners', ['planks', 'nails'], 1], ['frame', ['planks', 'nails'], 1], ['harness', ['rope'], 1], ['lamp', ['glass', 'nails'], 1], ['steering', ['runners', 'frame'], 2], ['box', ['frame', 'rope'], 2], ['seat', ['frame'], 2], ['brake', ['steering', 'rope'], 3], ['cover', ['box', 'lamp'], 3], ['sledge', ['brake', 'cover', 'seat', 'harness'], 4]],
];
const TOOLS = ['saw', 'hammer', 'needle'];
const UNLISTED = ['glue.mix', 'knots.card', 'winter.note', 'paint.card'], UNREAD = ['history'];

export const winterA: Night[] = [
  {
    id: 'hungry-machines', place: 'yard', words: ['Finished on time', 'Late', 'Waiting or running'],
    title: 'Hungry machines', job: 'Give every job enough memory, and no more', need: [.85, .85, .9], sizes: ['30 jobs of 3 kinds', '240 jobs of 6 kinds', '2,000 jobs of 12 kinds'], par: 144932,
    brief: ['There is too much post for hands now. In the long hall one big machine runs the jobs: sorting, stamping, folding. A job starts small and holds more and more memory while it works. Before you start it you must reserve blocks for it. That number is its limit.', 'If a job needs more than its limit, the machine kills it. Its work is gone, and it waits outside again. If the limit is too high, the extra blocks stand empty and no other job may use them.', 'Start every job in time to finish by job.due. The deadlines leave room to wait a little. They do not leave room to do the work twice.'],
    calls: [['is_open()', 'free', 'True while jobs are still coming, waiting or running'], ['wait()', '1 tick', 'Sleep until a job arrives, finishes or is killed'], ['waiting_jobs()', '1 tick', 'A list of jobs that are not running: .kind, .due, .kills (times it was killed), .limit (the last limit it had)'], ['MEMORY', 'free', 'Blocks of memory in the machine'], ['free()', '1 tick', 'Blocks nobody has reserved'], ['start(job, limit)', '5 ticks', `Reserve blocks for a job and start it. No job ever needs more than ${MOST}`], ['reports()', '1 tick', 'Jobs that ended since you last asked: .kind, .peak (the most blocks it held), .killed']],
    start: `# 100 is always enough, so nothing is ever killed.\nwhile is_open():\n    for job in waiting_jobs():\n        if free() >= 100:\n            start(job, 100)\n    wait()\n`,
    setup(r, w) {
      const n = [30, 240, 2000][w], kinds = [3, 6, 12][w], mem = [400, 400, 400][w], gap = [1400, 370, 315][w];
      const names = shuffle('sort,stamp,weigh,copy,seal,count,press,route,bind,proof,fold,index'.split(','), r.rnd).slice(0, kinds);
      const base = shuffle(range(kinds).map(i => (w < 2 ? 5 : 3) * Math.pow(w < 2 ? 8 : 18, (i + .5) / kinds)), r.rnd), dur = range(kinds).map(() => 2000 + r.rnd() * 1000);
      Object.assign(r.world, { mem, names, jobs: [] as Job[], live: [] as Job[], reports: [], reserved: 0, kills: 0, killsBy: names.map(() => 0), owner: new Array(mem).fill(null), ash: [], news: false, held: 0, at: 0, hist: [], hist2: [] });
      const W = r.world, end = n * gap; r.tray = W.live;
      // Halfway through, new versions arrive: some kinds grow, some shrink.
      const turn = range(kinds).map(k => w && k % 2 ? { at: end * (.25 + .5 * r.rnd()), by: k % 4 === 1 ? 1.7 : .6 } : { at: Infinity, by: 1 });
      let t = 0;
      for (let i = 0; i < n; i++) {
        const k = Math.floor(r.rnd() * kinds), wild = w > 0 && r.rnd() < .03, peak = Math.max(2, Math.min(MOST, Math.round(base[k] * (t > turn[k].at ? turn[k].by : 1) * (.85 + .3 * r.rnd()) * (wild ? 2 + r.rnd() * .5 : 1))));
        const d = Math.round(dur[k] * (.9 + .2 * r.rnd())), due = Math.round(t + d * 1.5 + 600);
        const j: Job = { h: new Host('job', { id: i + 1, kind: names[k], due, kills: 0, limit: 0 }), kind: k, road: k * 3 % 40, peak, dur: d, due, state: 'far', limit: 0, t0: 0, cells: [] };
        W.jobs.push(j); after(r, t, () => { j.state = 'waiting'; W.live.push(j); W.news = true; r.emit('arrive', { id: i + 1 }) }); t += Math.round(1 + r.rnd() * gap * (i < n * .12 ? 4 : 2));
      }
      W.byHost = new Map(W.jobs.map((j: Job) => [j.h, j])); r.total = n; r.dawn = t + 12000;
      everyTick(r, Math.ceil(t / 240), now => { const run = W.live.filter((j: Job) => j.state === 'running'), u = run.reduce((a: number, j: Job) => a + using(j, now), 0); lately(W.hist, Math.round(100 * W.reserved / mem)); lately(W.hist2, Math.round(100 * u / mem)); r.emit('heat', { n: u / mem }) });
    },
    consts: r => ({ MEMORY: r.world.mem }),
    api: r => {
      const W = r.world, bill = () => { W.held += W.reserved * (r.vm.now - W.at); W.at = r.vm.now };
      const end = (j: Job, killed: boolean, t: number) => {
        bill(); W.reserved -= j.limit; for (const c of j.cells) W.owner[c] = null;
        W.reports.push(new Host('report', { kind: W.names[j.kind], peak: killed ? j.limit : j.peak, killed })); W.news = true;
        if (killed) { W.kills++; W.killsBy[j.kind]++; W.ash = [j.cells, t + 600]; j.h.at.kills++; j.state = 'waiting'; r.emit('lost', { road: j.road }); r.blame(`a "${W.names[j.kind]}" job was killed: it needed more than its limit of ${j.limit}`) }
        else { j.state = 'done'; W.live.splice(W.live.indexOf(j), 1); const late = t > j.due; if (late) { r.late++; r.blame(`a "${W.names[j.kind]}" job finished ${t - j.due} ticks late`) } else r.good++; r.emit('send', { road: j.road, late }) }
        j.cells = [];
      };
      return {
        is_open: open(r), wait: () => waitNews(r),
        waiting_jobs: () => { spend(r, 1); return new List(W.live.filter((j: Job) => j.state === 'waiting').map((j: Job) => j.h)) },
        free: () => { spend(r, 1); return W.mem - W.reserved },
        reports: () => { spend(r, 1); const a = W.reports; W.reports = []; return new List(a) },
        start: (_v, [h, x]) => {
          const j: Job = W.byHost.get(h); if (!j) raise('TypeError', `start() needs a job from waiting_jobs(), not ${typeName(h)}`);
          const lim = int(x ?? null, 'the limit', 1, MOST); spend(r, 5); if (j.state !== 'waiting') raise('ValueError', j.state === 'running' ? 'that job is already running' : 'that job is already finished');
          if (lim > W.mem - W.reserved) raise('RuntimeError', `only ${W.mem - W.reserved} blocks are free, and you asked for ${lim}. Check free() first`);
          bill(); W.reserved += lim; j.state = 'running'; j.limit = lim; j.h.at.limit = lim; j.t0 = r.vm.now; for (let c = 0; j.cells.length < lim; c++) if (!W.owner[c]) { W.owner[c] = j; j.cells.push(c) }
          const dies = j.peak > lim; after(r, j.t0 + (dies ? j.dur * .9 * lim / j.peak : j.dur), t => end(j, dies, t)); return null;
        },
      };
    },
    unit: 'thousand blocks reserved, times ticks', score: r => Math.round(r.world.held / 1000),
    view: r => {
      const W = r.world, now = r.vm.now, v: number[] = new Array(W.mem).fill(0);
      for (const j of W.live as Job[]) if (j.state === 'running') { const u = using(j, now); j.cells.forEach((c, i) => v[c] = i < u ? 1 : 5) }
      if (W.ash.length && W.ash[1] > now) for (const c of W.ash[0]) v[c] = 3;
      return [{ kind: 'grid', label: 'Memory. Full: in use. Hatched: reserved but empty. Crossed: a job was killed', w: 40, v }, { kind: 'line', label: `Jobs waiting outside: ${W.live.filter((j: Job) => j.state === 'waiting').length}. Memory in %: reserved, and really used`, v: W.hist, v2: W.hist2, max: 100 }, { kind: 'bars', label: 'Kills by kind of job', v: W.killsBy, names: W.names, bad: range(W.names.length).filter(i => W.killsBy[i] > 0) }] as Panel[];
    },
    hints: ['Look at the memory. Some blocks are reserved and nobody uses them. How many jobs stand outside while those blocks stay empty?', 'Jobs of the same kind need about the same memory. When one has finished, where can you read how much it really held?', 'Remember the last ten or so peaks of each kind, and reserve a little more than a high one. The average is too low, because about half of the jobs need more than the average. The highest of the whole night is too high, because one strange job then decides for all the others. And some kinds change during the night.', 'seen = {}   # kind -> the last peaks\nwhile is_open():\n    for report in reports():\n        if not report.killed:\n            ...   # keep only the last ten or so\n    for job in waiting_jobs():\n        if job.kills:\n            limit = min(100, job.limit * 2)\n        elif job.kind in seen:\n            limit = ...   # a high peak, plus some room\n        else:\n            limit = 100\n        if limit <= free():\n            start(job, limit)\n    wait()'],
    card: { name: 'Memory limits and right-sizing', plain: 'Measure what each kind of job really uses. Reserve a high but normal value plus a little room, and keep measuring, because jobs change.', work: 'Kubernetes has two numbers. The request is what the scheduler reserves. The limit is where the kernel kills the container, shown as OOMKilled with exit code 137. This night uses one number for both. The Vertical Pod Autoscaler does what you did: a high percentile of recent use, plus a margin.', practise: 'Run docker run -m 64m with a small script that keeps growing a list. Then find OOMKilled in docker inspect', say: 'A service keeps restarting with OOMKilled. You could double its limit. What do you look at first?', twist: 'Reserve less than the limit, and the machine can promise more memory than it has. Who is killed when all jobs grow at the same moment?' },
    found: ['In the morning every job is done. Each one had the room it needed, and not much more.', 'At 3:12 in the night somebody changed the limit of one job by hand. It was not you. The new number was too low and the job died. At 3:40 the same hand changed another one. That number was perfect.'],
  },
  {
    id: 'packing', place: 'yard', storm: .3, words: ['Kept running', 'Went down or gave up', 'Copies waiting'],
    title: 'Small gaps', job: 'Choose a machine for every copy', need: [.7, .84, .93], sizes: ['10 jobs, 6 machines', '100 jobs, 15 machines, a line fails', '420 jobs, 30 machines, lines keep failing'], par: 858,
    brief: ['The jobs have moved to three rows of machines. Every machine holds 16. A job has a size and runs as two or three copies. Each copy needs one machine with enough free room, and it cannot move later.', 'Row A hangs on power line A, row B on line B, row C on line C. Ice is growing on the lines. When a line fails, its copies stop and need a new machine.', 'A job gives up if any copy has no machine by copy.due. After that, the job goes down in the moment when none of its copies is running. A big job serves more villages, so each job counts as much as its size.'],
    calls: [['is_open()', 'free', 'True until every job has ended'], ['wait()', '1 tick', 'Sleep until a copy needs a place, a job ends or a power line changes'], ['waiting_copies()', '1 tick', 'Copies without a machine: .job (a name), .size, .due'], ['machines()', '1 tick', 'Every machine that has power now: .name, .line (A, B or C), .free. A machine holds ' + ROOM], ['lines_of(job)', '1 tick', 'The power lines this job has running copies on, one entry for each copy'], ['place(copy, machine)', '5 ticks', 'Start a copy on a machine. It stays there until the job ends or the power fails. Returns False if the power failed at this moment']],
    start: `# Puts each copy on the first machine with room.\nwhile is_open():\n    for copy in waiting_copies():\n        for machine in machines():\n            if machine.free >= copy.size:\n                place(copy, machine)\n                break\n    wait()\n`,
    setup(r, w) {
      const n = [10, 100, 420][w], per = [2, 5, 10][w], gap = [15000, 3900, 1700][w], life = 42000;
      const ms: Mach[] = []; for (let l = 0; l < 3; l++) for (let i = 0; i < per; i++) ms.push({ name: 'ABC'[l] + (i + 1), line: l, free: ROOM, lit: true, on: [] });
      Object.assign(r.world, { ms, per, services: new Map<string, Service>(), wait: [] as Copy[], copies: new Map<Host, Copy>(), seen: new WeakMap<Host, Mach>(), dark: -1, waited: 0, n: 0, news: false });
      const W = r.world, road = shuffle(range(40), r.rnd); r.tray = W.wait;
      const drop = (c: Copy) => { if (c.m) { c.m.free += c.s.size; c.m.on.splice(c.m.on.indexOf(c), 1); c.m = null } else { const i = W.wait.indexOf(c); if (i >= 0) { W.wait.splice(i, 1); W.waited += r.vm.now - c.since } } };
      const finish = (s: Service) => { s.over = true; s.copies.forEach(drop); W.services.delete(s.name); W.news = true };
      let t = 0;
      for (let i = 0; i < n; i++) {
        const u = r.rnd(), size = u < .68 ? 1 + Math.floor(r.rnd() * 3) : u < .80 ? 4 + Math.floor(r.rnd() * 3) : 13 + Math.floor(r.rnd() * 2), k = w && r.rnd() < .2 ? 3 : 2, at = Math.round(t), due = at + 13500, name = 'job-' + (i + 1);
        const s: Service = { name, size, road: road[i % 40], copies: [], up: false, over: false };
        after(r, at, () => { for (let c = 0; c < k; c++) { const cp: Copy = { h: new Host('copy', { job: name, size, due }), s, m: null, since: at }; s.copies.push(cp); W.copies.set(cp.h, cp); W.wait.push(cp); W.n++ } W.services.set(name, s); W.news = true; r.emit('arrive', { id: i + 1 }) });
        after(r, due, () => { if (s.up || s.over) return; const m = s.copies.filter(c => !c.m).length; finish(s); r.late += size; r.blame(`${name} gave up: ${m} of its ${k} copies (size ${size}) had no machine. ` + (ms.some(x => x.lit && x.free >= size) ? 'There was room, but nobody placed them' : `${ms.reduce((a, x) => a + (x.lit ? x.free : 0), 0)} blocks were free, but never ${size} on one machine`)); r.emit('dark', { road: s.road }) });
        after(r, at + 13500 + life * (.6 + .8 * r.rnd()), () => { if (s.over) return; finish(s); r.good += size; r.emit('send', { road: s.road, late: false }) }); r.total += size; t += 1 + r.rnd() * gap * 2;
      }
      r.dawn = Math.round(t + 78000);
      const cuts = [0, 3, 8][w]; let last = -1;
      for (let i = 0; i < cuts; i++) {
        const line = last < 0 ? Math.floor(r.rnd() * 3) : (last + 1 + Math.floor(r.rnd() * 2)) % 3, at = Math.round(t * (i + .45 + r.rnd() * .3) / cuts); last = line;
        after(r, at, () => {
          W.dark = line; W.news = true; r.emit('strike'); const hit = new Set<Service>();
          for (const m of ms) if (m.line === line) { m.lit = false; for (const c of m.on.slice()) { drop(c); c.since = r.vm.now; W.wait.push(c); hit.add(c.s) } }
          for (const s of hit) if (s.up && !s.copies.some(c => c.m)) { finish(s); r.lost += s.size; r.blame(`${s.name} went down: all ${s.copies.length} of its copies hung on power line ${'ABC'[line]}`); r.emit('dark', { road: s.road }) }
        });
        after(r, at + 10500, () => { W.dark = -1; W.news = true; for (const m of ms) m.lit = true });
      }
    },
    api: r => {
      const W = r.world;
      return {
        is_open: open(r), wait: () => waitNews(r),
        waiting_copies: () => { spend(r, 1); return new List(W.wait.map((c: Copy) => c.h)) },
        machines: () => { spend(r, 1); return new List(W.ms.filter((m: Mach) => m.lit).map((m: Mach) => { const h = new Host('machine', { name: m.name, line: 'ABC'[m.line], free: m.free }); W.seen.set(h, m); return h })) },
        lines_of: (_v, [x]) => { const h = x instanceof Host && Object.hasOwn(x.at, 'job') ? x.at.job : x; if (typeof h !== 'string') raise('TypeError', `lines_of() needs a job name, such as copy.job, not ${typeName(x)}`); spend(r, 1); return new List((W.services.get(h)?.copies ?? []).filter((c: Copy) => c.m).map((c: Copy) => 'ABC'[c.m!.line])) },
        place: (_v, [a, b]) => {
          const c: Copy = W.copies.get(a); if (!c) raise('TypeError', `place() needs a copy from waiting_copies() first, not ${typeName(a)}`); const m: Mach = b instanceof Host ? W.seen.get(b) : undefined; if (!m) raise('TypeError', `place() needs a machine from machines() second, not ${typeName(b)}`);
          spend(r, 5); if (c.s.over) return false; if (c.m) raise('ValueError', `that copy of ${c.s.name} already runs on ${c.m.name}`); if (!m.lit) return false;
          if (m.free < c.s.size) raise('RuntimeError', `${m.name} has only ${m.free} free, and this copy needs ${c.s.size}. Ask machines() again after each place()`);
          m.free -= c.s.size; m.on.push(c); c.m = m; W.wait.splice(W.wait.indexOf(c), 1); W.waited += r.vm.now - c.since; if (!c.s.up && c.s.copies.every(x => x.m)) { c.s.up = true; r.emit('light', { road: c.s.road }) } r.emit('link', { road: c.s.road, n: m.line * 13 }); return true;
        },
      };
    },
    unit: 'ticks each copy waited for a machine', score: r => Math.round(r.world.waited / Math.max(1, r.world.n)),
    view: r => {
      const W = r.world, v: number[] = [];
      for (let i = 0; i < W.per; i++) for (let l = 0; l < 3; l++) { const m: Mach = W.ms[l * W.per + i], row: number[] = []; for (const c of m.on) for (let k = 0; k < c.s.size; k++) row.push(c.s.size > 12 ? 2 : 1); while (row.length < ROOM) row.push(0); v.push(...(m.lit ? row : row.fill(3))); if (l < 2) v.push(5) }
      const only = [0, 0, 0]; for (const s of W.services.values()) if (s.up) { const l = new Set(s.copies.filter((c: Copy) => c.m).map((c: Copy) => c.m!.line)); if (l.size === 1) only[[...l][0] as number]++ }
      const q = W.wait.slice(0, 40).map((c: Copy) => c.s.size);
      return [{ kind: 'grid', label: 'Machines on line A, B and C, 16 blocks in each row. Lit: big jobs', w: 3 * ROOM + 2, v }, { kind: 'cells', label: 'Copies waiting for a machine, by size', v: q, bad: range(q.length).filter(i => q[i] > 12) }, { kind: 'bars', label: 'Jobs that go down if this line fails now', v: only, names: ['A', 'B', 'C'], bad: W.dark < 0 ? [] : [W.dark] }] as Panel[];
    },
    hints: ['Two different things can go wrong here. Big copies wait while there is a lot of free room, or many jobs go down in the same moment. Which one do you see?', 'A copy of size 14 needs one machine with 14 free. Seven machines with 2 free do not help it. Which machine should a small copy take, so that the big gaps stay whole? And why have two copies, if both hang on one line?', 'Two rules, in this order. First: the line that has the fewest copies of this job. Then, on that line: the machine with the least free room that is still enough.', 'for copy in waiting_copies():\n    used = lines_of(copy.job)\n    best = None\n    for machine in machines():\n        if machine.free >= copy.size:\n            score = (used.count(machine.line), ...)\n            if best is None or score < best[0]:\n                best = (score, machine)\n    if best:\n        place(copy, best[1])'],
    card: { name: 'Bin packing, spread over zones', plain: 'Spread the copies first, so that one failure cannot take them all. Then fill the tightest gap, so that the big gaps stay whole.', work: 'The Kubernetes scheduler places a pod by what it requests, not by what it really uses, and one node must have all of it. Its default scoring prefers emptier nodes (LeastAllocated). MostAllocated packs tightly. Topology spread constraints keep the copies in different zones. Here size is one number. Real pods ask for CPU and memory at once, so a machine can be full in one and empty in the other.', practise: 'With kind, make a cluster of three nodes and ask for a pod that is too big for each of them. Read the event in kubectl describe pod and explain it', say: 'The cluster is half empty and your pod is Pending. How can both be true?', twist: 'One of three zones may fail at any time. How full may the machines be, if the other two must then carry everything?' },
    found: ['Three rows of small green lights. At two o\'clock row B went dark, and down in the valley not one lamp moved.', 'When line C failed, one machine in row C stayed warm. You look for its cable. It does not go to the wall. It goes down through the floor.'],
  },
  {
    id: 'is-it-alive', place: 'yard', storm: .4, words: ['Answered on time', 'Late or lost', 'Waiting'],
    title: 'Is it alive', job: 'Look after the workers without hurting them', need: [.95, .92, .925], sizes: ['80 letters, 3 workers', '700 letters, 8 workers', '5,000 letters, 16 workers'], par: 1017,
    brief: ['Behind every window there is now a worker. New letters go to the open doors in turn. A worker holds at most 12 letters, and a letter is late after 6,000 ticks.', 'Sometimes a worker freezes. It keeps its letters and never finishes another one. Only restart() helps, but a restart throws away every letter the worker holds. Then it must warm up, and letters that arrive during that time are lost. The deeper the winter, the longer it takes.', 'You can knock and listen. But not every silent worker is frozen. On the coldest nights the hardest letter keeps a healthy worker busy for 3,300 ticks. Walk your rounds and keep the hall answering.'],
    calls: [['is_open()', 'free', 'True until every letter is settled'], ['workers()', '1 tick', 'Every worker, as it is now: .name, .age (ticks since it was started), .holding (letters it has now), .done (letters finished since it was started), .door_open'], ['knock(worker)', '3 ticks', 'Ask "are you there?". Returns the ticks it took to answer, or None if there was no answer within 200'], ['restart(worker)', '5 ticks', 'Start it again from nothing. Every letter it holds is lost, and it must warm up'], ['close_door(worker)', '1 tick', 'No new letters for this worker. It keeps the ones it has'], ['open_door(worker)', '1 tick', 'New letters may come again'], ['rest(ticks)', 'free', 'Do nothing for 1 to 5,000 ticks']],
    start: `# Knock on every worker. No answer: start it again.\nwhile is_open():\n    for worker in workers():\n        if knock(worker) is None:\n            restart(worker)\n    rest(200)\n`,
    setup(r, w) {
      const n = [80, 700, 5000][w], k = [3, 8, 16][w], svc = 400, load = [.4, .55, .62][w], gap = svc * 1.16 / k / load, D = 6000;
      const mk = (i: number): Worker => ({ name: 'worker-' + (i + 1), door: true, up: false, born: 0, q: [], cur: null, done: 0, jam: false, stuck: false, life: 0, before: 0, rate: 0 });
      Object.assign(r.world, { ws: range(k).map(mk), seen: new WeakMap<Host, Worker>(), turn: 0, slow: 1, svc, restarts: 0, waited: 0, late: 0, hist: [], hist2: [], news: false, cause: { thrown: 0, cold: 0, room: 0, slow: 0 } });
      const W = r.world, tray: any[] = r.tray; r.total = n;
      W.settle = (s: Slip, how: 'good' | 'late' | 'lost', why = '', cause = '') => { if (s.settled) return; s.settled = true; if (cause) W.cause[cause]++; const i = tray.indexOf(s); if (i >= 0) tray.splice(i, 1); r[how]++; if (why) r.blame(why); r.emit(how === 'lost' ? 'lost' : 'send', { road: s.road, late: how === 'late' }) };
      W.begin = (x: Worker, t: number) => {
        if (x.cur || !x.up || !x.q.length) return; const s = x.cur = x.q.shift()!, life = x.life; if (x.jam) { x.stuck = true; r.emit('dark', { road: W.ws.indexOf(x) * 5 % 40 }); return }
        const long = r.rnd() < .08; after(r, t + svc * (.7 + .6 * r.rnd()) * (long ? 3 : 1) * W.slow, now => { if (x.life !== life) return; x.cur = null; x.done++; W.waited += now - s.at; W.settle(s, 'good'); W.begin(x, now) });
      };
      W.warm = (x: Worker, t: number) => { const life = ++x.life; Object.assign(x, { up: false, born: t, q: [], cur: null, done: 0, before: 0, jam: false, stuck: false }); after(r, t + [150, 3000, 5000][w] * (1 + r.rnd() * .8), now => { if (x.life === life) { x.up = true; r.emit('light', { road: W.ws.indexOf(x) * 5 % 40 }); W.begin(x, now) } }) };
      for (const x of W.ws) { x.up = true; x.born = -9000 - Math.floor(r.rnd() * 30000) }
      let t = 500; const start = t, T = n * gap, busy = (x: number) => w > 0 && ((x - start) / T * [0, 2, 5][w]) % 1 > .8;
      for (let i = 0; i < n; i++) {
        const s: Slip = { due: Math.round(t + D), at: Math.round(t), road: Math.floor(r.rnd() * 40), settled: false };
        after(r, s.at, now => {
          let x: Worker | undefined; for (let j = 0; j < k && !x; j++) { const y = W.ws[W.turn++ % k]; if (y.door) x = y } r.emit('arrive', { id: i + 1 });
          if (!x) W.settle(s, 'lost', 'a letter was turned away: every door was closed', 'room'); else if (!x.up) W.settle(s, 'lost', `a letter went to ${x.name}, which was still warming up, and nobody took it`, 'cold'); else if (x.q.length + (x.cur ? 1 : 0) >= HOLDS) W.settle(s, 'lost', `a letter fell on the floor: ${x.name} already held ${HOLDS}`, 'room'); else { x.q.push(s); tray.push(s); W.begin(x, now) }
        });
        after(r, s.due, () => { if (!s.settled) { for (const x of W.ws as Worker[]) { const j = x.q.indexOf(s); if (j >= 0) x.q.splice(j, 1) } W.settle(s, 'late', 'a letter waited too long with one worker', 'slow') } }); t += r.rnd() * 2 * gap / (busy(t) ? 1.5 : .92);
      }
      const jams = [1, 9, 40][w]; for (let i = 0; i < jams; i++) after(r, start + T * (i + .3 + r.rnd() * .6) / jams, () => { const a = W.ws.filter((x: Worker) => x.up && !x.jam); if (a.length) (pick(r, a) as Worker).jam = true });
      const snaps = [0, 2, 6][w]; for (let i = 0; i < snaps; i++) { const at = start + T * (i + .2 + r.rnd() * .4) / snaps; after(r, at, () => { W.slow = 2.1; r.emit('heat', { n: 1 }) }); after(r, at + 5000, () => { W.slow = 1; r.emit('heat', { n: .3 }) }) }
      r.dawn = Math.round(t + 9000);
      everyTick(r, 1000, () => { for (const x of W.ws as Worker[]) { x.rate = x.done - x.before; x.before = x.done } lately(W.hist, W.ws.filter((x: Worker) => x.up && !x.stuck).length); lately(W.hist2, (r.lost + r.late) - W.late); W.late = r.lost + r.late });
    },
    api: r => {
      const W = r.world, who = (x: Val, f: string): Worker => { const y = x instanceof Host ? W.seen.get(x) : typeof x === 'string' ? W.ws.find((q: Worker) => q.name === x) : undefined; return y ?? raise('TypeError', `${f}() needs a worker from workers(), not ${typeName(x)}`) };
      return {
        is_open: open(r),
        workers: () => { spend(r, 1); return new List(W.ws.map((x: Worker) => { const h = new Host('worker', { name: x.name, age: r.vm.now - x.born, holding: x.q.length + (x.cur ? 1 : 0), done: x.done, door_open: x.door }); W.seen.set(h, x); return h })) },
        knock: (_v, [h]) => { const x = who(h, 'knock'); spend(r, 3); if (!x.up || x.stuck) return null; const a = Math.round((8 + 30 * (x.q.length + (x.cur ? 1 : 0))) * W.slow); return a > 200 ? null : a },
        restart: (_v, [h]) => { const x = who(h, 'restart'); spend(r, 5); const held = [...(x.cur ? [x.cur] : []), ...x.q]; W.restarts++; for (const s of held) W.settle(s, 'lost', `restarting ${x.name} threw away the ${held.length === 1 ? 'letter' : `${held.length} letters`} it held`, 'thrown'); r.emit('dark', { road: W.ws.indexOf(x) * 5 % 40 }); W.warm(x, r.vm.now); return null },
        close_door: (_v, [h]) => { const x = who(h, 'close_door'); spend(r, 1); x.door = false; return null },
        open_door: (_v, [h]) => { const x = who(h, 'open_door'); spend(r, 1); x.door = true; return null },
        rest: (_v, [n]) => { nap(r, r.vm.now + int(n ?? null, 'the ticks in rest()', 1, 5000)); return null },
      };
    },
    unit: 'ticks an answered letter waited', score: r => Math.round(r.world.waited / Math.max(1, r.good)),
    view: r => {
      const W = r.world, ws: Worker[] = W.ws, at = (f: (x: Worker) => boolean) => range(ws.length).filter(i => f(ws[i])), names = ws.map(x => x.name.slice(7));
      return [{ kind: 'bars', label: 'Letters each worker holds. Marked: door open. Crossed: warming up', v: ws.map(x => x.q.length + (x.cur ? 1 : 0)), names, max: HOLDS, limit: HOLDS, mark: at(x => x.door), bad: at(x => !x.up) }, { kind: 'bars', label: 'Letters each worker finished lately', v: ws.map(x => x.rate), names, max: 5 }, { kind: 'line', label: `Lost by restarts ${W.cause.thrown}, cold workers ${W.cause.cold}, no room ${W.cause.room}, too slow ${W.cause.slow}. Line: healthy workers`, v: W.hist, v2: W.hist2, max: ws.length }] as Panel[];
    },
    hints: ['A restart is not free. Watch the hall after each one. Who gets the letters that this worker would have taken?', 'No answer can mean three things: frozen, busy, or still warming up. What does each of them need from you? Print a worker and look for a number that tells them apart.', 'A busy worker still finishes letters, so worker.done grows. A frozen one holds letters while worker.done stands still for a long time. A warming one has not answered since its restart. Only the frozen one needs restart(). The others need a closed door and patience.', 'for worker in workers():\n    name = worker.name\n    if name in warming:\n        ...   # answered at last? open the door. If not, leave it alone\n    elif ...:   # holds letters, and done has not changed for many rounds\n        restart(worker)\n        close_door(worker)\n        warming.add(name)\n    elif worker.holding > 5:\n        close_door(worker)\n    else:\n        open_door(worker)'],
    card: { name: 'Health checks: startup, readiness, liveness', plain: 'Three questions with three answers. Has it started? If not, wait. Can it take more now? If not, close the door. Is it stuck for good? Only then restart.', work: 'Kubernetes has exactly these three probes. A failed readiness probe takes a pod out of the load balancer. A failed liveness probe restarts the container. A startup probe holds the other two back until the program is up. A liveness probe that is too strict can turn a busy hour into an outage. Kubernetes only knocks and never sees worker.done. So a program writes down when it last made progress, and its health page checks how old that note is. Here a restart loses the letters. Many real queues hand them out again.', practise: 'In kind, run a web app that sleeps for 60 seconds at the start, with a liveness probe and no startup probe. Watch it restart again and again. Then fix it', say: 'Your liveness check also asks the database. The database is slow for one minute. What happens to your service?', twist: 'Your check can be wrong too. How do you make sure that it never restarts more than two workers at once?' },
    found: ['The hall hums all night. The workers are not faster than before. They are only left in peace when they are busy.', 'In the list of restarts there is one from 3:05, before your first round. That worker was really frozen, and nobody had seen it yet. Somebody had.'],
  },
  {
    id: 'build-line', place: 'floor', words: ['Shipped on time', 'Late or out of date', 'Waiting'],
    title: 'The build line', job: 'Build every order fast, and never ship an old part', need: [1, .95, .93], sizes: ['8 orders, 5 parts each', '50 orders, 9 parts each', '260 orders, 14 parts each'], par: 2303848,
    brief: ['Every village wants a post sledge before the deep snow, and each new order changes a few drawings. Some parts of a sledge are built from other parts. There are BENCHES benches, so several parts can be made at the same time. Ship every order by order.due.', 'A copy of each finished part can go on the shelf, under a key you choose. Taking a part from the shelf is much faster than making it. But a village sends the sledge back if any part in it is not the same as the part you would make for this order today.', 'Each step has a list of the drawings it uses. Somebody wrote those lists by hand, many winters ago.'],
    calls: [['is_open()', 'free', 'True while orders are still coming or waiting'], ['wait()', '1 tick', 'Sleep until an order is in the tray'], ['take()', '2 ticks', 'Pick up the oldest order: .id, .due. One at a time'], ['steps()', '5 ticks', 'The steps of this order, in an order that works: .name, .needs (parts it is built from), .reads (drawings it uses, from the old hand-written list), .tool (tool and version)'], ['opened(step)', '1 tick', 'The drawings that were really on the bench when this part was last made tonight. An empty list if nobody has made it yet'], ['stamp(drawing)', '1 tick', 'A short code for what the drawing says in this order. Same content, same code'], ['BENCHES', 'free', 'How many parts can be made at the same time'], ['make(step, key=None)', '5 ticks', 'Start making a part on a free bench, and go on. When it is done, a copy goes on the shelf under your key (any text). Without a key, no copy is kept'], ['next_done()', '1 tick', 'Sleep until a bench finishes. Returns the name of the part'], ['on_shelf(key)', '2 ticks', 'Is there a part under this key?'], ['use(step, key)', '10 ticks', 'Take the part from the shelf instead of making it'], ['ship(order)', '10 ticks', 'Send the finished sledge. It is lost if any part inside is out of date']],
    start: `# Makes every part, one after the other.\nwhile is_open():\n    wait()\n    order = take()\n    for step in steps():\n        make(step)\n        next_done()\n    ship(order)\n`,
    setup(r, w) {
      const plan = PLANS[w], n = [8, 50, 260][w], gap = [16000, 8000, 8600][w], id = (x: string) => plan.findIndex(p => p[0] === x);
      const files: string[] = [], reads: number[][] = plan.map(([name], i) => { const own = [files.push(name + '.plan') - 1]; if (i % 3 === 1) own.push(files.push(name + '.paint') - 1); return own });
      // One drawing is shared by several parts, as real projects always have.
      const shared = files.push('measures') - 1; plan.forEach((_, i) => { if (i % 4 === 2) reads[i].push(shared) });
      const layers = Math.max(...plan.map(p => p[2]));
      // The lists are written by hand, so they are wrong in both directions: some drawings are opened and not listed, some are listed and never opened.
      const known = files.length, listed = reads.map(a => a.slice()), middle = shuffle(range(plan.length - 1).filter(i => plan[i][2] > 0), r.rnd), secret = UNLISTED.slice(0, [0, 2, 4][w]).map((x, i) => { const f = files.push(x) - 1; reads[middle[i]].push(f); return f }), unread = UNREAD.slice(0, w).map(x => { const f = files.push(x) - 1; plan.forEach((p, s) => { if (p[2] === layers - 1) listed[s].unshift(f) }); return f });
      const toolOf = plan.map((_, i) => i % 3), raw = plan.map(() => 1 + r.rnd()), sum = raw.reduce((a, b) => a + b, 0), time = raw.map(x => Math.round(1600 * plan.length * x / sum)), vers = files.map(() => 1), old = files.map(() => 1), next = files.map(() => 2), tools = TOOLS.map(() => 3);
      const owner = range(known).map(f => plan.findIndex((_, i) => reads[i].includes(f))), redraw = (f: number) => { if (r.rnd() < .15 && old[f] !== vers[f]) [old[f], vers[f]] = [vers[f], old[f]]; else { old[f] = vers[f]; vers[f] = next[f]++ } }, orders: Order[] = [], swaps = new Set(range([0, 1, 4][w]).map(i => Math.floor(n * (i + .5) / [1, 1, 4][w])));
      let t = 0; for (let i = 0; i < n; i++) {
        if (i) { for (let k = w < 2 ? (r.rnd() < .3 ? 2 : 1) : whole(r, 2, 4); k > 0; k--) { let f = 0; do f = Math.floor(r.rnd() * known); while (r.rnd() > (1 + 2 * plan[owner[f]][2]) / (1 + 2 * layers)); redraw(f) } if (secret.length && r.rnd() < .3) redraw(pick(r, secret)); for (const f of unread) if (r.rnd() < .5) redraw(f) }
        if (swaps.has(i)) tools[Math.floor(r.rnd() * 3)]++;
        orders.push({ id: i + 1, at: Math.round(t), due: Math.round(t + [24000, 24000, 30000][w]), road: Math.floor(r.rnd() * 40), vers: vers.slice(), tools: tools.slice() }); t += 1 + r.rnd() * gap * 2;
      }
      Object.assign(r.world, { plan, needs: plan.map(p => p[1].map(id)), files, reads, listed, met: plan.map(() => false), toolOf, time, benches: [2, 3, 4][w], tray: [] as Order[], byHost: new Map<Host, Order>(), hand: null, parts: plan.map(() => null), from: plan.map(() => 0), running: [], done: [], shelf: new Map(), seen: new WeakMap<Host, number>(), work: 0, news: false, last: [], cause: '', salt: Math.floor(r.rnd() * 1e6), ghost: null });
      const W = r.world; r.tray = W.tray; for (const o of orders) after(r, o.at, () => { W.tray.push(o); W.news = true; r.emit('arrive', { id: o.id }) });
      r.total = n; r.dawn = Math.round(t + 78000);
    },
    consts: r => ({ BENCHES: r.world.benches }),
    api: r => {
      const W = r.world, code = (f: number, v: number) => { let h = W.salt + f * 7919 + v * 104729; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; return h.toString(16).padStart(8, '0').slice(0, 6) };
      const tool = (i: number, o: Order) => TOOLS[W.toolOf[i]] + ' ' + o.tools[W.toolOf[i]], stamps = (i: number, o: Order): string[] => W.reads[i].map((f: number) => code(f, o.vers[f]));
      const fresh = (p: Part, o: Order): boolean => p.tool === tool(p.step, o) && p.stamps.join() === stamps(p.step, o).join() && p.kids.every(k => fresh(k, o)); W.fresh = fresh;
      const why = (p: Part, o: Order): string => { for (const k of p.kids) { const x = why(k, o); if (x) return x } const nm = W.plan[p.step][0]; if (p.tool !== tool(p.step, o) && (W.cause = `old tool on the ${nm}`)) return `its ${nm} came from ${p.tool}, but this order uses ${tool(p.step, o)}`; const a = stamps(p.step, o), i = p.stamps.findIndex((s, j) => s !== a[j]); if (i < 0) return ''; const f = W.reads[p.step][i], nd = W.files[f]; W.cause = `old ${nd} in the ${nm}`; return `its ${nm} was made from an old ${nd}` + (W.listed[p.step].includes(f) ? '' : `, and the list in .reads does not mention ${nd}`) };
      const hand = (f: string): Order => W.hand ?? raise('RuntimeError', `${f}() needs an order in your hands. Call take() first`);
      const step = (x: Val, f: string): number => { const i = x instanceof Host ? W.seen.get(x) ?? -1 : typeof x === 'string' ? W.plan.findIndex((p: any) => p[0] === x) : -1; if (i < 0) raise(typeof x === 'string' ? 'ValueError' : 'TypeError', typeof x === 'string' ? `there is no step called ${x.slice(0, 40)}` : `${f}() needs a step from steps(), not ${typeName(x)}`); return i };
      const label = (k: Val, f: string) => { if (k === null || k === undefined) raise('TypeError', `${f}() needs a key: the same text you gave to make()`); if (k instanceof List) raise('TypeError', 'a key cannot be a list. Join the pieces into one text first, for example "/".join(pieces)'); return r.vm.key(k, W.shelf) };
      return {
        is_open: open(r), wait: () => { W.news = W.tray.length > 0; return waitNews(r) },
        take: () => { spend(r, 2); if (W.hand) raise('RuntimeError', 'you already hold an order. Ship it first'); const o: Order = W.tray.shift(); if (!o) raise('RuntimeError', 'no order is waiting. Call wait() first'); W.hand = o; W.parts.fill(null); W.from.fill(0); W.done = []; W.ghost = null; const h = new Host('order', { id: o.id, due: o.due }); W.byHost.set(h, o); return h },
        steps: () => { const o = hand('steps'); spend(r, 5); return new List(W.plan.map((p: any, i: number) => { const h = new Host('step', { name: p[0], needs: py(p[1]), reads: py(W.listed[i].map((f: number) => W.files[f])), tool: tool(i, o) }); W.seen.set(h, i); return h })) },
        stamp: (_v, [d]) => { const o = hand('stamp'), f = W.files.indexOf(d); if (f < 0) raise(typeof d === 'string' ? 'ValueError' : 'TypeError', typeof d === 'string' ? `there is no drawing called ${d.slice(0, 40)}` : `stamp() needs the name of one drawing, not ${typeName(d)}`); spend(r, 1); return code(f, o.vers[f]) },
        opened: (_v, [x]) => { const i = step(x, 'opened'); spend(r, 1); return py(W.met[i] ? W.reads[i].map((f: number) => W.files[f]) : []) },
        make: (_v, [x, k]) => {
          const o = hand('make'), i = step(x, 'make'), nm = W.plan[i][0], kk = k === null || k === undefined ? undefined : label(k, 'make'); spend(r, 5); if (W.parts[i]) raise('ValueError', `this order already has its ${nm}`); if (W.running.some((q: any) => q.i === i)) raise('ValueError', `${nm} is already on a bench`);
          if (W.running.length >= W.benches) raise('RuntimeError', `all ${W.benches} benches are busy. Call next_done() first`); const miss = W.needs[i].find((d: number) => !W.parts[d]); if (miss !== undefined) raise('RuntimeError', `${nm} needs ${W.plan[miss][0]} first, and it is not ready`);
          const p: Part = { step: i, tool: tool(i, o), stamps: stamps(i, o), kids: W.needs[i].map((d: number) => W.parts[d]), truth: '' }, job = { i }; W.running.push(job); W.work += W.time[i];
          after(r, r.vm.now + W.time[i], () => { W.running.splice(W.running.indexOf(job), 1); W.met[i] = true; if (kk !== undefined) W.shelf.set(kk, p); if (W.hand === o) { W.parts[i] = p; W.from[i] = 4; W.done.push(nm) } }); return null;
        },
        next_done: () => { spend(r, 1); if (!W.done.length && !W.running.length) raise('RuntimeError', 'nothing is on the benches. Call make() first'); while (!W.done.length && W.running.length) nap(r, W.q[W.q.length - 1][0]); return W.done.shift() ?? null },
        on_shelf: (_v, [k]) => { const kk = label(k, 'on_shelf'); spend(r, 2); return W.shelf.has(kk) },
        use: (_v, [x, k]) => { hand('use'); const i = step(x, 'use'), nm = W.plan[i][0], kk = label(k, 'use'); spend(r, 10); const p: Part = W.shelf.get(kk); if (!p) raise('ValueError', `there is nothing on the shelf under that key. Ask on_shelf(key) first`); if (p.step !== i) raise('ValueError', `that key belongs to a part called ${W.plan[p.step][0]}, not ${nm}. Two different parts got the same key`); if (W.running.some((q: any) => q.i === i)) raise('ValueError', `${nm} is already on a bench`); W.parts[i] = p; W.from[i] = 1; r.emit('fetch', { n: W.shelf.size }); return null },
        ship: (_v, [h]) => {
          const o = hand('ship'); if (W.byHost.get(h) !== o) raise(h instanceof Host ? 'ValueError' : 'TypeError', 'ship() needs the order you hold now'); const p: Part = W.parts[W.plan.length - 1]; if (!p) raise('RuntimeError', `the ${W.plan[W.plan.length - 1][0]} of order ${o.id} is not finished yet`);
          spend(r, 10); W.hand = null; W.byHost.delete(h); W.ghost = o; const bad = why(p, o);
          if (bad) { r.lost++; lately(W.last, 'old', 26); r.blame(`order ${o.id} was sent back: ${bad}`); r.emit('lost', { road: o.road }) } else if (r.vm.now > o.due) { r.late++; lately(W.last, 'late', 26); r.blame(`order ${o.id} left ${r.vm.now - o.due} ticks late`); r.emit('send', { road: o.road, late: true }) } else { r.good++; lately(W.last, 'ok', 26); r.emit('send', { road: o.road, late: false }) } return null;
        },
      };
    },
    unit: 'ticks of bench time', score: r => r.world.work,
    view: r => {
      const W = r.world, o: Order | null = W.hand ?? W.ghost, plan = W.plan as [string, string[], number][], L = Math.max(...plan.map(p => p[2])), at = plan.map(p => { const same = plan.filter(q => q[2] === p[2]); return { x: .08 + .84 * p[2] / L, y: (same.indexOf(p) + 1) / (same.length + 1) } });
      const s = plan.map((_, i) => W.running.some((q: any) => q.i === i) ? 2 : W.parts[i] ? (o && !W.fresh(W.parts[i], o) ? 3 : W.from[i]) : 0) as (0 | 1 | 2 | 3 | 4)[];
      return [{ kind: 'graph', label: `The parts of order ${o?.id ?? '-'}. Crossed: out of date`, nodes: plan.map((p, i) => ({ ...at[i], name: p[0], s: s[i] })), edges: plan.flatMap((_, i) => W.needs[i].map((d: number) => ({ a: d, b: i, s: s[d] === 3 ? 3 : W.parts[d] ? 4 : 0 }))) }, { kind: 'cells', label: 'Benches', v: range(W.benches).map(i => W.running[i] ? plan[W.running[i].i][0] : null), mark: range(W.running.length) }, { kind: 'cells', label: W.cause ? `The last orders. Sent back last: ${W.cause}` : 'The last orders', v: W.last.slice(), bad: range(W.last.length).filter(i => W.last[i] !== 'ok') }] as Panel[];
    },
    hints: ['Look at the benches. How many are empty while you wait for one part? And how many parts of this order are the same as in the last one?', 'You find a part on the shelf under your key. When is it safe to use? Take a sledge that came back, and read which drawing was old. Is that drawing in step.reads? Who saw what was really on the bench?', 'The key must hold everything that can change the part: its name, its tool, the stamp of every drawing that opened() shows, and the keys of the parts it is built from. With less, you ship old parts. With more, such as a drawing that is listed and never opened, you make parts again for nothing.', 'keys = {}\nfor step in steps():\n    key = step.name + "|" + step.tool\n    for drawing in ...:   # what the bench really looked at\n        key += "|" + stamp(drawing)\n    for part in step.needs:\n        key += ...\n    keys[step.name] = key\n\n# Then: use() everything that is on the shelf.\n# While parts are missing: start each step whose needs are ready\n# and a bench is free, then next_done().'],
    card: { name: 'Build graph, content-based cache keys, undeclared inputs', plain: 'Start every step as soon as its inputs are ready. Reuse an old result only if everything that really went into it is the same, not only what somebody listed.', work: 'CI pipelines, Docker layers, Bazel, Nx and Turborepo. A good key is a hash of the source files, the tool versions and the inputs from earlier steps. The classic bug is an input that nobody declared. Bazel can run each step in a sandbox, so that an undeclared file is missing and the build fails at once. gcc -MD writes down every header it opened, and make and ninja read that list. Here a step always opens the same drawings. In real builds this can change, so the list is written again after every build.', practise: 'In GitHub Actions, cache your packages with a key made from the lock file, then break it on purpose. LeetCode 207 and 210 Course Schedule, 2050 Parallel Courses III', say: 'How would you make a 30-minute pipeline take 10 minutes, and how do you know that it still builds the right thing?', twist: 'One step writes the date of today into its part. What does that do to your shelf, and to every step after it?' },
    found: ['Two hundred and sixty sledges stand in the snow. Not one old nail in them.', 'The shelf writes down who opens the drawings. One key was used 311 times this week. It was stolen from its hook in the autumn. It took nothing and changed nothing. It only read.'],
  },
];
