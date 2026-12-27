import { Dict, Flt, Halt, Host, List, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { NAMES, shuffle, gap } from '../kit.ts';

// ---- Shared by the nights in this file ----
type Soon = { t: number; k: string;[x: string]: any };
/** Things that will happen, latest first, so the next one is popped off the end. Equal times keep their order. */
const put = (q: Soon[], t: number, k: string, x: any = {}) => { let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m].t > t) lo = m + 1; else hi = m } q.splice(lo, 0, { ...x, t, k }) };
const nap = (r: Run, until: number) => { const d = until - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } r.sync() };
const keep = (h: number[], x: number) => { h.push(x); if (h.length > 60) h.shift() };
/** Takes a piece of work out of the tray for good and counts it. */
const settle = (r: Run, l: any, how: 'good' | 'late' | 'lost') => { l.state = 'gone'; l.how = how; const i = r.tray.indexOf(l); if (i >= 0) r.tray.splice(i, 1); r[how]++; r.emit(how === 'lost' ? 'lost' : 'send', { road: l.road, late: how === 'late' }) };
const mine = (r: Run, h: Val, f: string, what: string): any => { const l = r.byHost.get(h); if (!l) raise('TypeError', `${f}() needs ${what}, not ${typeName(h ?? null)}`); return l };
/** The rule both gates use: up to `most` at once, and one more is earned every `every` ticks. */
const purse = (most: number, every: number) => { let have = most, last = 0; return { wait: (t: number) => { const h = Math.min(most, have + (t - last) / every); return h >= 1 ? 0 : (1 - h) * every }, use: (t: number) => { have = Math.min(most, have + (t - last) / every); last = t; if (have < 1) return false; have--; return true } } };
/** Visit times of someone who always keeps the rule: a group, then single visits as soon as they are allowed, then quiet. */
const polite = (r: Run, end: number, most: number, every: number, quiet: number, group: number, after: number) => { const p = purse(most, every * 1.04), out: number[] = []; let t = r.rnd() * quiet; while (t < end) { let n = 1 + Math.floor(r.rnd() * group); const go = () => { t = Math.ceil(t + p.wait(t)); if (t < end && p.use(t)) out.push(t) }; while (n--) { go(); t += r.rnd() * 25 } for (n = Math.floor(r.rnd() * after * 2); n--;) { t += every * (.15 + r.rnd() * 1.6); go() } t += quiet * (.5 + r.rnd()) } return out };

// ---- Night shift ----
const BELL = 12000;
const sit = (r: Run, seat: number, t: number) => { const w = r.world, c = { n: ++w.nc, seat, state: 'coming', l: null, run: 0, rang: t }; w.clerks.set(c.n, c); w.seats[seat] ??= c; put(w.q, t, 'free', { c }) };
const shift = (r: Run, e: Soon): Host | null => {
  const w = r.world, c = e.c, l = e.l, note = (k: string, job: any) => new Host('note', { kind: k, job: job?.h ?? null, clerk: c?.n ?? null });
  switch (e.k) {
    case 'job': return note('job', l);
    case 'free': w.seats[c.seat] = c; c.state = 'here'; c.l = null; c.rang = e.t; return note('free', null);
    case 'ring': { if (c.gone || c.run !== e.run) return null; put(w.q, e.t + Math.round(BELL * (.9 + r.rnd() * .2)), 'ring', { c, run: c.run }); if (r.rnd() < .08) return null; c.rang = e.t; return note('ring', c.l) }
    case 'quit': c.gone = true; l.hands--; if (l.state !== 'gone') r.emit('dark', { road: l.road }); sit(r, c.seat, e.t + 16800); return null;
    case 'done': c.run++; l.hands--; if (l.state !== 'gone') settle(r, l, 'good'); put(w.q, e.t, 'free', { c }); return note('done', l);
    case 'due': if (l.state === 'gone') return null; r.firstBad ??= { why: l.hands ? `page ${l.h.at.id} was still being copied when the wagon left` : l.line ? `page ${l.h.at.id} went to clerk ${l.who}, who walked out. The wagon left without it` : `page ${l.h.at.id} was still waiting for a clerk when the wagon left`, line: l.line ?? 0, at: e.t }; settle(r, l, l.hands || !l.line ? 'late' : 'lost'); return null;
    default: put(w.q, e.t + 6000, 'clock'); return note('clock', null);
  }
};

// ---- The bridge to the archive ----
const TRIP = 50000, BRIDGE = 20, FRESH = 250000;
const slow = (w: any) => Math.max(1, w.run.length / BRIDGE);
/** Moves every runner forward to `now`. All of them share the same bridge, so more runners means everyone is slower. */
const flow = (r: Run, now: number) => { const w = r.world; for (; w.run.length;) { const t = w.at + (w.run[0].v - w.V) * slow(w); if (t > now) break; w.V = w.run[0].v; w.at = t; const { l } = w.run.shift(); put(w.q, Math.ceil(t), 'back', { l }) } w.V += (now - w.at) / slow(w); w.at = now };

// ---- Audit night ----
const PAGE = 12;

export const ledgerB: Night[] = [
  {
    id: 'night-shift', place: 'office', words: ['On the wagon', 'Missed it', 'Not finished'],
    title: 'Night shift', job: 'Get every page copied before its wagon leaves', need: [1, .97, .97], sizes: ['12 pages, 4 clerks', '150 pages, 11 clerks', '1,500 pages, 40 clerks'], par: 65840,
    brief: ['The old ledger is falling apart, so every page must be copied. You run the desk in the copying room. Some pages take ten times as long as others, and no page says how long it will take.', 'The room is cold and the clerks do not like it. Now and then one puts down the pen and goes home. They do not tell you. Someone new sits down a little later and knows nothing about the page.', 'Listen for notes and hand out pages. A clerk who is working rings a small bell about every BELL ticks. Cold fingers miss a ring sometimes. Each page has page.due, the tick its wagon leaves.'],
    calls: [['is_open()', 'free', 'True while pages are still coming or not finished'], ['listen()', '1 tick', 'Sleep until the next note: .kind is "job", "free", "ring", "done" or "clock". Also .job and .clerk'], ['give(clerk, job)', '4 ticks', 'Hand a page to a clerk who is free. The same page may go to two clerks'], ['now()', 'free', 'The time in ticks'], ['BELL', 'free', 'A working clerk rings about this often']],
    start: `# Hands every page to a free clerk, oldest page first.\npile = []\nidle = []\n\nwhile is_open():\n    note = listen()\n    if note.kind == "job":\n        pile.append(note.job)\n    if note.kind == "free":\n        idle.append(note.clerk)\n    while pile and idle:\n        give(idle.pop(), pile.pop(0))\n`,
    setup(r, w) {
      const n = [12, 150, 1500][w], seats = [4, 11, 40][w], g = [31200, 6960, 1776][w], q: Soon[] = []; let t = 0;
      r.world = { q, clerks: new Map(), seats: [], nc: 0, quit: [0, .1, .13][w] };
      for (let i = 0; i < n; i++) { const long = r.rnd() < .2, l: any = r.letter(t, t + (long ? 480000 : 144000), Math.floor(r.rnd() * 40), {}); l.h.kind = 'page'; l.len = Math.round(long ? 96000 + r.rnd() * 72000 : 12000 + r.rnd() * 21600); l.hands = 0; put(q, l.at, 'job', { l }); put(q, l.due, 'due', { l }); t += 1 + gap(r, g) }
      for (let i = 0; i < seats; i++) sit(r, i, 0); put(q, 6000, 'clock'); r.dawn = t + 720000;
    },
    consts: () => ({ BELL }),
    api: r => ({
      now: vm => vm.now,
      listen: () => { r.spend(1); for (; ;) { const e: Soon = r.world.q.pop(); if (e.t > r.vm.now) nap(r, e.t); const h = shift(r, e); if (r.left <= 0) throw new Halt('done'); if (h) return h } },
      give: (vm, [who, h]) => {
        const w = r.world, l = mine(r, h, 'give', 'a clerk and then a page'); if (typeof who !== 'number') raise('TypeError', `give() needs a clerk number first, not ${typeName(who ?? null)}`); const c = w.clerks.get(who);
        if (!c) raise('ValueError', `there is no clerk ${who}`); if (c.state !== 'here') raise('ValueError', `clerk ${who} is not free. Wait for a note with kind "free"`); r.spend(4);
        c.state = 'busy'; c.l = l; c.run++; c.rang = vm.now; l.line = vm.mainLine(); l.who = who; l.hands++; const end = vm.now + l.len;
        put(w.q, vm.now + Math.round(BELL * (.9 + r.rnd() * .2)), 'ring', { c, run: c.run });
        if (r.rnd() < w.quit) put(w.q, vm.now + Math.round(l.len * (.05 + r.rnd() * .9)), 'quit', { c, l }); else put(w.q, end, 'done', { c, l }); return null;
      },
    }),
    view: r => {
      const s: any[] = r.world.seats, at = (f: (c: any) => boolean) => s.flatMap((c, i) => f(c) ? [i] : []), left = r.tray.filter((l: any) => l.line && !l.hands).slice(0, 40).map(l => l.h.at.id), gone = at(c => c.gone), twice = r.tray.filter((l: any) => l.hands > 1).slice(0, 40).map(l => l.h.at.id);
      return [{ kind: 'cells', label: 'Page on each desk. Red: the clerk went home', v: s.map(c => c.l ? c.l.h.at.id : null), bad: gone, mark: at(c => c.l && !c.gone), dim: at(c => !c.l) },
      { kind: 'bars', label: 'Ticks since each clerk last rang', v: s.map(c => c.l ? Math.max(0, r.vm.now - c.rang) : 0), max: 4 * BELL, bad: gone },
      left.length || !twice.length ? { kind: 'cells', label: 'Handed out, but copied by nobody', v: left.length ? left : [null], bad: left.map((_, i) => i) } : { kind: 'cells', label: 'Copied by two clerks at the same time', v: twice, bad: twice.map((_, i) => i) }];
    },
    hints: ['Look at the third row on the board. Those pages were handed out, so your program thinks they are fine. Nobody is copying them.', 'Your program forgets a page at the moment it hands it over. What is the first moment when it is really safe to forget it?', 'Keep a note of every page that is out. When it has been quiet for too long, put it back in the pile. A slow clerk still rings, and a clerk who went home does not. One missed ring proves nothing. The clock note is a good moment to look through the pages that are out.', 'heard = {}   # page -> when we last heard about it\n# after give():         heard[page] = now()\n# on "ring":            heard[page] = now()\n# on "done":            heard.pop(page, None), it may be told twice\n# on "clock":\n#     for page in list(heard):\n#         if it has been quiet for several BELLs:\n#             ...   # who should copy this page now?'],
    card: { name: 'Job queue: acknowledge, visibility timeout, heartbeat', plain: 'Handing out a job is not finishing it. Keep the job until someone says it is done, and give it to another worker if the first one goes silent.', work: 'Amazon SQS hides a message for a visibility timeout (30 seconds by default) and shows it again if nobody deletes it. RabbitMQ waits for an ack and gives the job out again when the connection dies. Celery says ack before the work starts, unless you turn on acks_late. A long job sends a heartbeat to ask for more time. The price is that a job can run twice, so it must be safe to do twice. Here your own desk never crashes. A real queue also keeps its list on disk.', practise: 'Build a small job table in Postgres with SELECT ... FOR UPDATE SKIP LOCKED. Start two workers and kill one in the middle of a job', say: 'A worker finishes its job just after the timeout ended. What has happened in the meantime?', twist: 'One page is so frightening that every clerk who opens it goes home. Your code hands it to the next one, and the next. When should it stop?' },
    found: ['The old ledger is safe. The clerks ask to be paid in soup, and tonight there is enough soup.', 'On the last page there is an old note by Ilse: "One page was finished last night that I gave to nobody. The hand is neat. It is not one of ours, and it has written tomorrow\'s date."'],
  },
  {
    id: 'fair-gate', place: 'office', words: ['Right', 'Wrong', 'At the gate'],
    title: 'The gate', job: 'Hold every customer to the same contract', need: [1, .97, .98], sizes: ['10 polite customers', '74 customers, some own machines', '209 customers, 10,000 knocks'], par: 74870,
    brief: ['The bank room is open again, and the whole valley wants to come in. The floor is old. It holds ROOM people. With one more it gives way, and mending it takes 5,000 ticks. A visit is short: about one person leaves every 37 ticks.', 'A contract hangs on the wall, the same for every customer: "Choose any stretch of time, long or short. In it you may visit AT_ONCE times, and once more for every EVERY ticks that the stretch lasts." So 10 visits in one moment are fine. 11 visits in 1,000 ticks are fine. 11 visits in 900 ticks are not, even if the day before was quiet.', 'People keep to this without thinking. Some customers have bought machines, and machines do not. Let in every visit that keeps the contract, and turn away the rest. Only visits you let in count. Judge by knock.at, the tick when they knocked.'],
    calls: [['is_open()', 'free', 'True while people are still coming to the gate'], ['next_knock()', '1 tick', 'Sleep until someone knocks: .customer, and .at, the tick they knocked'], ['let_in(knock)', '2 ticks', 'Open the gate'], ['turn_away(knock)', '1 tick', 'Keep it shut'], ['inside()', '1 tick', 'How many people are in the room now'], ['ROOM', 'free', 'How many people the floor can hold'], ['AT_ONCE', 'free', 'Visits allowed in any stretch, however short'], ['EVERY', 'free', 'One more visit for each EVERY ticks of the stretch']],
    start: `# Everyone may come in.\nwhile is_open():\n    knock = next_knock()\n    let_in(knock)\n`,
    setup(r, w) {
      const T = [40000, 150000, 300000][w], H = [10, 70, 200][w], K = [0, 3, 8][w], most = 10, every = 1000, names = shuffle(NAMES.slice(), r.rnd), who = new Map<string, any>(), all: [number, string][] = [];
      const add = (greedy: boolean, ts: number[]) => { const name = names.pop(); who.set(name, { name, greedy, road: who.size % 40, have: most * every, last: 0, log: [] }); for (const t of ts) if (t < T) all.push([Math.round(t), name]) };
      for (let i = 0; i < H; i++) add(false, polite(r, T, most, every, [22500, 75000, 112500][w], i % 3 ? 2 : 10, i % 3 ? 0 : 7));
      for (let i = 0; i < K; i++) { const ts: number[] = []; for (let h = 10000; h < T; h += 10000) for (let j = 0; j < 26; j++) ts.push(h - 325 + r.rnd() * 650); add(true, ts) }
      if (K) add(true, Array.from({ length: Math.floor(T / 225) }, () => r.rnd() * T));
      all.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
      for (const [t, name] of all) { const c = who.get(name), l: any = r.letter(t, t + 7500, c.road, { customer: name, at: t }); l.h.kind = 'knock'; l.c = c }
      for (const l of r.L) delete l.h.at.due;
      r.world = { who, ROOM: [40, 50, 115][w], S: 37, most, every, in: 0, at: 0, shut: 0, falls: 0, home: 0, hist: [], tick: 0, last: [], slip: null }; r.dawn = T + 50000;
    },
    consts: r => ({ ROOM: r.world.ROOM, AT_ONCE: r.world.most, EVERY: r.world.every }),
    api: r => {
      const w = r.world, drain = () => { const n = Math.floor((r.vm.now - w.at) / w.S); w.in = Math.max(0, w.in - n); w.at += n * w.S; for (; w.tick < r.vm.now; w.tick += 250) keep(w.hist, w.in) };
      const held = (h: Val, f: string) => { const l = mine(r, h, f, 'a knock'); if (l.state !== 'hand') raise('ValueError', 'you have already decided about that knock'); return l };
      /** What the contract still allows at this knock, in ticks earned. "Any stretch holds at most most + length / every visits" is the same rule as a full bucket that refills, and this is the bucket. It counts the visits the player really let in, and may go below zero after a wrong one. One tick of slack for rounding. */
      const earned = (l: any) => { const c = l.c; c.have = Math.min(w.most * w.every, c.have + Math.max(0, l.at - c.last)); c.last = Math.max(c.last, l.at); return c.have };
      /** Remembers a mistake for the board: the shortest stretch that broke the contract, or the visits of someone who was sent home for no reason. */
      const slip = (l: any, over: boolean) => { const a: number[] = [...l.c.log, l.at], n = a.length; let i = n - 1; if (over) while (i > 0 && n - i <= w.most + (l.at - a[i]) / w.every + .001) i--; const d = l.at - a[i], left = Math.floor((l.c.have + 1) / w.every), why = over ? `${n - i} visits in ${d} ticks, ${Math.floor(w.most + d / w.every)} allowed` : `sent home with ${left} visit${left > 1 ? 's' : ''} left`, v = a.slice(over ? i : -12).slice(-40); if (!w.slip || r.vm.now > w.slip.at + 2500) w.slip = { at: r.vm.now, label: `${l.c.name}: ${why}`, v, bad: [v.length - 1] }; return `${l.c.name}: ${why}` };
      const mark = (l: any, bad: boolean, went = false) => { w.last.push([l.c.name.slice(0, 4), bad, went]); if (w.last.length > 24) w.last.shift() };
      return {
        next_knock: () => { r.spend(1); if (!r.tray.length && r.nextL < r.L.length) nap(r, r.L[r.nextL].at); drain(); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'nobody else will knock tonight, and there are knocks you never decided about'); l.state = 'hand'; return l.h },
        inside: () => { r.spend(1); drain(); return w.in },
        let_in: (_v, [h]) => {
          const l = held(h, 'let_in'), over = earned(l) < w.every - 1, why = over ? slip(l, true) : ''; l.c.have -= w.every; l.c.log.push(l.at); r.spend(2); drain(); const now = r.vm.now;
          if (now < w.shut) { r.blame(`${l.c.name} was let in while the floor was being mended`); w.home += +!l.c.greedy; mark(l, true, true); settle(r, l, 'lost') }
          else if (w.in >= w.ROOM) { w.shut = now + 5000; w.in = 0; w.falls++; r.blame(`${w.ROOM + 1} people stood in the room and the floor gave way`); r.emit('crash'); r.emit('flood', { road: l.road }); w.home += +!l.c.greedy; mark(l, true, true); settle(r, l, 'lost') }
          else if (over) { w.in++; r.blame(why); mark(l, true, true); settle(r, l, 'lost') }
          else { w.in++; if (now > l.due) r.blame(`${l.c.name} stood at the gate for ${now - l.at} ticks`); mark(l, now > l.due, true); settle(r, l, now > l.due ? 'late' : 'good') } return null;
        },
        turn_away: (_v, [h]) => { const l = held(h, 'turn_away'); r.spend(1); drain(); const c = l.c, bad = earned(l) > w.every + 1; if (bad) { r.blame(slip(l, false)); w.home += +!c.greedy } mark(l, bad); settle(r, l, bad ? 'lost' : 'good'); return null },
      };
    },
    judge: r => { const w = r.world, n = r.L.filter((l: any) => !l.c.greedy).length; return w.falls ? `the floor gave way ${w.falls} time${w.falls > 1 ? 's' : ''}` : w.home > n * .02 ? `${w.home} of ${n} visits by people who kept the rule were sent home` : '' },
    view: r => {
      const w = r.world, n = new Map<string, number>(); for (const c of w.who.values()) { let k = 0; while (k < c.log.length && c.log[c.log.length - 1 - k] > r.vm.now - w.every) k++; if (k) n.set(c.name, k) } const loud = [...w.who.values()].filter((c: any) => c.greedy).map((c: any) => c.name), rest = [...n.keys()].filter(c => !loud.includes(c)).sort((a, b) => n.get(b)! - n.get(a)!).slice(0, 14 - loud.length), names = [...loud, ...rest], v = names.map(c => n.get(c) ?? 0), pick = (f: (x: any) => boolean) => w.last.flatMap((x: any, i: number) => f(x) ? [i] : []);
      return [{ kind: 'line', label: r.vm.now < w.shut ? 'The floor is being mended' : 'People in the room', v: w.hist.slice(), limit: w.ROOM, max: Math.round(w.ROOM * 1.2) },
      { kind: 'bars', label: 'Visits in the last 1,000 ticks', v, names, limit: 11, max: 24, bad: v.flatMap((x, i) => x > 11 ? [i] : []) },
      w.slip && r.vm.now - w.slip.at < 15000 ? { kind: 'cells', label: w.slip.label, v: w.slip.v, bad: w.slip.bad } : { kind: 'cells', label: 'The last knocks. Lit: let in. Red: wrong', v: w.last.map((x: any) => x[0]), mark: pick(x => x[2] && !x[1]), dim: pick(x => !x[2] && !x[1]), bad: pick(x => x[1]) }];
    },
    hints: ['Look at the third picture when it turns red. It shows one stretch of time that broke the contract, or somebody you sent home for no reason. Those are two different mistakes, and a full room is not a reason for either.', 'If you count from zero at fixed times, the machines come just before and just after you start again, and your two counts never see that it is one stretch. If you keep every visit and check every stretch, you are right, and every knock costs more than the last. How much do you really need to remember about one customer?', 'Ask only this: how many visits could this customer make right now? A visit makes that number one smaller. Time makes it grow, by one for every EVERY ticks. It can never be more than AT_ONCE. That one number has already looked at all the stretches for you. You need it only when they knock, so work it out then. If it says 3.75, keep the .75.', 'left = {}    # customer -> visits they could make, may be 3.75\nlast = {}    # customer -> knock.at when you worked that out\n# at each knock:\n#   have = left + what has grown since last\n#   ...      # but never more than what?\n#   if have is at least 1: use one and let them in\n#   remember have and knock.at, also when you say no'],
    card: { name: 'Token bucket rate limiter', plain: 'Every customer has a bucket of tokens that refills at a steady speed. A request takes one token, and an empty bucket means no. The promise "in any stretch, at most a burst plus a rate" sounds like a thousand checks. The bucket keeps it with two numbers.', work: 'AWS API Gateway limits requests with a token bucket: a rate and a burst. Nobody refills anything: you work out the tokens when the next request comes. The same rule can be kept with one time per customer, and then it is called GCRA. A counter that starts again every minute is simpler and common, but it lets through twice the limit around the minute. A log of the last AT_ONCE requests is common too. It keeps a stricter contract than this one, so here it sent honest people home.', practise: 'LeetCode 359 Logger Rate Limiter, 362 Design Hit Counter', say: 'The limit is 100 requests a minute and the counter resets every minute. How can one client send 200 requests in two seconds?', twist: 'There are now two gates, and the machines knock at both. Where do the two numbers live, and what happens when both gates read them at the same moment?' },
    found: ['The loudest customer was a clock shop. All its clocks strike together, and each one sends somebody.', 'Ilse Quill, in the margin: "At four in the morning there is one knock, low down on the door, near the floor. It never knocks twice in one night. I have started to leave the lamp on for it."'],
  },
  {
    id: 'everyone-asks', place: 'river', words: ['Answered', 'Left angry', 'Waiting'],
    title: 'Everyone asks', job: 'Answer everyone before they give up', need: [1, .97, .97], sizes: ['40 people', '1,500 people, some runners do not return', '8,000 people, one very popular page'], par: 959, unit: 'runners sent to the archive', score: r => r.world.trips,
    brief: ['There will be an audit, and now everybody wants to see the accounts. The pages are in the archive across the river, and the only bridge is narrow. A runner goes over and brings back a copy. The numbers change, so a copy is only good until copy.good_until. Never show one after that.', 'A trip takes 50,000 ticks when the bridge is quiet. With more than 20 runners out they are in each other\'s way, and all of them slow down. Now and then a runner sits down somewhere, falls asleep, and does not come back.', 'Each person asks for one page, ask.page, and leaves after 300,000 ticks. Some pages are far more popular than others.'],
    calls: [['is_open()', 'free', 'True while people are still coming or waiting'], ['listen()', '1 tick', 'Sleep until the next note: .kind is "ask" or "back". Both have .ask. "back" also has .copy'], ['send_runner(ask)', '3 ticks', 'Send a runner to the archive for ask.page'], ['answer(ask, copy)', '2 ticks', 'Show someone a copy of their page'], ['now()', 'free', 'The time in ticks']],
    start: `# Keeps the last copy of each page. Sends a runner when it is too old.\ncopies = {}\n\nwhile is_open():\n    note = listen()\n    ask = note.ask\n    if note.kind == "back":\n        copies[ask.page] = note.copy\n        answer(ask, note.copy)\n    else:\n        copy = copies.get(ask.page)\n        if copy and copy.good_until > now():\n            answer(ask, copy)\n        else:\n            send_runner(ask)\n`,
    setup(r, w) {
      const n = [40, 1500, 8000][w], g = [12500, 875, 625][w], q: Soon[] = [], cold = 1500, ids = shuffle(Array.from({ length: cold + 21 }, (_, i) => i + 100), r.rnd); let t = 0;
      for (let i = 0; i < n; i++) { const u = r.rnd(), page = u < .45 ? ids[0] : u < .92 ? ids[1 + Math.floor(r.rnd() ** 1.5 * 20)] : ids[21 + Math.floor(r.rnd() * cold)], l = r.letter(t, t + 300000, page % 40, { page }); l.h.kind = 'ask'; put(q, l.at, 'ask', { l }); put(q, l.due, 'due', { l }); t += 1 + gap(r, g) }
      r.world = { q, run: [], V: 0, at: 0, trips: 0, sleepy: [0, .01, .03][w], hot: ids.slice(0, 21), hist: [], tick: 0, old: 0 }; r.dawn = t + 1500000;
    },
    api: r => {
      const w = r.world; return {
        now: vm => vm.now,
        listen: vm => {
          r.spend(1); for (; ;) {
            flow(r, vm.now); for (; w.tick < vm.now; w.tick += 7500) keep(w.hist, w.run.length); if (r.left <= 0) throw new Halt('done'); const e: Soon = w.q[w.q.length - 1];
            if (e.t > vm.now) { const t = w.run.length ? Math.ceil(w.at + (w.run[0].v - w.V) * slow(w)) : Infinity; nap(r, Math.max(vm.now, Math.min(e.t, t))); if (t < e.t) continue } w.q.pop(); const l = e.l;
            if (e.k === 'ask') return new Host('note', { kind: 'ask', ask: l.h, copy: null });
            if (e.k === 'back') { r.emit('back', { n: w.run.length }); return new Host('note', { kind: 'back', ask: l.h, copy: new Host('copy', { page: l.h.at.page, good_until: e.t + FRESH }) }) }
            if (l.state !== 'gone') { r.blame(`someone waited 300,000 ticks for page ${l.h.at.page} and left`); settle(r, l, 'lost') }
          }
        },
        send_runner: (vm, [h]) => { const l = mine(r, h, 'send_runner', 'an ask'); r.spend(3); flow(r, vm.now); w.trips++; r.emit('fetch', { n: w.run.length }); if (r.rnd() >= w.sleepy) w.run.push({ v: w.V + TRIP, l }); return null },
        answer: (vm, [h, c]) => {
          const l = mine(r, h, 'answer', 'an ask and then a copy'); if (!(c instanceof Host) || c.kind !== 'copy') raise('TypeError', `answer() needs a copy, such as note.copy, not ${typeName(c ?? null)}`); r.spend(2); if (l.state === 'gone') return false;
          if (c.at.page !== l.h.at.page) { r.blame(`someone asked for page ${l.h.at.page} and was shown page ${c.at.page}`); settle(r, l, 'lost') } else if (vm.now > c.at.good_until + 1000) { w.old++; r.blame(`the copy of page ${c.at.page} was ${vm.now - c.at.good_until} ticks out of date`); settle(r, l, 'lost') } else settle(r, l, 'good'); return true;
        },
      };
    },
    view: r => {
      const w = r.world, hot: number[] = w.hot, wait = new Array(22).fill(0), out = new Array(22).fill(0), spot = (l: any) => { const i = hot.indexOf(l.h.at.page); return i < 0 ? 21 : i }, names = [...hot.map(String), 'rest']; for (const l of r.tray) wait[spot(l)]++; for (const x of w.run) out[spot(x.l)]++;
      return [{ kind: 'bars', label: w.old ? `Waiting, by page. ${w.old} were shown an old copy` : 'Waiting, by page. Red: no runner is coming', v: wait, names, bad: wait.flatMap((n, i) => n && !out[i] ? [i] : []) },
      { kind: 'bars', label: 'Runners, by page. Red: too many for one page', v: out, names, bad: out.flatMap((n, i) => n > 3 && i < 21 ? [i] : []) },
      { kind: 'line', label: 'All runners. Over the line: slower', v: [...w.hist.slice(-59), w.run.length], limit: BRIDGE }];
    },
    hints: ['Watch the bridge at the moment when the copy of a popular page runs out. How many runners leave, and what are they all going to fetch?', 'Forty people ask for the same page within one trip. How many runners do they need between them? What should the other thirty-nine do?', 'Before you send a runner, check if one is already out for that page. If so, write the person on a waiting list for that page, and answer the whole list when the copy arrives. Then think about the runner who fell asleep. How long will that list wait?', 'copies = {}\nqueue = {}   # page -> people waiting for it\nsent = {}    # page -> when a runner last left for it\n# on "ask" with no good copy:\n#   put the person in queue[page]\n#   send a runner only if ...\n# on "back":\n#   keep the copy, forget sent[page]\n#   answer everyone in queue[page]'],
    card: { name: 'Cache stampede and single flight', plain: 'When a popular cached entry expires, everyone misses at the same moment and asks the slow store for the same thing. Let one request do the work and let the others wait for its answer.', work: 'The bridge behaves like a busy database: every extra query makes all the others slower. Go has a package called singleflight, nginx has proxy_cache_lock, and with Redis people use a short lock per key. The lock needs a time limit, because its owner can die. If slightly old data is allowed, you can also show the old copy while one request fetches the new one. Tonight it was not allowed.', practise: 'In Python, write get(key) around a slow function and call it from 100 threads at once. The slow function must run once', say: 'The one request that does the work dies. What happens to everyone who waits for it?', twist: 'A thousand different pages were copied in the same minute, so they all run out in the same minute. One runner per page does not help. What would you change when you store the copies?' },
    found: ['The page that everybody wanted is the list of what the valley owes. The last line says: nothing. People came back to read it twice.', 'One of the lost runners never reached the bridge. He fell asleep beside your own back door. "The stones are warm there," he said. "I put my head against the wall. The wall was counting."'],
  },
  {
    id: 'audit-night', boss: true, storm: .9, words: ['Settled', 'Wrong or late', 'In the tray'],
    title: 'Audit night', job: 'Pay every honest request the right sum, once', need: [1, .96, .96], sizes: ['50 requests, 8 pages', '1,300 requests, a growing ledger, lightning', '4,000 requests, everything'], par: 171, unit: 'trips to the archive', score: r => r.world.went,
    brief: ['The inspectors are here to check eleven years of accounts. Each request names a customer. Add up the coins on all receipts of that customer and pay exactly that sum, once.', 'The ledger says which receipts belong to whom, and it grows during the night. The coins are written on the receipts, and those are in the archive. A trip is slow, but it can carry CARRY receipts. Entries written less than 3,000 ticks before request.at may be missing from the sum. All older ones must be in it.', 'The contract is the one from the gate: in any stretch of time AT_ONCE requests, and one more for every EVERY ticks that the stretch lasts, judged by request.at. One inspector thinks that contracts are for other people. Turn away what is too much.', 'Lightning starts your program again from the first line. The requests you were holding fall back into the tray. What is written in stone stays.'],
    calls: [['is_open()', 'free', 'True while requests are still coming or not finished'], ['waiting()', '1 tick', 'How many requests are in the tray'], ['wait()', '1 tick', 'Sleep until the tray has a request'], ['take()', '2 ticks', 'Pick up the oldest request: .inspector, .customer, .at and .due'], ['pages()', '1 tick', 'How many pages the ledger has now. It grows'], ['read_page(n)', '20 ticks', 'A list of entries: .customer and .receipt'], ['archive(receipts)', '500 ticks a trip, 1 a receipt', 'Coins for a list of up to CARRY receipts, as a dict'], ['pay(request, coins)', '40 ticks', 'Hand over the coins and write that in stone, in one move'], ['is_paid(request)', '2 ticks', 'Is this request written in stone?'], ['finish(request)', '2 ticks', 'Take a paid request out of the tray'], ['turn_away(request)', '2 ticks', 'Refuse a request from an inspector who asks too much'], ['CARRY', 'free', 'Most receipts one trip can carry'], ['AT_ONCE', 'free', 'Requests allowed in any stretch, however short'], ['EVERY', 'free', 'One more request for each EVERY ticks of the stretch']],
    start: `# Reads the whole ledger for each request, then walks to the archive.\nwhile is_open():\n    wait()\n    request = take()\n    receipts = []\n    for n in range(pages()):\n        for entry in read_page(n):\n            if entry.customer == request.customer:\n                receipts.append(entry.receipt)\n    coins = archive(receipts)\n    pay(request, sum(coins.values()))\n    finish(request)\n`,
    setup(r, w) {
      const T = [40000, 100000, 240000][w], P0 = [8, 40, 80][w], P1 = [8, 70, 150][w], C = [30, 200, 600][w], insp = [3, 8, 24][w], names = shuffle(NAMES.slice(), r.rnd), cust = names.splice(0, C), book = new Map<string, [number, number][]>(), coin = new Map<number, number>(), ledger: Host[][] = [];
      let id = 1000; const deck = shuffle(cust.slice(), r.rnd); for (let p = 0; p < P1; p++) { const pg: Host[] = []; for (let i = 0; i < PAGE; i++) { const c = deck.pop() ?? cust[Math.floor(r.rnd() * C)], k = id += 1 + Math.floor(r.rnd() * 9), v = 1 + Math.floor(r.rnd() * 60); coin.set(k, v); if (!book.has(c)) book.set(c, []); book.get(c)!.push([p, v]); pg.push(new Host('entry', { customer: c, receipt: k })) } ledger.push(pg) }
      const grow = Array.from({ length: P1 - P0 }, () => Math.floor(r.rnd() * T)).sort((a, b) => a - b), who = new Map<string, any>(), all: [number, string][] = [];
      const add = (greedy: boolean, ts: number[]) => { const name = names.pop()!; who.set(name, { name, greedy, all: [] }); for (const t of ts) if (t < T) all.push([Math.round(t), name]) };
      for (let i = 0; i < insp; i++) add(false, polite(r, T, 10, 800, [9000, 16000, 31000][w], 6, 1));
      if (w) { const ts: number[] = []; for (let t = 0; t < T; t += 2 * r.rnd() * [0, 90, 70][w]) ts.push(t); add(true, ts) }
      all.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
      for (const [t, name] of all) { const c = who.get(name), l: any = r.letter(t, t + 20000, Math.floor(r.rnd() * 40), { inspector: name, customer: cust[Math.floor(r.rnd() * C)], at: t }); l.h.kind = 'request'; l.c = c; c.all.push(l) }
      r.dawn = T + 40000; r.world = { ledger, coin, book, grow, P0, who, read: new Array(P1).fill(-1), trips: [], went: 0, twice: 0, extra: 0, sum: 0, away: 0, bolts: Array.from({ length: [0, 3, 6][w] }, (_, i) => ({ t: Math.floor(T * (i + .3 + r.rnd() * .5) / [1, 3, 6][w]), pay: i % 3 !== 1 })) };
    },
    consts: r => ({ CARRY: 80, AT_ONCE: 10, EVERY: 800, }),
    api: r => {
      const w = r.world, upTo = (t: number) => { let n = 0; while (n < w.grow.length && w.grow[n] <= t) n++; return w.P0 + n }, bolt = (pay: boolean) => { if (w.bolts.length && r.vm.now >= w.bolts[0].t && w.bolts[0].pay === pay && r.left > 0) { w.bolts.shift(); r.strike() } };
      const act = (n: number) => r.spend(n);
      /** What the contract still allows at this request, in ticks earned. It counts the earlier requests that were paid or are in the player's hands. */
      const earned = (l: any) => { let have = 8000, last = 0; for (const x of l.c.all) { if (x === l) break; if (!x.paid && x.state !== 'hand') continue; have = Math.max(0, Math.min(8000, have + x.at - last) - 800); last = x.at } return Math.min(8000, have + l.at - last) };
      const hand = (h: Val, f: string) => { mine(r, h, f, 'a request'); return r.held(h, f) as any };
      return {
        pages: () => { act(1); return upTo(r.vm.now) },
        read_page: (_v, [n]) => { if (typeof n !== 'number') raise('TypeError', `read_page() needs a page number, not ${typeName(n ?? null)}`); const top = upTo(r.vm.now); if (n < 0 || n >= top) raise('ValueError', `there is no page ${n}. Pages go from 0 to ${top - 1}`); act(20); w.read[n] = r.vm.now; return new List(w.ledger[n].slice()) },
        archive: (vm, [x]) => {
          if (typeof x !== 'object' || x === null || x instanceof Host || x instanceof Flt) raise('TypeError', `archive() needs a list of receipt numbers, not ${typeName(x ?? null)}`); const a = vm.list(x); if (a.length > 80) raise('ValueError', `one trip carries up to 80 receipts, not ${a.length}`);
          const d = new Dict(); for (const k of a) { const v = w.coin.get(k); if (v === undefined) raise('ValueError', `there is no receipt ${vm.repr(k).slice(0, 40)}`); d.m.set(k, [k, v]) } act(500 + a.length); w.went++; keep(w.trips, a.length); r.emit('fetch', { n: a.length }); bolt(false); return d;
        },
        is_paid: (_v, [h]) => { const l = mine(r, h, 'is_paid', 'a request'); act(2); return !!l.paid },
        pay: (vm, [h, x]) => {
          const l = hand(h, 'pay'); if (typeof x !== 'number') raise('TypeError', `pay() needs a whole number of coins, not ${typeName(x ?? null)}`); act(40);
          if (l.paid) { w.twice++; r.blame(`request ${l.h.at.id} was already paid, and was paid again`); r.emit('pay', { road: l.road, late: true }) } else {
            const b = w.book.get(l.h.at.customer) ?? [], lo = upTo(l.at - 3000), hi = upTo(vm.now); let s = 0, ok = false, i = 0; for (let p = lo; p <= hi && !ok; p++) { while (i < b.length && b[i][0] < p) s += b[i++][1]; ok = s === x } if (earned(l) < 799 && ++w.extra > 20 * (r.strikes + 1)) r.blame(`${l.c.name} was far over the contract and was still paid`); l.paid = { ok, t: vm.now };
            if (!ok) { w.sum++; while (i < b.length && b[i][0] < hi) s += b[i++][1]; r.blame(`${l.h.at.customer} was paid ${x} coins and the ledger says ${s}`) } r.emit('pay', { road: l.road, late: !ok })
          } bolt(true); return null;
        },
        finish: (_v, [h]) => { const l = hand(h, 'finish'); if (!l.paid) raise('ValueError', 'that request is not paid yet'); act(2); if (l.paid.ok && l.paid.t > l.due) r.blame(`request ${l.h.at.id} was paid ${l.paid.t - l.due} ticks late`); settle(r, l, !l.paid.ok ? 'lost' : l.paid.t > l.due ? 'late' : 'good'); return null },
        turn_away: (_v, [h]) => { const l = hand(h, 'turn_away'); act(2); const c = l.c, bad = l.paid || !c.greedy || earned(l) >= 1600; if (bad) w.away++; if (bad) r.blame(l.paid ? `request ${l.h.at.id} was paid and then turned away` : `${c.name} was still inside the contract and was turned away`); settle(r, l, bad ? 'lost' : 'good'); return null },
      };
    },
    judge: r => { const w = r.world, kept = r.L.filter((l: any) => !l.c.greedy), n = kept.length, bad = kept.filter((l: any) => l.how !== 'good').length; return [bad > n * .04 && `${bad} of ${n} requests by inspectors who kept the rule went wrong or were late`, w.extra > 20 * (r.strikes + 1) && `${w.extra} requests over the contract were paid`, w.twice && `${w.twice} request${w.twice > 1 ? 's were' : ' was'} paid twice`].filter(Boolean).join(', ') },
    reboot: r => { r.world.read.fill(-1) },
    view: r => {
      const w = r.world, now = r.vm.now, v: number[] = [r.late, w.sum, w.away, w.extra, w.twice], n = w.P0 + w.grow.filter((t: number) => t <= now).length;
      return [{ kind: 'grid', label: 'Pages. Yellow: read now. Grey: not read yet', w: 25, v: w.read.map((t: number, i: number) => i >= n ? 0 : t < 0 ? 1 : now - t < 1200 ? 2 : 4) },
      { kind: 'bars', label: 'Receipts on each trip', v: w.trips.slice(-30), max: 80, limit: 80 },
      { kind: 'bars', label: `Mistakes. Tray: ${r.tray.length}, from one inspector: ${r.tray.filter((l: any) => l.c.greedy).length}`, v, names: ['too late', 'wrong sum', 'sent away', 'over contract', 'paid twice'], bad: v.flatMap((x, i) => x > (i === 3 ? 20 * (r.strikes + 1) : 0) ? [i] : []) }];
    },
    hints: ['Win Dusk with the simplest code. Then look at the board. The third picture counts your mistakes by kind. Which kind comes first?', 'You have met every part of this before. How often must you read a page that you have read already? How many receipts does each trip carry, and how many could it carry? Who fills the tray?', 'Order matters. Learn the new pages first. Then collect many requests, refuse the ones over the contract, make one trip for all of them, and pay them one by one. After lightning the first request in the tray may be one that you paid a moment ago. Your counts for the contract are gone too. The few extra requests that slip through then are forgiven.', '# At the top: an empty index, and how many pages it has read\n# In the loop:\n#   read only the pages that are new\n#   take requests until one trip is nearly full:\n#       already in stone?   finish it\n#       over the contract?  turn it away\n#       otherwise           remember it and its receipts\n#   one trip for all of them\n#   for each: pay, then finish'],
    card: { name: 'A crash-safe batch worker', plain: 'An index so you never search, batches so you rarely travel, a limit so one caller cannot take the whole night, and a durable mark so a restart never pays twice.', work: 'Billing runs, report generators and queue consumers have this shape. Two things are simpler here. Real systems save the index on disk, so a restart does not read everything again. And the payment and its mark can be one move only when both are in the same database.', practise: 'Tell it as a system design answer in five minutes: a payout service with one slow dependency, one noisy client, and workers that can die at any line', say: 'Bigger batches make fewer trips. What do they make worse, and what is lost when a big batch crashes in the middle?', twist: 'Your limiter forgets everything when lightning strikes, so the loud inspector gets a fresh start each time. Where would you keep its two numbers, and what would that cost?' },
    found: ['The inspectors leave at first light. Every coin is where it should be. They also found eleven payments in a second handwriting, all correct, all dated tomorrow. They did not know which form to use for that.', 'Ilse Quill, on the last page: "I compared the other hand with mine for a year. It makes fewer mistakes than I do, and when it is not sure it presses softly. I have stopped locking the ledger at night."', 'On the horizon nineteen lamps blink at the same moment. They are asking to join.'],
  },
];
