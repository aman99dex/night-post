import { List, Tuple, PyErr, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { VILLAGES, gap, int, num, py, Host } from '../kit.ts';

/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };

// ---- lost-in-fog: one hut with a small tray stands in the middle of the wire ----
const TRIP = 1500;
/** Ticks the hut needs to copy one message at tick t. */
const pace = (w: any, t: number) => { let i = w.sky.length - 1; while (i && w.sky[i][0] > t) i--; return w.sky[i][1] as number };

/** How many messages may fall into the fog, given how many were sent. */
const allowed = (w: any) => 10 + Math.floor(w.sent * .04);

/** The error a stuck drawer raises, ready to throw into the player's function. */
const stuck = (): Val => { try { return raise('OSError', 'a drawer is stuck. This job is over') } catch (e) { return (e as PyErr).v } };

export const wireA: Night[] = [
  {
    id: 'lost-in-fog', title: 'Lost in the fog', job: 'Get every message over the hill before dawn', need: [1, 1, 1], sizes: ['16 messages', '400 messages', '4,000 messages'], par: 384011,
    brief: ['Nell Harrow keeps the wire between two hills. "Good evening," she says. "Now prove who you are." In the valley between the hills stands a hut. The machine in it takes each message from a small tray, copies it, and sends it on.',
      'Get all MESSAGES over the wire. They are numbered from 0 and may arrive in any order. When one arrives, the far hill sends a receipt with its number. On a quiet line the receipt is back about 1,500 ticks after you send. On a busy line it takes longer, but never more than 6,000.',
      'The tray holds 8 messages. When it is full, the next message falls into the fog, and nobody tells you. Fog also slows the machine down, so the wire can carry a lot at one hour and very little at the next. Other people need this line too. Nell allows 10 messages to fall into the fog, and 4 more for every 100 you send. If more are lost, she will not count the night.'],
    calls: [['is_open()', 'free', 'True while messages are still missing on the far hill'], ['MESSAGES', 'free', 'How many messages there are, numbered from 0'], ['clock()', 'free', 'The tick it is now'], ['send(n)', '2 ticks', 'Put message n on the wire'], ['listen(ticks)', '1 tick and the wait', 'Wait for the next receipt, at most this many ticks. Returns the message number, or None']],
    start: `# One message, one receipt, then the next.
n = 0
while is_open():
    send(n)
    if listen(7000) == n:
        n = n + 1
`,
    setup(r, w) {
      const N = [16, 400, 4000][w], tray = 8, sky: number[][] = []; let t = 0, left = N, i = Math.floor(r.rnd() * 2);
      // Clear air and fog take turns. The length of each spell and the pace in it change every night.
      while (left > 0) { const clear = i++ % 2 === 0 || !w, p = clear ? 40 + Math.floor(r.rnd() * 20) : 250 + Math.floor(r.rnd() * 200), len = clear ? [9e9, 22500, 60000][w] * (1 + r.rnd() * .6) : [0, 30000, 65000][w] * (.8 + r.rnd() * .4); sky.push([Math.round(t), p]); left -= len / p; t += left > 0 ? len : len + left * p } if (w) sky.push([Math.round(t), 55]);
      r.total = N; r.dawn = Math.round([75000, t * 1.8 + 15000, t * 1.32 + 25000][w]);
      r.world = { N, tray, sky, free: 0, hut: [] as number[], box: [] as number[][], land: [] as number[][], back: [] as number[][], done: new Set(), sent: 0, drops: 0, twice: 0, tail: [] as any[], hist: [] as number[], can: [] as number[], fly: 0, next: 0 };
    },
    consts: r => ({ MESSAGES: r.world.N }),
    api: r => {
      const w = () => r.world;
      const look = () => {
        const s = w(), now = r.vm.now; while (s.box.length && s.box[0][1] <= now) s.box.shift(); while (s.land.length && s.land[0][0] <= now) { const [, n, x] = s.land.shift(); x.s = 1; if (s.done.has(n)) { s.twice++; r.blame(`message ${n} had already arrived, and it came a second time`) } else { s.done.add(n); r.good++; r.emit('link', { road: 0, n: 1 + n % 39 }) } }
        while (now >= s.next) { keep(s.hist, s.back.length + s.lostFly(now), 70); keep(s.can, Math.round(TRIP / pace(s, now)) + s.tray, 70); s.next += Math.ceil(r.dawn / 160) }
      };
      const gone: number[] = []; w().lostFly = (now: number) => { while (gone.length && gone[0] < now) gone.shift(); return gone.length };
      return {
        clock: () => r.vm.now,
        send: (_v, [x]) => {
          const s = w(), n = int(x, 'the message number', 0, s.N - 1); r.spend(2); look();
          const at = r.vm.now + TRIP / 4, note: any = { n, s: 0 }; s.sent++; keep(s.tail, note, 40); while (s.hut.length && s.hut[0] <= at) s.hut.shift();
          if (s.hut.length >= s.tray) { note.s = 2; s.drops++; gone.push(at + TRIP * .75); r.blame(`message ${n} reached the hut while its tray was full, and it was dropped`); r.emit('dark', { road: n % 40 }); return null }
          const from = Math.max(s.free, at), out = from + pace(s, from); s.free = out; s.hut.push(out); s.box.push([at, out, n]); s.land.push([out + TRIP / 4, n, note]); s.back.push([out + TRIP * .75, n]); return null;
        },
        listen: (_v, [x]) => {
          const s = w(), d = num(x, 'the ticks to listen'); if (d < 0) raise('ValueError', 'listen() cannot wait less than 0 ticks'); r.spend(1); const end = r.vm.now + Math.min(d, 1e7), at = s.back.length ? s.back[0][0] : Infinity;
          while (s.land.length && s.land[0][0] < Math.min(at, end)) { rest(r, s.land[0][0]); look(); if (r.left <= 0) return null }
          rest(r, Math.min(at, end)); look(); return at <= end ? s.back.shift()[1] : null;
        },
      };
    },
    judge: r => { const s = r.world, p = Math.round(100 * s.drops / Math.max(1, s.sent)); return s.drops > allowed(s) ? `the hut dropped ${s.drops} messages, ${p} of every 100 you sent. Nell allows ${allowed(s)}` : '' },
    score: r => r.vm.now, unit: 'ticks until the last message',
    view: r => {
      const s = r.world, now = r.vm.now, box = s.box.filter((b: number[]) => b[0] <= now).slice(0, s.tray).map((b: number[]) => b[2]), full = box.length >= s.tray;
      return [
        { kind: 'cells', label: `The tray in the hut. ${s.drops} messages fell into the fog, and Nell allows ${allowed(s)} so far`, v: Array.from({ length: s.tray }, (_, i) => box[i] ?? null), mark: box.length ? [0] : [], bad: full ? box.map((_: number, i: number) => i) : [] },
        { kind: 'line', label: 'Your messages on the wire, and how many the wire can hold', v: s.hist.slice(), v2: s.can.slice() },
        { kind: 'cells', label: `The last messages you sent. Red fell into the fog, grey is still on its way. ${s.twice} arrived twice`, v: s.tail.map((x: any) => x.n), bad: s.tail.flatMap((x: any, i: number) => x.s === 2 ? [i] : []), dim: s.tail.flatMap((x: any, i: number) => x.s ? [] : [i]) },
      ];
    },
    hints: ['One message at a time spends the whole night waiting for receipts. Everything at once fills the tray in the hut. Look at the two lines on the board: your messages, and what the wire can hold.',
      'The right number of messages on the wire changes when the fog comes, and nobody tells you the number. What do you notice when yours is too high? What do you notice when it is too low?',
      'Keep a limit for how many messages may be on the wire without a receipt. While receipts come back, raise it slowly. When a message is lost, lower it once, by a lot. Receipts come back in the order you sent. So if the receipt for message 7 is here and the one for message 6 is not, what happened to 6?',
      '# flying: message -> the tick it left, oldest first\n# In the loop:\n#   while something is left to send and len(flying) < limit:\n#       send it and write it into flying\n#   got = listen(7000)\n#   nothing came? Then everything in flying is lost\n#   something older than got is still in flying? Lost too\n#   a receipt:  limit += ...    (small)\n#   a loss:     limit = ...     (once for each bad moment,\n#                                not once for each message)'],
    card: { name: 'TCP: sliding window and congestion control', plain: 'Keep several messages on the way at once, and let receipts and losses tell you how many. Grow slowly, shrink fast.', work: 'Most web pages, file copies and database connections run over TCP, which does this for you. In 1986 parts of the internet nearly stopped, because machines kept sending again into lines that were already full. This rule was the answer. Real TCP counts bytes, grows much faster at the start, and usually confirms with one running number. Some newer versions also watch the delay and slow down before anything is lost. Tonight receipts are never lost and never overtake each other. On a real network both happen, so TCP waits for three later receipts before it believes in a loss.', practise: 'On Linux, run "ss -ti" while you upload a big file. Find cwnd in the output: that is your limit, chosen by the system.', say: 'Why must the limit shrink fast and grow slowly? What would happen if a thousand senders did the opposite?', twist: 'On a bad radio link, messages also get lost when the line is empty. What would your limit do then, and would it be right?' },
    found: ['The last receipt comes back at dawn. The far hill has added one word to it: "Finally."',
      'The hut in the valley has no keeper. The machine in it was broken for years, and then one spring it was not. Nell never found out who went down there. On the lid somebody has scratched a small lamp with two flames.'],
  },
  {
    id: 'whose-turn', title: 'Whose turn', job: 'Let nobody wait too long for the one clerk', need: [1, .98, .98], sizes: ['12 jobs', '150 jobs', '1,000 jobs'], par: 677195, words: ['Finished', 'Late or gone', 'Still open'],
    brief: ['Nell has one clerk for both hills, and tonight that is you. People bring jobs. Some need a stamp. Some need half a year of letters copied. "All of them say it is a small thing," says Nell. "I stopped asking."',
      'work(job, ticks) gives a job one turn, at most that long. A job that is not finished can get another turn later. Going from one job to a different one costs 30 ticks. Nobody can tell you how long a job is. And some people put the pen down just before their turn is over. They walk out, turn round, and lay the same job in the tray again, looking like somebody new.',
      'Two promises hang on the wall. A small job, one that needs 200 ticks or less in all, is finished within 16,000 ticks. And anyone who gets no turn for 60,000 ticks feels forgotten and leaves. A few small jobs may be late, 2 of every 100 jobs. Nobody may leave.'],
    calls: [['is_open()', 'free', 'True while jobs are still coming or unfinished'], ['clock()', 'free', 'The tick it is now'], ['waiting()', '1 tick', 'How many jobs lie in the tray'], ['wait()', '1 tick', 'Sleep until the tray has a job. Do not sleep while you hold one'], ['take()', '2 ticks', 'Pick up the oldest job in the tray. job.id is its number'], ['work(job, ticks)', 'the ticks used, and 30 when you change jobs', 'Work on a job, at most this many ticks. Returns \'done\', \'more\' (the turn is over, the job is still in your hands) or \'left\' (the owner walked out early and will bring it to the tray again)']],
    start: `# One job at a time, in the order they came.
while is_open():
    wait()
    job = take()
    while work(job, 5000) == 'more':
        pass
`,
    setup(r, w) {
      const SOON = 16000, HUSH = 60000, J: number[][] = [], small = () => 50 + Math.floor(r.rnd() * 151); let t = 0;
      if (!w) { for (let i = 0; i < 12; i++) { J.push([t, i % 5 === 2 ? 1300 + Math.floor(r.rnd() * 1300) : small(), 0]); t += 1000 + gap(r, 1000) } }
      else {
        // Long jobs come first. Then twice in the rush, small jobs flood in for longer than anyone will sit in silence. Before each flood come a few people who always stop one breath before a short turn ends.
        const long = [0, 10, 10][w], many = [0, 1, 2][w], sly = [0, 1, 10][w], size = () => (w - 1) * 12000 + 5000 + Math.floor(r.rnd() * 5000);
        for (let i = 0; i < long; i++) J.push([Math.floor(r.rnd() * long * 500), size(), 0]); t = long * 500;
        for (let k = 0; k < many; k++) {
          for (let i = 0; i < sly; i++) J.push([Math.round(t - r.rnd() * 3000), [0, 5000, 9000][w] + Math.floor(r.rnd() * 4000), 150 + Math.floor(r.rnd() * 40)]);
          const end = t + [0, 20000, 80000][w]; let u = t; while (u < end) { const s = small(); J.push([Math.round(u), s, 0]); u += (s + 45) / .92 * (.5 + r.rnd()) } t = u + [0, 50000, 100000][w]; let v = u; while (v < t) { J.push([Math.round(v), r.rnd() < .12 ? 700 + Math.floor(r.rnd() * 1300) : small(), 0]); v += gap(r, 1300) } }
      }
      const jobs: any[] = []; for (const [at, need, sly] of J) { const l = r.letter(at, need <= 200 ? at + SOON : 1e9, Math.floor(r.rnd() * 40), {}, 'job'); delete l.h.at.due; jobs.push(Object.assign(l, { need, sly, left: need, heard: l.at })) }
      r.dawn = Math.round(Math.max(t, J.reduce((a, j) => a + j[1], 0)) * [3, 1.4, 1.35][w] + 25000); r.world = { SOON, HUSH, open: [] as any[], on: null, turns: [] as { id: number; out: boolean }[], hist: [] as number[], back: [] as [number, any][], seen: 0, next: 0, quit: 0, doors: 0 };
    },
    api: r => {
      const w = () => r.world;
      const look = () => {
        const s = w(), now = r.vm.now; r.sync(); while (s.seen < r.nextL) s.open.push(r.L[s.seen++]);
        for (let i = 0; i < s.back.length; i++) if (s.back[i][0] <= now) { const l = s.back.splice(i--, 1)[0][1]; if (l.state === 'far') { l.state = 'tray'; r.tray.push(l) } }
        for (let i = 0; i < s.open.length; i++) { const l = s.open[i]; if (l.state === 'gone') s.open.splice(i--, 1); else if (now - l.heard > s.HUSH) { s.open.splice(i--, 1); if (l.state === 'tray') r.tray.splice(r.tray.indexOf(l), 1); l.state = 'gone'; r.lost++; s.quit++; r.blame(`job ${l.h.at.id} got no turn for ${s.HUSH} ticks, and its owner left`); r.emit('lost', { road: l.road }) } }
        while (now >= s.next) { keep(s.hist, s.open.filter((l: any) => l.need <= 200).length, 70); s.next += Math.ceil(r.dawn / 140) }
      };
      return {
        clock: () => r.vm.now,
        waiting: () => { r.spend(1); look(); return r.tray.length },
        take: () => { r.spend(2); look(); const l = r.tray.shift(); if (!l) return raise('RuntimeError', w().open.some((x: any) => x.state === 'hand') ? 'the tray is empty, but you still hold unfinished jobs. Work on one of those' : 'the tray is empty. Call wait() first'); l.state = 'hand'; return l.h },
        wait: () => { r.spend(1); look(); if (!r.tray.length) { const t = Math.min(r.L[r.nextL]?.at ?? Infinity, ...w().back.map((x: any) => x[0])); if (t < Infinity) { rest(r, t); look() } } return null },
        work: (_v, [h, x]) => {
          const l = r.byHost.get(h) as any, n = Math.floor(num(x, 'the ticks')); if (l && l.state === 'gone') { r.spend(1); return 'done' } r.held(h, 'work'); if (n < 1) raise('ValueError', 'work() needs at least 1 tick');
          const s = w(); if (s.on !== l) { r.spend(30); s.on = l } look(); if ((l.state as string) === 'gone') return 'done';
          const d = Math.min(n, l.left, l.sly && n > l.sly ? l.sly : Infinity), out = d < n && d < l.left; r.spend(d); l.left -= d; l.heard = r.vm.now; keep(s.turns, { id: l.h.at.id, out }, 36); if (!l.left) r.deliver(l, l.road); else if (out) { s.doors++; l.state = 'far'; s.back.push([r.vm.now + 1 + Math.floor(r.rnd() * 20), l]) } look(); return !l.left ? 'done' : out ? 'left' : 'more';
        },
      };
    },
    judge: r => r.world.quit ? `${r.world.quit} ${r.world.quit === 1 ? 'person' : 'people'} got no turn and left` : '',
    view: r => {
      const s = r.world, now = r.vm.now, a = s.open.slice().sort((x: any, y: any) => x.heard - y.heard).slice(0, 50).filter((l: any) => l.state !== 'gone');
      return [
        { kind: 'bars', label: `Ticks since the last turn, longest first. At ${s.HUSH} the owner leaves. Marked: small jobs`, v: a.map((l: any) => Math.min(s.HUSH, now - l.heard)), names: a.map((l: any) => String(l.h.at.id)), max: s.HUSH, limit: s.HUSH, mark: a.flatMap((l: any, i: number) => l.need <= 200 ? [i] : []), bad: a.flatMap((l: any, i: number) => now - l.heard > s.HUSH * .85 || l.need <= 200 && now > l.due ? [i] : []) },
        { kind: 'cells', label: `Who had the last turns, newest on the right. Red: walked out early, to come in again. That happened ${s.doors} times`, v: s.turns.map((x: any) => x.id), mark: s.turns.length ? [s.turns.length - 1] : [], bad: s.turns.flatMap((x: any, i: number) => x.out ? [i] : []) },
        { kind: 'line', label: `Small jobs waiting. ${s.quit} people have left`, v: s.hist.slice() },
      ];
    },
    hints: ['One long job sits at the counter, and behind it stand people who only need a stamp. Look at the bars. Who has waited longest since their last turn? Later, look at the red cells: who is it that keeps coming in through the door?',
      'You cannot know how long a job is before you begin. But what do you know about a job that is not finished after its first 200 ticks? And does it matter if it took those 200 ticks in one visit or in four?',
      'Give every new job one short turn first. That finishes all the small ones. The others go into a second row and share the quiet time. Count the ticks a job has had over all its visits, so nobody looks new twice. Then the rush sends small jobs without a break. Who gets no turn at all now, and how could you notice it in time?',
      '# had:   job -> the ticks it has had so far\n# fresh: jobs that had less than 200 ticks\n# long:  (tick of the last turn, job), so the front waited longest\n# In the loop:\n#   move everything from the tray into fresh or long.  Which?\n#   if ... :              the front of long has waited too long\n#       it gets one short turn now\n#   elif fresh:\n#       one short turn, enough for any small job\n#   else:\n#       a longer turn for the front of long\n#   had[job] += the ticks it used\n#   \'more\'? It goes to the back of long'],
    card: { name: 'CPU scheduling: feedback queues, ageing, and people who play the system', plain: 'Give short turns. Treat a job as short until it has used up its share, counted over all its visits, and lift anyone who has waited too long.', work: 'Every operating system shares its processors in turns of a few milliseconds. What you built is in the textbooks as the multi-level feedback queue. Early versions forgave every program that stopped just before its turn ended, and people wrote programs that did exactly that. Counting the whole time was the cure. Linux takes another way: it gives each program a fair share of time and picks the one that is owed the most urgent turn. That is fairer, but it makes no promise like the ones on the wall. Any job queue with priorities needs the ageing rule as well, or its lowest level may never run. Real programs also stop because they wait for a disk or a person. Tonight nobody does.', practise: 'LeetCode 1834 Single-Threaded CPU, 621 Task Scheduler. On Linux, start two endless loops on one processor (taskset -c 0), one of them with "nice -n 19", and watch them in top.', say: 'What goes wrong when a turn is very short? What goes wrong when it is very long?', twist: 'An urgent job needs something that a slow, unimportant job is holding, and the jobs in the middle never let the slow one finish. Whose turn is it now?' },
    found: ['At closing time the bench is empty. It is the first time Nell has seen the wood under it. The people who walked in and out all night have worn a line in the floor.',
      '"Somebody else ran this counter once, for a single winter," says Nell. "A young woman. She put the promises on the wall. I asked for her papers. She said she would bring them tomorrow."'],
  },
  {
    id: 'small-table', title: 'The small table', job: 'Decide what stays on the table, and who sits at it', need: [1, 1, 1], sizes: ['1 clerk, 8 spots', '6 clerks, 36 spots', '30 clerks, 60 spots'], par: 2282488, words: ['Written', 'Lost', 'Still to write'],
    brief: ['The clerks on Nell\'s hill copy the old registers, and all of them share one small table. It holds SPOTS pages. The other pages lie in the attic, and carrying one down takes 1,000 ticks. While you carry, everybody waits.',
      'work(ticks) lets the clerks at the table write, until one of them needs a page that is not there. That page comes back to you. Choose a spot and bring(page, spot). Every use of a page leaves a small mark on its spot, and look(spot).used shows it. You can wipe the mark. Nobody tells you when a page was used, or how often.',
      'A clerk writes a few lines and then waits for an answer over the wire, so one clerk alone would waste the night. You decide who sits at the table, with call_in(n) and send_home(n). Each clerk comes back to the same few pages again and again. For some that is a handful. For others it is almost half a table. They do not know it themselves.'],
    calls: [['is_open()', 'free', 'True while there is something left to write'], ['SPOTS', 'free', 'How many pages fit on the table'], ['CLERKS', 'free', 'How many clerks there are, numbered from 0'], ['clock()', 'free', 'The tick it is now'], ['work(ticks)', 'the ticks used', 'The clerks write. Returns the page that is missing, or None when the time is over or nobody in the room can write'], ['look(spot)', '2 ticks', 'One spot of the table: .page (or None) and .used'], ['wipe(spot)', '1 tick', 'Set .used of this spot back to False'], ['bring(page, spot)', '1,000 ticks', 'Fetch a page from the attic. The old page in this spot goes back'], ['clerk(n)', '1 tick', 'Clerk n: .left lines to write, .here (at the table or not)'], ['call_in(n)', '5 ticks', 'Clerk n sits down at the table'], ['send_home(n)', '5 ticks', 'Clerk n stops writing and goes home until you call again']],
    start: `# Everybody works. A new page takes the next spot in the row.
spot = 0
for n in range(CLERKS):
    call_in(n)
while is_open():
    page = work(5000)
    if page:
        bring(page, spot)
        spot = (spot + 1) % SPOTS
`,
    setup(r, w) {
      const C = [1, 6, 30][w], T = [8, 36, 60][w], each = [60, 500, 900][w], big = r.rnd() < .5;
      // hot: the pages a clerk is using now. In the rush some clerks need a third of the table and some hardly any.
      const clerks = Array.from({ length: C }, (_, n) => { const h = !w ? 6 : w < 2 ? 11 : (big ? n < 6 : n >= 24) ? 26 : 6; return { n, h, left: each, here: false, hot: Array.from({ length: h }, (_, i) => i), nx: h, until: 0, burst: 0, want: -1 } });
      r.total = C * each; r.world = { C, T, clerks, spots: Array.from({ length: T }, () => ({ page: null as any, used: false })), where: new Map<string, number>(), pages: new Map<string, any>(), on: 0, brought: 0, carry: 0, hist: [] as number[], next: 0, c0: 0, last: -1 }; r.dawn = [100000, 575000, 2720000][w];
    },
    consts: r => ({ SPOTS: r.world.T, CLERKS: r.world.C }),
    api: r => {
      const w = () => r.world, REPLY = 3750, BURST = 20;
      const page = (c: any, k: number) => { const id = c.n + '/' + k, m = w().pages; let p = m.get(id); if (!p) m.set(id, p = new Host('page', { clerk: c.n, number: k })); return p };
      const look = () => { const s = w(), now = r.vm.now, step = Math.ceil(r.dawn / 100); while (now >= s.next) { keep(s.hist, Math.min(100, Math.round(100 * (s.carry - s.c0) / step)), 60); s.c0 = s.carry; s.next += step } };
      const spot = (x: Val) => int(x, 'the spot', 0, w().T - 1), who = (x: Val) => w().clerks[int(x, 'the clerk', 0, w().C - 1)];
      const pick = (c: any) => { if (r.rnd() < 1 / 200) c.hot[Math.floor(r.rnd() * c.h)] = c.nx++; return r.rnd() < .014 ? 1000 + Math.floor(r.rnd() * 1000) : c.hot[Math.floor(r.rnd() * c.h)] };
      return {
        clock: () => r.vm.now,
        work: (_v, [x]) => {
          const s = w(), end = r.vm.now + int(x, 'the ticks', 1, 1e7); r.spend(1);
          for (; ;) {
            look(); if (r.left <= 0 || r.vm.now >= end) return null; const now = r.vm.now;
            let c: any = null, soon = Infinity; for (let i = 0; i < s.C; i++) { const q = s.clerks[(s.on + i) % s.C]; if (!q.here || !q.left) continue; if (q.until <= now) { c = q; break } soon = Math.min(soon, q.until) }
            if (!c) { if (soon === Infinity) return null; rest(r, Math.min(soon, end)); continue }
            if (s.on !== c.n) { s.on = c.n; c.burst = BURST } if (!c.burst) c.burst = BURST;
            while (c.burst && c.left) {
              if (c.want < 0) c.want = pick(c); const p = page(c, c.want), at = s.where.get(p.at.clerk + '/' + p.at.number); if (at === undefined) return p;
              s.spots[at].used = true; r.spend(10); c.want = -1; c.left--; c.burst--; r.good++; if (r.vm.now >= end) break;
            }
            if (!c.burst) { c.until = r.vm.now + REPLY; s.on = (c.n + 1) % s.C } if (!c.left) r.emit('send', { road: c.n, late: false });
          }
        },
        look: (_v, [x]) => { const q = w().spots[spot(x)]; r.spend(2); return new Host('spot', { page: q.page, used: q.used }) },
        wipe: (_v, [x]) => { const q = w().spots[spot(x)]; r.spend(1); q.used = false; return null },
        bring: (_v, [h, x]) => {
          const s = w(), i = spot(x), q = s.spots[i]; if (!(h instanceof Host) || h.kind !== 'page') raise('TypeError', 'bring() needs a page, such as the one that work() returned'); const id = h.at.clerk + '/' + h.at.number; if (s.where.has(id)) raise('ValueError', `that page is already on the table, at spot ${s.where.get(id)}`);
          r.spend(1000); s.carry += 1000; s.brought++; if (q.page) s.where.delete(q.page.at.clerk + '/' + q.page.at.number); q.page = h; q.used = false; s.where.set(id, i); s.last = i; r.emit('fetch', { n: i }); look(); return null;
        },
        clerk: (_v, [x]) => { const c = who(x); r.spend(1); return new Host('clerk', { number: c.n, left: c.left, here: c.here }) },
        call_in: (_v, [x]) => { const c = who(x); r.spend(5); c.here = true; r.emit('light', { road: c.n }); return null },
        send_home: (_v, [x]) => { const c = who(x); r.spend(5); c.here = false; r.emit('dark', { road: c.n }); return null },
      };
    },
    score: r => r.vm.now, unit: 'ticks until the last line',
    view: r => {
      const s = r.world, here = s.clerks.filter((c: any) => c.here && c.left).length, p = s.hist[s.hist.length - 1] ?? 0;
      return [
        { kind: 'cells', label: `The table: whose page lies on each spot. Marked: used since you last wiped it. ${here} clerks are writing`, v: s.spots.map((q: any) => q.page ? q.page.at.clerk : null), mark: s.spots.flatMap((q: any, i: number) => q.used ? [i] : []), bad: s.last < 0 || s.spots[s.last].used ? [] : [s.last] },
        { kind: 'line', label: `Time you spend carrying pages: ${p} of every 100 ticks`, v: s.hist.slice(), max: 100 },
        { kind: 'bars', label: 'Lines left for each clerk. Marked: at the table', v: s.clerks.map((c: any) => c.left), names: s.clerks.map((c: any) => String(c.n)), max: r.total / s.C, mark: s.clerks.flatMap((c: any, i: number) => c.here && c.left ? [i] : []) },
      ];
    },
    hints: ['Everybody is at the table, nobody writes, and you run up and down the attic stairs. Look at the line of time you spend carrying. Which pages do you carry again and again?',
      'There are two questions here. Which page can leave the table without being missed? And what if every page on the table is needed, and one more is needed too?',
      'Walk round the table with one finger. If a page is marked, wipe the mark and go on: it gets a second chance. If it has no mark, nobody used it for a whole round, so it can go. That is enough while the pages everyone needs fit on the table. When you do almost nothing but carry, no choice of page will help. Then the table has too many people at it. But a clerk who has just sat down must first get all their pages, so give them time before you judge.',
      '# free_spot(): the finger stays where it stopped last time\n#     marked?     wipe it and go on\n#     not marked? this spot\n#\n# Every 20,000 ticks or so, look back:\n#     carried = 1,000 for every page you brought\n#     nearly all the time was carrying:  ...\n#     half of it or less:                ...\n# Who should go home, the clerk who is nearly finished\n# or the one who came last?'],
    card: { name: 'Paging, the clock algorithm and thrashing', plain: 'Keep the pages that were used lately. If the pages that everyone needs do not fit, run fewer programs, because no clever choice will save you.', work: 'Every operating system moves pages between memory and disk, and this finger is a real method: second chance, or clock. When running programs need more than the memory holds, the machine seems frozen and yet the processor has little to do. Database servers and containers with too little memory show the same picture. A real system cannot note every use of a page either: the processor sets one bit, and the system reads it and clears it. Linux keeps several ages instead of one mark. Sending a whole program home is the old cure. Today people run fewer workers, or the system simply kills one. Here everybody waits while you carry. On a real machine the other programs can go on.', practise: 'On Linux, run "vmstat 1" and find the columns si and so: memory coming in from disk and going out. LeetCode 146 LRU Cache is the exact version of your finger.', say: 'The memory is full and the processor is almost idle. Why can one more program make everything slower?', twist: 'A page with fresh ink must be carried back before its spot is free. A clean page can simply be dropped. How does that change which page you throw out?' },
    found: ['The registers are copied. The attic stairs have a new hollow in every step, and it fits your foot.',
      'On one old page the ink changes in the middle of a line. The first half is Nell\'s. The second half is small and neat, and all the sums after it are right. "I fell asleep," says Nell. "I thought I had finished it myself."'],
  },
  {
    id: 'four-keys', title: 'Four keys', job: 'Write the rule that every clerk follows', need: [1, 1, 1], sizes: ['2 clerks, 10 jobs', '6 clerks, 120 jobs', '14 clerks, 900 jobs'], par: 486722, words: ['Moved', 'Miscounted', 'Still to move'],
    brief: ['Nell keeps the money of both hills in small rooms. Each room has one key, and there is no second one. "Two people in one room," she says, "is one witness too few and one thief too many."',
      'Many clerks work at the same time, and every one of them follows your function move(job). job.rooms says which rooms a job touches. Take the key of each room, carry the money, and give the keys back. If two clerks count in the same room at the same moment, both counts are wrong. And nobody believes a count that was made without the key.',
      'Write yield before take_key() and before carry(). There this clerk waits, and the others go on. Nobody else moves between two yields.',
      'Sometimes a drawer is stuck. Then carry() raises OSError inside your function and the job is over, which is nobody\'s fault. Some slips name the same room twice. And a clerk who waits for a key never thinks of looking in their own pocket.'],
    calls: [['move(job)', 'you write this', 'What one clerk does with one job. job.rooms holds two to four room numbers'], ['take_key(room, [patience])', '20 ticks, or until it is back', 'Write yield before it. Gives True when you have the key. With patience, it gives False after that many ticks of waiting'], ['carry(job)', 'about 2,000 ticks', 'Write yield before it. Moves the money. Raises OSError if a drawer is stuck, and then the job is over'], ['give_back(room)', '2 ticks', 'Hang the key back on its hook. No yield needed']],
    start: `# Every clerk runs this at the same time, each with a different job.
def move(job):
    for room in job.rooms:
        yield take_key(room)
    yield carry(job)
    for room in job.rooms:
        give_back(room)
`,
    driver: `_g = {}
while True:
    _t = _pick()
    if _t is None:
        break
    _c, _job, _err, _val = _t
    if _job is not None:
        _g[_c] = _check(move(_job))
    try:
        if _err is not None:
            _step = _g[_c].throw(_err)
        else:
            _step = _g[_c].send(_val)
        _ask(_step)
    except StopIteration:
        _end()
    except OSError:
        _end()
`,
    setup(r, w) {
      const C = [2, 6, 14][w], R = [8, 16, 36][w], N = [10, 120, 900][w], jobs: any[] = [];
      for (let i = 0; i < N; i++) { const k = 2 + Math.floor(r.rnd() * [2, 3, 3][w]), a: number[] = []; while (a.length < k) { const x = Math.floor(r.rnd() * R); if (!a.includes(x)) a.push(x) } if (w && r.rnd() < .04) a[a.length - 1] = a[0]; jobs.push({ id: i + 1, rooms: a, jam: w > 0 && r.rnd() < .04, long: 1600 + Math.floor(r.rnd() * 800), spoilt: false, moved: false }) }
      r.total = N; r.dawn = [40000, 170000, 640000][w];
      r.world = { C, R, jobs, nx: 0, cur: null, step: null, keys: Array.from({ length: R }, () => ({ by: -1, q: [] as number[] })), clerks: Array.from({ length: C }, (_, n) => ({ n, s: 'idle', at: 0, job: null as any, val: null as Val, err: null as Val, room: -1, end: 0, held: [] as number[], busy: false })), hist: [] as number[], next: 0, ring: [] as number[], stuck: '' };
    },
    api: r => {
      const w = () => r.world, room = (x: Val) => int(x, 'the room', 0, w().R - 1), step = (k: string, a: any) => { const s = w(); if (!s.cur) raise('RuntimeError', `${k}() only works inside move(job)`); if (s.step) raise('RuntimeError', `${s.step.at.what}() did nothing yet. Write it as: yield ${s.step.at.what}(...)`); return s.step = new Host('step', { what: k, ...a }) };
      const look = () => { const s = w(), now = r.vm.now; while (now >= s.next) { keep(s.hist, s.clerks.filter((c: any) => c.busy).length, 70); s.next += Math.ceil(r.dawn / 150) } };
      const grant = (c: any, k: any, x: number) => { k.by = c.n; c.held.push(x); Object.assign(c, { s: 'ready', at: r.vm.now + 20, val: true, room: -1 }) };
      const free = (x: number) => { const k = w().keys[x]; k.by = -1; const n = k.q.shift(); if (n !== undefined) grant(w().clerks[n], k, x) };
      /** The clerks who wait for each other in a circle, starting from clerk c. */
      const circle = (c: any) => { const s = w(), way: number[] = []; let n = c.n; while (n >= 0 && !way.includes(n)) { way.push(n); const x = s.clerks[n].room; if (x < 0 || s.clerks[n].end < Infinity) return []; n = s.keys[x].by } return n < 0 ? [] : way.slice(way.indexOf(n)) };
      return {
        _check: (_v, [g]) => { if (typeName(g) !== 'generator') raise('TypeError', 'move(job) needs at least one yield. Write yield before take_key() and carry()'); return g },
        _pick: vm => {
          const s = w();
          for (; ;) {
            look(); const now = vm.now; let c: any = null; const time = (q: any) => q.s === 'ready' || q.s === 'idle' && s.nx < s.jobs.length ? q.at : q.s === 'wait' ? q.end : Infinity;
            for (const q of s.clerks) if (time(q) < Infinity && (!c || time(q) < time(c))) c = q;
            if (!c) { if (s.clerks.every((q: any) => q.s === 'idle')) return null; vm.sleep(Math.max(1, r.dawn + 1 - now)); return null }
            if (time(c) > now) { const t = Math.min(time(c), s.next); rest(r, t); if (t < time(c)) continue }
            s.cur = c; s.step = null; const was = c.s; if (was === 'wait') { const q = s.keys[c.room].q; q.splice(q.indexOf(c.n), 1); c.room = -1; c.val = false } c.busy = false; const e = c.err, v = c.val; c.err = c.val = null; c.s = 'run';
            if (was === 'idle') { c.job = s.jobs[s.nx++]; return new Tuple([c.n, c.job.h ??= new Host('job', { id: c.job.id, rooms: new Tuple(c.job.rooms) }), null, null]) } return new Tuple([c.n, null, e, v]);
          }
        },
        take_key: (_v, [x, p]) => step('take_key', { room: room(x), patience: p == null ? null : num(p, 'patience') }),
        carry: (_v, [j]) => { const s = w(); if (!s.cur) raise('RuntimeError', 'carry() only works inside move(job)'); if (!(j instanceof Host) || j !== s.cur.job.h) raise('TypeError', 'carry() needs the job that this clerk is working on'); if (s.cur.job.moved) raise('ValueError', 'this job has already been carried'); return step('carry', {}) },
        give_back: (_v, [x]) => { const s = w(), n = room(x), c = s.cur; r.spend(2); const i = c ? c.held.indexOf(n) : -1; if (i < 0) raise('ValueError', `you do not hold the key of room ${n}`); c.held.splice(i, 1); free(n); return null },
        _ask: (_v, [h]) => {
          const s = w(), c = s.cur; if (!(h instanceof Host) || h !== s.step) raise('TypeError', 'yield needs take_key(...) or carry(...) right after it'); s.step = null; const now = r.vm.now;
          if (h.at.what === 'carry') {
            const j = c.job, bare = j.rooms.find((x: number) => !c.held.includes(x)); j.moved = true; for (const o of s.clerks) if (o !== c && o.busy) for (const x of j.rooms) if (o.job.rooms.includes(x)) { if (!j.spoilt) r.blame(`clerks ${o.n} and ${c.n} counted the money in room ${x} at the same moment, and both counts are wrong`); j.spoilt = o.job.spoilt = true }
            if (bare !== undefined && !j.spoilt) { j.spoilt = true; r.blame(`clerk ${c.n} counted in room ${bare} without its key, so nobody believes the count`) }
            Object.assign(c, { s: 'ready', busy: true, at: now + (j.jam ? 400 : j.long) }); if (j.jam) c.err = stuck();
          } else { const x = h.at.room, k = s.keys[x]; if (k.by < 0) grant(c, k, x); else { k.q.push(c.n); Object.assign(c, { s: 'wait', room: x, end: h.at.patience === null ? Infinity : now + Math.max(1, Math.ceil(h.at.patience)) }); const o = circle(c); if (o.length && !s.ring.length) { s.ring = o; s.stuck = o.length < 2 ? `clerk ${o[0]} waits for key ${x}, and has it in a pocket` : o.length < 5 ? o.map((n: number) => `clerk ${n} waits for clerk ${s.keys[s.clerks[n].room].by}`).join(', ') : `${o.length} clerks wait for each other in a circle`; r.blame(s.stuck); r.emit('crash') } } }
          look(); return null;
        },
        _end: () => {
          const s = w(), c = s.cur, j = c?.job; if (!j) raise('RuntimeError', 'this name belongs to the office. Your own code is move(job)'); if (s.step) raise('RuntimeError', `${s.step.at.what}() did nothing. Write it as: yield ${s.step.at.what}(...)`);
          Object.assign(c, { s: 'idle', at: r.vm.now + 10, job: null }); if (c.held.length) { r.blame(`clerk ${c.n} finished job ${j.id} with the key of room ${c.held[0]} still in a pocket`) }
          if (!j.moved || j.spoilt) { r.lost++; if (!j.moved) r.blame(`job ${j.id} ended, but nothing was carried`); r.emit('lost', { road: j.id % 40 }) } else { r.good++; r.emit('send', { road: j.id % 40, late: false }) } look(); return null;
        },
      };
    },
    judge: r => r.world.stuck && r.left ? r.world.stuck : '',
    score: r => r.vm.now, unit: 'ticks until the last job',
    view: r => {
      const s = r.world, ring = new Set<number>(s.ring), at = (i: number, n: number, d: number) => { const a = 2 * Math.PI * i / n - Math.PI / 2; return { x: .5 + d * Math.cos(a), y: .5 + d * Math.sin(a) } }, S = (n: number) => n as 0 | 1 | 2 | 3 | 4;
      const nodes = [...s.keys.map((k: any, i: number) => ({ ...at(i, s.R, .47), name: String(i), s: S(k.by < 0 ? 0 : ring.has(k.by) ? 3 : 1) })), ...s.clerks.map((c: any) => ({ ...at(c.n + .5, s.C, .24), name: String.fromCharCode(65 + c.n), s: S(ring.has(c.n) ? 3 : c.busy ? 2 : c.s === 'wait' ? 0 : 4) }))];
      const edges = s.clerks.flatMap((c: any) => [...c.held.map((x: number) => ({ a: s.R + c.n, b: x, s: S(ring.has(c.n) ? 3 : 1) })), ...(c.s === 'wait' ? [{ a: s.R + c.n, b: c.room, s: S(ring.has(c.n) ? 3 : 0) }] : [])]);
      return [
        { kind: 'graph', label: s.stuck || 'Letters are clerks, numbers are rooms. A strong line holds a key, a thin line waits for one', nodes, edges },
        { kind: 'line', label: `Clerks who are moving money now, of ${s.C}`, v: s.hist.slice(), max: s.C },
      ];
    },
    hints: ['The house has gone quiet, and yet nobody made a mistake. Choose one clerk who waits and follow the lines on the board. Which key is it, and who has it? What is that clerk waiting for?',
      'Clerk A holds key 3 and wants key 7. Clerk B holds key 7 and wants key 3. Each did exactly what you wrote. What could all clerks agree on before anyone takes a first key, so that this can never happen?',
      'If everyone takes keys in the same order, for example the lowest room first, nobody can wait in a circle. Two smaller things are left. Where do the keys go when carry() raises an error? And what if a room is on the slip twice?',
      'def move(job):\n    held = []\n    try:\n        for room in ...:      # which order? each room once\n            yield take_key(room)\n            held.append(room)\n        yield carry(job)\n    finally:\n        # this runs after an error too\n        ...'],
    card: { name: 'Deadlock and lock ordering', plain: 'If everyone takes locks in one agreed order, nobody can wait in a circle. And a lock must be given back even when the work fails.', work: 'Rows in a database, threads in a program, and services that wait for each other. Databases look for such circles and cancel one of the transactions, so your code must be ready to try again. Another cure is never to wait while you hold something: if one key is gone, hang all of them back and try again. That worked here too, if your patience was short, and it was even faster, because nobody stands in a queue with keys in a pocket. std::lock in C++ usually does it this way. Its danger is that everyone keeps trying and nobody gets through.', practise: 'LeetCode 1226 The Dining Philosophers. In PostgreSQL, open two windows, update the same two rows in opposite order inside transactions, and read the error.', say: 'Four things must all be true before a deadlock can happen: only one may hold it, you hold while you wait, nobody can take it from you, and there is a circle. Which one did you remove?', twist: 'You learn which second room you need only after opening the first. How do you keep the agreed order now?' },
    found: ['Every key is on its hook. Nell counts them twice, and then, for the first time, only once.',
      'The hooks are numbered, but the numbers are newer than the hooks. "They used to have names," says Nell. "The Blue Room. The Cold Room. Then one morning there were numbers, small neat ones, and the shouting stopped. I never knew why numbers would help."'],
  },
  {
    id: 'many-waiting', title: 'A thousand voices', job: 'Answer everyone who calls, with one clerk', need: [1, .98, .98], sizes: ['6 callers, 10 plugs', '80 callers, 60 plugs', '1,000 callers, 150 plugs'], par: 176195, words: ['Answered', 'Gave up', 'Still to answer'],
    brief: ['The fog is gone, and both hills want to talk at once. Nell has a very old switchboard with PLUGS plugs, and one clerk. "They speak slowly," she warns you. "They have had nobody to practise with."',
      'wait() returns the callers who have said a word that you have not heard yet. listen(caller) returns the next word of one caller. When it is \'over\', call reply(caller, words) with a list of all their words, in order. They wait 1,500 ticks for this and then hang up. If the last word is \'find\' instead, they want a page from the archive: reply(caller, page). For that they wait 25,000 ticks. You can walk there yourself, or send_runner(caller). A runner\'s page comes back as the next word of that caller. It starts with \'page\'.',
      'Every caller needs a plug until you answer or hang up. If no plug is free, it rings for 6,000 ticks and then they give up. "And sometimes the fog calls," says Nell. "The plug is taken, and nobody is there. Or there was somebody, and now there is not." A person who is there, and whose turn it is to speak, is never silent for more than 8,000 ticks.'],
    calls: [['is_open()', 'free', 'True while people are still waiting for an answer'], ['PLUGS', 'free', 'How many callers fit on the switchboard'], ['clock()', 'free', 'The tick it is now'], ['wait([ticks])', '1 tick, and 1 a caller', 'Sleep until somebody has said a word that you have not heard, or at most this many ticks. Returns a list of all those callers'], ['listen(caller)', '3 ticks, and the wait', 'Returns the next word of this caller. If it is not spoken yet, you wait for it'], ['reply(caller, answer)', '10 ticks', 'Answer, end the call and free the plug'], ['look_up(caller)', '8,500 ticks', 'Walk to the archive yourself. Returns the page'], ['send_runner(caller)', '5 ticks', 'One of 6 runners goes, 8,500 ticks for each page. The page comes back as the next word of this caller'], ['everyone()', '1 tick, and 1 a caller', 'A list of all callers who have a plug now, also those who have said nothing yet'], ['hang_up(caller)', '5 ticks', 'End the call without an answer and free the plug']],
    start: `# One caller at a time, from the first word to the answer.
while is_open():
    for caller in wait():
        words = []
        while True:
            word = listen(caller)
            if word == 'over':
                reply(caller, words)
                break
            if word == 'find':
                reply(caller, look_up(caller))
                break
            words.append(word)
`,
    setup(r, w) {
      const N = [6, 80, 1000][w], P = [10, 60, 150][w], fog = [0, 6, 420][w], slow = [300, 4500, 4500][w], span = [60000, 90000, 300000][w], calls: any[] = [];
      for (let i = 0; i < N + fog; i++) {
        const gone = i >= N, k = gone ? Math.max(0, Math.floor(r.rnd() * 5) - 1) : 2 + Math.floor(r.rnd() * 5), find = !gone && (w ? r.rnd() < .12 : i === 3), words = Array.from({ length: k }, () => VILLAGES[Math.floor(r.rnd() * 40)]);
        calls.push({ at: Math.round(w ? r.rnd() * span : i * span / N + r.rnd() * 800), gone, words, find, page: `page ${100 + Math.floor(r.rnd() * 900)}`, said: [] as string[], heard: 0, s: 0, plug: -1, last: 0, out: 0, gaps: Array.from({ length: k + 1 }, () => 40 + Math.round(slow * (.3 + r.rnd() * 1.4))) }); // s: 0 not here, 1 on the line, 2 answered, 3 gone, 4 hears it ring
      }
      calls.sort((a, b) => a.at - b.at); r.total = N; r.dawn = span + 90000;
      r.world = { N, P, calls, q: calls.map(c => [c.at, 'call', c]) as [number, string, any][], plugs: Array(P).fill(null) as any[], ring: [] as any[], runners: [0, 0, 0, 0, 0, 0], ready: new Map<any, any>(), by: new Map<any, any>(), tail: [] as number[], hist: [] as number[], rang: [] as number[], next: 0 }; calls.forEach((c, i) => { c.id = i + 1; c.h = new Host('caller', { id: c.id }); r.world.by.set(c.h, c) });
    },
    consts: r => ({ PLUGS: r.world.P }),
    api: r => {
      const w = () => r.world, SOON = 1500, LATER = 25000, RING = 6000, HUSH = 8000, WALK = 8500;
      const at = (t: number, k: string, c: any) => { const q = w().q; let lo = 0, hi = q.length; while (lo < hi) { const m = lo + hi >> 1; if (q[m][0] <= t) lo = m + 1; else hi = m } q.splice(lo, 0, [t, k, c]) };
      const mine = (c: any) => c.find && c.said.length > c.words.length; // it is our turn: they wait for a page
      const speak = (c: any, x: string, t: number) => { c.said.push(x); c.last = t; w().ready.set(c, c) };
      const join = (c: any, t: number) => { const s = w(); c.s = 1; c.last = t; c.plug = s.plugs.indexOf(null); s.plugs[c.plug] = c; if (c.words.length || !c.gone) at(t + c.gaps[0], 'word', c); r.emit('light', { road: c.id % 40 }) };
      const free = (c: any, end: number, t: number) => { const s = w(); c.s = end; s.ready.delete(c); s.plugs[c.plug] = null; const n = s.ring.shift(); if (n) join(n, t) };
      const lose = (c: any, why: string) => { r.late++; r.blame(why); r.emit('lost', { road: c.id % 40 }) };
      const look = () => {
        const s = w(), now = r.vm.now;
        while (s.q.length && s.q[0][0] <= now) {
          const [t, k, c] = s.q.shift();
          if (k === 'call') { if (s.plugs.includes(null)) join(c, t); else { c.s = 4; s.ring.push(c); at(t + RING, 'ring', c) } }
          else if (k === 'ring') { if (c.s !== 4) continue; c.s = 3; s.ring.splice(s.ring.indexOf(c), 1); if (!c.gone) lose(c, `caller ${c.id} heard it ring for ${RING} ticks and gave up. All ${s.P} plugs were taken, ${s.plugs.filter((x: any) => x && now - x.last > HUSH && !mine(x)).length} of them by lines that had been silent for more than ${HUSH} ticks`) }
          else if (c.s !== 1) continue;
          else if (k === 'page') speak(c, c.page, t);
          else if (k === 'word') { const i = c.said.length; speak(c, c.words[i] ?? (c.find ? 'find' : 'over'), t); if (i < c.words.length - (c.gone ? 1 : 0)) at(t + c.gaps[i + 1], 'word', c); else if (!c.gone) at(t + (c.find ? LATER : SOON), 'end', c) }
          else { free(c, 3, t); lose(c, `caller ${c.id} had said everything, heard no answer for ${c.find ? LATER : SOON} ticks and hung up`) }
        }
        while (now >= s.next) { keep(s.hist, s.ready.size, 70); keep(s.rang, s.ring.length, 70); s.next += Math.ceil(r.dawn / 140) }
      };
      /** Sleeps to the next thing that happens, but not past `end`. */
      const nap = (end: number) => { rest(r, Math.min(end, w().q[0]?.[0] ?? Infinity)); look() };
      const who = (h: Val, f: string) => w().by.get(h) ?? raise('TypeError', `${f}() needs a caller, not ${typeName(h ?? null)}`);
      const asked = (h: Val, f: string) => { const c = who(h, f); if (!c.find || c.heard <= c.words.length) raise('ValueError', `caller ${c.id} has not asked for a page. That is only after the word 'find'`); if (c.out) raise('ValueError', `somebody already went for the page of caller ${c.id}`); return c };
      return {
        clock: () => r.vm.now,
        wait: (_v, [x]) => { const s = w(), d = x == null ? 1e9 : num(x, 'the ticks to wait'); if (d < 0) raise('ValueError', 'wait() cannot wait less than 0 ticks'); r.spend(1); const end = Math.min(r.dawn + 1, r.vm.now + Math.ceil(d)); look(); while (r.left > 0 && !s.ready.size && r.vm.now < end) nap(end); const a = [...s.ready.keys()].map(c => c.h); r.spend(a.length); return new List(a) },
        everyone: () => { r.spend(1); look(); const a = w().plugs.filter(Boolean).map((c: any) => c.h); r.spend(a.length); return new List(a) },
        listen: (_v, [h]) => {
          const s = w(), c = who(h, 'listen'); r.spend(3); look(); if (c.s === 1 && c.heard >= c.said.length && !c.gone && c.said.length > c.words.length && !c.out) raise('ValueError', `caller ${c.id} has nothing more to say, so this would wait for ever`);
          const from = r.vm.now; while (c.s === 1 && c.heard >= c.said.length && r.left > 0 && r.vm.now <= r.dawn) { nap(r.dawn + 1); if (r.vm.now - from > HUSH && !mine(c)) r.blame(`you stood and listened to caller ${c.id} for more than ${HUSH} ticks. Nobody is there, and you heard no one else`) }
          if (c.heard >= c.said.length) return ''; const x = c.said[c.heard++]; if (c.heard >= c.said.length) s.ready.delete(c); keep(s.tail, c.id, 24); return x;
        },
        reply: (vm, [h, x]) => {
          const c = who(h, 'reply'); r.spend(10); look(); if (c.s === 2) raise('ValueError', `caller ${c.id} already has an answer`); if (c.s !== 1) return null; const want = c.find ? c.page : py(c.words), y = x === undefined ? null : x, early = c.gone || c.said.length <= c.words.length, ok = !early && vm.eq(y, want);
          free(c, ok ? 2 : 3, r.vm.now); if (ok) { r.good++; r.emit('send', { road: c.id % 40, late: false }) } else if (!c.gone) { r.lost++; r.blame(early ? `caller ${c.id} was cut off in the middle` : `caller ${c.id} got the wrong answer: ${vm.repr(y).slice(0, 50)}`); r.emit('lost', { road: c.id % 40 }) } return null;
        },
        hang_up: (_v, [h]) => { const c = who(h, 'hang_up'); r.spend(5); look(); if (c.s !== 1) return null; const now = r.vm.now, quiet = now - c.last, ours = mine(c); free(c, 3, now); if (!c.gone) lose(c, ours ? `you hung up on caller ${c.id}, who was waiting for ${c.out ? 'a page that a runner was still carrying' : 'you'}` : c.heard < c.said.length ? `you hung up on caller ${c.id}, who had just said something` : `you hung up on caller ${c.id} after ${quiet} silent ticks, but somebody was there`); return null },
        look_up: (_v, [h]) => { const c = asked(h, 'look_up'); c.out = 1; r.spend(WALK); look(); return c.page },
        send_runner: (_v, [h]) => { const s = w(), c = asked(h, 'send_runner'); c.out = 1; r.spend(5); look(); let i = 0; s.runners.forEach((t: number, k: number) => { if (t < s.runners[i]) i = k }); at(s.runners[i] = Math.max(s.runners[i], r.vm.now) + WALK, 'page', c); r.emit('fetch', { n: 1 }); return null },
      };
    },
    view: r => {
      const s = r.world, now = r.vm.now, quiet = (c: any) => now - c.last > 8000 && !(c.find && c.said.length > c.words.length), dead = s.plugs.filter((c: any) => c && quiet(c)).length;
      return [
        { kind: 'grid', label: `The ${s.P} plugs. Bright: a word nobody has heard. Red: silent for more than 8,000 ticks (${dead}). ${s.ring.length} people find no free plug`, w: s.P > 100 ? 25 : s.P > 10 ? 15 : 5, v: s.plugs.map((c: any) => !c ? 0 : c.heard < c.said.length ? 2 : quiet(c) ? 3 : c.find && c.said.length > c.words.length ? 4 : 1) },
        { kind: 'line', label: 'Callers with a word nobody has heard, and callers who find no free plug', v: s.hist.slice(), v2: s.rang.slice() },
        { kind: 'cells', label: 'Whose words you heard last. The newest is on the right', v: s.tail.slice(), mark: s.tail.length ? [s.tail.length - 1] : [] },
      ];
    },
    hints: ['Look at the last row of the board. You hear one caller from the first word to the last. What do you do between two of their words, and what do the others do? If you are past that, look at the plugs. How many are red, and does a red one ever change?',
      'wait() gives you callers who have already said something. If you call listen() once for each of them, how long do you wait? And after that one word, do you have to stay with this caller?',
      'Hear one word, write it down for this caller, and go on to the next one. Send runners, because whoever walks to the archive hears nobody. Then the plugs: note the tick when you last heard each caller, and look through everyone() now and then. Who has been silent for too long? But take care. Whose turn is it to speak when somebody waits for a page?',
      'heard = {}        # caller -> the words so far\nsince = {}        # caller -> the tick of the last word\nours = set()      # callers who wait for a page from us\nwhile is_open():\n    for caller in wait(1000):\n        word = listen(caller)      # never waits here\n        since[caller] = clock()\n        if word == \'over\':\n            ...\n        elif word == \'find\':\n            ...                    # and go on at once\n        elif word.startswith(\'page\'):\n            ...\n        else:\n            ...\n    # now and then:\n    for caller in everyone():\n        # never heard? Start counting from now\n        ...'],
    card: { name: 'Event loop, non-blocking input and output, and idle timeouts', plain: 'One worker can serve thousands of slow callers, if it only touches those who are ready and never stands still for one of them. And every open line costs something, so a line that is silent for too long must be closed.', work: 'Node.js, Redis and Python asyncio each serve thousands of connections from one thread in this way, and every Nginx worker does too. The operating system hands them the list of ready connections: epoll on Linux, kqueue on macOS. That call takes a time limit, like your wait(1000), so that the loop also wakes up to look at its clocks. A message can arrive in pieces, so each connection needs its own memory. Slow work inside the loop stops everybody, so it goes to other threads or processes. Dead lines are real: a phone goes into a tunnel and never says goodbye, and attackers open thousands of lines and say nothing (Slowloris). A server that runs out of connections refuses honest people while its processor has nothing to do. A common bug is an idle limit shorter than your own slowest answer.', practise: 'Write an echo server with the Python module selectors. Open 200 connections that send one letter every second, and 50 that send nothing. Close the silent ones after 10 seconds.', say: 'One address of your Node service computes for two seconds. Why do all the other addresses become slow, and what can you do about it?', twist: 'A caller sends one letter every seven seconds, for hours, just to stay under your limit. What else can you count?' },
    found: ['By midnight both hills are talking, badly and all at once. It sounds like rain that has remembered some words.',
      'One caller stayed on the line after the answer. "Is the kettle still full?" she asked. You looked. It was. "Good," she said, and gave no name. Nell looked at the kettle for a long time. She has never filled it.'],
  },
];
