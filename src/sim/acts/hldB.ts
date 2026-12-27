import { Deque, Flt, Host, List, PSet, Range, Tuple, raise, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Letter, Night, Run } from '../run.ts';
import { NAMES, VILLAGES, shuffle, gap, int, method, num, py } from '../kit.ts';

const some = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const pick = <T,>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const word = (x: Val, what: string): string => typeof x === 'string' ? x : raise('TypeError', x === undefined ? `${what} is missing: nothing was given` : `${what} must be a text, not ${typeName(x)}`);
const whole = (n: number) => Math.round(n).toLocaleString('en');
/** Keeps the last n entries of a history for the board. */
const keep = (a: any[], x: any, n: number) => { a.push(x); if (a.length > n) a.shift() };

// ---- say-it-once ----
type Event1 = { what: string; alarm: boolean; due: number; people: string[]; heard: Map<string, number>; road: number };
type Post = { sent: Set<string>; name: string };
const WIRE = 200, RIDER = 1450, SILENCE = 6000;
/** Somebody hears a notice. The first time counts, the second time is the thing that must never happen. */
const hear = (r: Run, e: Event1, person: string, by: string) => {
  const w = r.world, n = (e.heard.get(person) ?? 0) + 1; e.heard.set(person, n);
  if (n > 1) { w.twice++; r.blame(`${person} heard about ${e.what} twice, the second time by ${by}`); r.emit('pay', { road: e.road, late: true }); return }
  const late = r.vm.now > e.due; if (late) { r.late++; r.blame(`${person} heard about ${e.what} ${whole((r.vm.now - e.due) / 10)} ms too late`) } else r.good++; r.emit('send', { road: e.road, late });
};
const carrier = (r: Run, name: 'wire' | 'rider') => {
  const w = r.world, p: Post = w[name], bolt = () => { if (r.rnd() < w.bolt) r.strike() };
  return new Host(name, {
    send: method('send(what, person, key=None)', (vm, [what, person, key]) => {
      const e: Event1 = w.events.get(word(what, 'what')) ?? raise('ValueError', `nothing called ${what} was reported`); if (!e.people.includes(word(person, 'person'))) raise('ValueError', `${person} is not on the list for ${what}. Use a name from report.people`);
      if (key !== undefined && key !== null && typeof key !== 'string') raise('TypeError', `key must be a text, not ${typeName(key)}`);
      const known = typeof key === 'string' && p.sent.has(key), out = name === 'wire' && w.down.some(([a, b]: number[]) => vm.now >= a && vm.now < b), dumb = name === 'wire' && (out || r.rnd() < w.deaf), rings = !dumb || r.rnd() < (out ? .3 : .5);
      r.spend(dumb ? SILENCE : name === 'wire' ? WIRE : RIDER);
      if (rings && !known) { w.coins += name === 'wire' ? 1 : 12; if (typeof key === 'string') p.sent.add(key); hear(r, e, person as string, name === 'wire' ? 'wire' : 'rider') }
      keep(w.log, [dumb ? '?' : name === 'wire' ? 'W' : 'R', rings && !known && e.heard.get(person as string)! > 1], 40); bolt();
      if (dumb) raise('TimeoutError', `the wire gave no answer for ${SILENCE / 10} ms. ${person} may have heard it, or not`); return true;
    }),
    heard: method('heard(key)', (_v, [key]) => { word(key, 'key'); r.spend(50); return p.sent.has(key as string) }),
  });
};
const sayItOnce: Night = {
  id: 'say-it-once', storm: .35, words: ['Heard once, in time', 'Late, twice or never', 'Still to be told'], bad: r => r.late + r.lost + r.world.twice,
  title: 'Say it once', job: 'Tell every person on the list, one time', need: [1, .95, .92], sizes: ['12 reports, a quiet night', '110 reports, doubles and lightning', '330 reports, and the wire goes down'], par: 3822,
  brief: [
    'Isolde points at an empty wall. "How many have to hear it?" she asks, "and how many times?" Tonight watchers send in reports. Every person in report.people must hear about report.what one time: an alarm within 10 seconds, news within 2 minutes. 10 ticks are 1 millisecond.',
    'Two watchers often see the same thing, so two reports can have different ids and the same report.what. Lightning starts your program again from its first line, with every variable gone. Only the stone book stays. book.enter(report, notes) enters the report and writes your notes in one move, and lightning cannot get between them.',
    'The wire is quick and costs 1 coin. It can go down for a while, and sometimes it gives no answer: the person may have heard it, or not. The rider always arrives, but takes seven times as long and costs 12 coins. Neither delivers the same key twice, but they do not talk to each other.',
  ],
  calls: [
    ['is_open()', 'free', 'True while somebody still has to be told'], ['clock()', 'free', 'The time now, in ticks. 10 ticks are 1 ms'],
    ['wait(ticks=None)', '1 tick', 'Sleep until a report is waiting, or until this many ticks have passed'],
    ['next_report()', '10 ticks', 'Look at the oldest report not yet entered: .id, .what, .people, .alarm, .due. None if there is none'],
    ['book.enter(report, notes)', '100 ticks', 'Enter the report and write a list of notes, in one move. A note is a tuple you design, and its first item is its key, a text. A key that is already in the book is skipped. Returns the list of notes that were new'],
    ['book.open()', '1 tick a note', 'A list of all notes not closed yet, oldest first'], ['book.close(key)', '20 ticks', 'Cross out a note'],
    ['wire.send(what, person, key=None)', '200 ticks', 'Tell one person. TimeoutError after 6,000 ticks if there is no answer'], ['wire.heard(key)', '50 ticks', 'Ask the logbook of the wire: did it deliver this key? The logbook always works'],
    ['rider.send(what, person, key=None)', '1,450 ticks', 'Tell one person. Always arrives'], ['rider.heard(key)', '50 ticks', 'Ask the logbook of the rider'],
  ],
  start: `# Tells everybody on the list, then enters the report.\nwhile is_open():\n    wait()\n    report = next_report()\n    for person in report.people:\n        wire.send(report.what, person)\n    book.enter(report, [])\n`,
  unit: 'coins', score: r => Math.round(r.world.coins),
  setup(r, w) {
    const n = [12, 90, 260][w], g = [9000, 4200, 4200][w], folk = shuffle(NAMES.slice(), r.rnd).slice(0, 300), W = r.world; Object.assign(W, { events: new Map(), wire: { sent: new Set(), name: 'wire' }, rider: { sent: new Set(), name: 'rider' }, book: new Map(), keys: new Set(), entered: new Set(), coins: 0, twice: 0, log: [], bolt: [0, .012, .022][w], deaf: [0, .012, .012][w], down: [] });
    let t = 0, notes = 0; for (let i = 0; i < n; i++) {
      // The market puts out a lot of news at once, and alarms do not wait for it.
      const rush = w > 0 && i % 60 > 38 && i % 60 < 56, alarm = r.rnd() < (rush ? .1 : .27), what = pick(r, alarm ? ['fire', 'flood', 'ice', 'smoke', 'bridge'] : ['market', 'choir', 'ferry', 'bread', 'lost-hat']) + '-' + (i + 1), people = shuffle(folk.slice(), r.rnd).slice(0, some(r, rush ? 6 : 2, 8));
      if (w === 2 && (i === 62 || i === 183)) W.down.push([t, t + 330000]); // the wire goes down when it is quiet, and comes back in the rush
      const e: Event1 = { what, alarm, people, due: t + (alarm ? 100000 : 1200000), heard: new Map(), road: some(r, 0, 39) }; W.events.set(what, e); notes += people.length;
      const say = (at: number) => { const l = r.letter(at, e.due, e.road, { what, people: new Tuple(people), alarm }, 'report'); l.h.at.id = 'r' + r.L.length };
      say(t); if (w && r.rnd() < .3) say(t + some(r, 200, 9000)); t += 1 + gap(r, rush ? 500 : g);
    }
    r.total = notes; r.dawn = t + 1500000;
  },
  consts: r => ({
    wire: carrier(r, 'wire'), rider: carrier(r, 'rider'),
    book: new Host('book', {
      enter: method('enter(report, notes)', (vm, [h, notes]) => {
        const w = r.world, l = r.byHost.get(h as Host); if (!l) return raise('TypeError', `enter() needs a report, not ${h === null ? 'None' : typeName(h)}`); if (l.state === 'gone') raise('ValueError', `report ${l.h.at.id} is already entered`);
        if (!(notes instanceof List)) return raise('TypeError', `notes must be a list, not ${typeName(notes)}. An empty list is fine`);
        for (const x of notes.a) { if (!(x instanceof Tuple) || !x.a.length || x.a.length > 8) return raise('TypeError', 'each note must be a tuple of 1 to 8 items, with the key first'); if (typeof x.a[0] !== 'string') raise('TypeError', `the first item of a note is its key and must be a text, not ${typeName(x.a[0])}`) }
        r.spend(100); l.state = 'gone'; r.tray.splice(r.tray.indexOf(l), 1); const fresh = notes.a.filter((x: Val) => { const k = (x as Tuple).a[0] as string; if (w.keys.has(k)) return false; w.keys.add(k); w.book.set(k, x); return true }); r.emit('back', { n: 1 }); if (r.rnd() < w.bolt) r.strike(); return new List(fresh);
      }),
      open: method('open()', () => { r.spend(r.world.book.size); return new List([...r.world.book.values()]) }),
      close: method('close(key)', (_v, [k]) => { word(k, 'key'); r.spend(20); if (!r.world.book.delete(k)) raise('ValueError', r.world.keys.has(k) ? `the note ${k} is already closed` : `there is no note with the key ${k}`); if (r.rnd() < r.world.bolt) r.strike(); return null }),
    }),
  }),
  api: r => ({
    clock: vm => vm.now,
    next_report: () => { r.spend(10); return r.tray[0]?.h ?? null },
    wait: (vm, [t]) => {
      const max = t === undefined || t === null ? Infinity : Math.max(0, num(t, 'ticks')); r.spend(1); if (r.tray.length) return null; const next = r.nextL < r.L.length ? r.L[r.nextL].at - vm.now : Infinity;
      if (next === Infinity && max === Infinity) { for (const e of r.world.events.values()) for (const p of e.people) if (!e.heard.has(p)) { r.lost++; r.blame(`${p} never heard about ${e.what}`); r.emit('lost', { road: e.road }) } return null }
      const d = Math.ceil(Math.max(0, Math.min(next, max, 1e8))); r.waited += d; vm.sleep(d); return null;
    },
  }),
  judge: r => [r.world.twice && `${r.world.twice} ${r.world.twice === 1 ? 'person' : 'people'} heard the same thing twice`].filter(Boolean).join(''),
  view: r => {
    const w = r.world, open: Tuple[] = []; for (const x of w.book.values()) { open.push(x); if (open.length >= 40) break } const e = open.map(x => x.a.map(v => typeof v === 'string' ? w.events.get(v) : undefined).find(Boolean)); const down = w.down.some(([a, b]: number[]) => r.vm.now >= a && r.vm.now < b);
    return [
      { kind: 'cells', label: `Notes open in the stone book: ${w.book.size}`, v: e.map((x: any) => x ? x.what.split('-')[0] : '?'), mark: e.flatMap((x: any, i) => x?.alarm ? [i] : []), bad: e.flatMap((x: any, i) => x && r.vm.now > x.due ? [i] : []) },
      { kind: 'cells', label: `Last sends: W wire, R rider, ? no answer. ${down ? 'The wire is quiet' : 'The wire hums'}`, v: w.log.map((x: any) => x[0]), mark: w.log.flatMap((x: any, i: number) => x[0] === '?' ? [i] : []), bad: w.log.flatMap((x: any, i: number) => x[1] ? [i] : []) },
      { kind: 'bars', label: `How people heard it. Coins so far: ${whole(w.coins)}`, v: [r.good, r.late, w.twice], names: [`in time ${whole(r.good)}`, `too late ${whole(r.late)}`, `twice ${whole(w.twice)}`], bad: [1, 2] },
    ];
  },
  hints: [
    'Read what the first red mark says: twice, late or never? Each has a different cause. Twice at the first lightning means your program told half a list, forgot it, and began again.',
    'What must be written in stone, and in the same move as what, so that no moment exists where a report is entered but somebody on its list is forgotten? And when two watchers report one fire, what text would be the same in both?',
    'Write one note for each person, with a key made of report.what and the name. Enter all reports first, then work from the open notes, alarms before news. When the wire gives no answer, look in its logbook before you send the rider. Then leave the wire alone for a while: alarms go by rider, news can wait.',
    '# At the top: put book.open() back into two queues.\n#   These may have been sent just before the lightning. Ask both logbooks.\n# In the loop:\n#   a report waiting?  notes = [(f\'{report.what}/{p}\', ...) for p in report.people]\n#                      queue only what book.enter(report, notes) returns\n#   else an alarm?     tell it\n#   else news?         tell it, if the wire is not resting\n# To tell a note:\n#   try the wire with the key, then book.close(key)\n#   except TimeoutError: rest the wire, put the note back, and next time ...',
  ],
  card: {
    name: 'Transactional outbox, with keys, priorities and a fallback',
    plain: 'Write what happened and the messages it needs in one transaction. A loop sends them later, each with a key, so sending again does no harm.',
    work: 'Order mails, push alerts, text messages and anything that writes to a database and then calls another company. Resting a carrier that does not answer is called a circuit breaker. Two things are kinder here than at work: the logbook always answers, and a message is never still on its way when you look.',
    practise: 'In Postgres: insert an order and a row in an outbox table in one transaction. Then write a small loop that reads open rows with FOR UPDATE SKIP LOCKED and sends them. Kill it in the middle and count.',
    say: 'Your provider timed out. When is it safe to send the same message through a second provider?',
    twist: 'The logbook of the wire is down too. For a fire alarm, is twice or never the worse mistake? And for a bill?',
  },
  found: [
    'In Brack a bell rings one time. People stop, listen, and walk to higher ground.',
    'In the wire room the kettle is full, and no one has worked here for years. On the wall, under the dust, somebody has drawn a lamp with two flames.',
  ],
};

// ---- long-parcel ----
type Parcel = { h: Host; c: number[]; s: number[]; first: string };
const TRIP = 200, BLOCK = 20, HANGUP = 300;
/** A block's mark depends only on what is inside it, so the same page always gets the same mark. */
const markOf = (c: number) => (Math.imul(c, 0x9E3779B1) >>> 0).toString(16).padStart(8, '0');
const longParcel: Night = {
  id: 'long-parcel', place: 'network', storm: .3, words: ['Whole and in time', 'Late or spoiled', 'Still to send'],
  title: 'The long parcel', job: 'Get huge parcels over a line that drops', need: [1, .95, .95], sizes: ['8 parcels of 4 to 12 blocks', '40 parcels, up to 200 blocks', '90 parcels, up to 900 blocks'], par: 614271,
  brief: [
    'Isolde sends atlases to the far office. "How many megabytes?" she asks. "And how many before the line drops?" An atlas is cut into blocks of 1 MB. One tick is 1 millisecond.',
    'You put blocks into a crate and send the crate. If the line drops on the way, you get a ConnectionError and nothing in that crate arrives. The weather on the line changes through the night. Lightning can start your program again from its first line. The far office keeps every block it has.',
    'mark(parcel, i) is a short text worked out from what is inside block i. The same content has the same mark, in every parcel. The far office works out marks itself, so a block that was damaged on the way is kept there under some other mark. When all blocks are there, finish(parcel, marks) puts them together. Many atlases are last week\'s atlas with a few new pages.',
  ],
  calls: [
    ['is_open()', 'free', 'True while parcels are still coming or waiting'], ['wait()', '1 tick', 'Sleep until there is a parcel'], ['take()', '2 ticks', 'Pick up the oldest parcel: .name, .blocks (how many), .due'],
    ['mark(parcel, i)', '2 ticks', 'The mark of block i, worked out on this side'], ['missing(marks)', '200 ticks', 'One trip. Give a list of marks, get back a list of those the far office does not have'],
    ['send(parcel, blocks)', '200 ticks, and 20 a block', 'Send one crate. blocks is a list of block numbers. ConnectionError if the line drops, and 300 ticks more to call again'],
    ['finish(parcel, marks)', '200 ticks', 'The far office puts the blocks with these marks together. ValueError if it does not have one'], ['clock()', 'free', 'The time now, in ticks'],
  ],
  start: `# One parcel, one crate. If the line drops, try again.\nwhile is_open():\n    wait()\n    parcel = take()\n    marks = [mark(parcel, i) for i in range(parcel.blocks)]\n    while True:\n        try:\n            send(parcel, range(parcel.blocks))\n            break\n        except ConnectionError as problem:\n            print(parcel.name, problem)\n    finish(parcel, marks)\n`,
  unit: 'ms on the line', score: r => r.world.line,
  setup(r, w) {
    const n = [8, 40, 90][w], g = [2500, 4500, 15500][w], [lo, hi] = [[4, 12], [20, 200], [40, 900]][w]; const fresh = shuffle(Array.from({ length: 20 }, (_, i) => i < 13), r.rnd), sizes = shuffle(Array.from({ length: 10 }, (_, i) => i / 9), r.rnd); let id = 1 + some(r, 0, 1e6), t = 0; const old: { name: string; c: number[]; week: number }[] = [], W = r.world;
    Object.assign(W, { far: new Set<string>(), real: new Map<Host, Parcel>(), line: 0, crates: [], held: 0, cur: null, bolt: [0, .01, .008][w], harm: [0, .002, .002][w], sky: [] });
    for (let i = 0; i < n; i++) {
      let c: number[], name: string; const again = w > 0 && i > 2 && fresh[i % 20] ? pick(r, old.slice(-6)) : null;
      if (again) { c = again.c.slice(); for (let k = Math.max(1, Math.round(c.length * (.03 + r.rnd() * .09))); k > 0;) { const at = some(r, 0, c.length - 1), run = Math.min(k, some(r, 1, 5), c.length - at); for (let j = 0; j < run; j++) c[at + j] = id++; k -= run } again.c = c; again.week++; name = `${again.name}, week ${again.week}` }
      else { const size = Math.round(lo * (hi / lo) ** sizes[old.length % 10]); c = Array.from({ length: size }, () => id++); const a = { name: VILLAGES[i % 40], c, week: 1 }; old.push(a); name = a.name + ', week 1' }
      const l = r.letter(t, t + [20000, 40000, 80000][w] + c.length * 100, some(r, 0, 39), { name, blocks: c.length }, 'parcel'); W.real.set(l.h, { h: l.h, c, s: c.map(() => 0), first: name }); t += 1 + gap(r, g);
    }
    // How long the line holds on average, in ms: calm, windy, wild. The weather turns every half minute or so.
    const M = [[30000], [30000, 5000, 900], [30000, 1300, 600, 1300]][w]; let k = 0, turn = 1; for (let at = 0; at < t * 3 + 400000; at += some(r, 20000, 40000)) { W.sky.push([at, M[k % M.length]]); if (k % M.length === 2) turn = r.rnd() < .5 ? 1 : 3; k += turn }
    r.dawn = t * 2 + 300000;
  },
  api: r => {
    const parcel = (h: Val, f: string): [Letter, Parcel] => { const l = r.held(h, f), p = r.world.real.get(l.h); r.world.cur = p; return [l, p] };
    const marks = (x: Val): string[] => { const a: Val[] = x instanceof List || x instanceof Tuple ? x.a : raise('TypeError', x === undefined ? 'marks is missing: nothing was given' : `marks must be a list of marks, not ${typeName(x)}`); return a.map(m => word(m, 'each mark')) };
    /** When the line will drop if we start talking now. */
    const holds = (t0: number) => { let e = -Math.log(1 - r.rnd()), t = t0; const s = r.world.sky; let i = s.findLastIndex((x: number[]) => x[0] <= t0); for (; i < s.length; i++) { const end = s[i + 1]?.[0] ?? Infinity, use = (end - t) / s[i][1]; if (e <= use) return t + e * s[i][1]; e -= use; t = end } return Infinity };
    return {
      clock: vm => vm.now,
      mark: (_v, [h, i]) => { const [, p] = parcel(h, 'mark'), n = int(i, 'i', 0, p.c.length - 1); r.spend(2); return markOf(p.c[n]) },
      missing: (_v, [x]) => { const a = marks(x); r.spend(TRIP); r.world.line += TRIP; return new List(a.filter(m => !r.world.far.has(m))) },
      send: (vm, [h, x]) => {
        const [, p] = parcel(h, 'send'), w = r.world, a: any = x instanceof Range ? Array.from({ length: Math.min(x.n, 10000) }, (_, i) => x.s + x.st * i) : x instanceof List || x instanceof Tuple || x instanceof Deque ? x.a : x instanceof PSet ? [...x.m.values()] : null; if (!Array.isArray(a)) return raise('TypeError', x === undefined ? 'blocks is missing: nothing was given' : `blocks must be a list of block numbers, not ${typeName(x)}`); if (!a.length) raise('ValueError', 'the crate is empty. Put at least one block in it'); if (a.length > p.c.length) raise('ValueError', `this parcel has only ${p.c.length} blocks, but the crate has ${x instanceof Range ? x.n : a.length}`); for (const i of a) int(i, 'each block number', 0, p.c.length - 1);
        const time = TRIP + BLOCK * a.length, cut = holds(vm.now) - vm.now, drop = cut < time; p.s = p.s.map(v => v === 2 || v === 3 ? 0 : v);
        if (drop) { const used = Math.ceil(cut) + HANGUP; w.held = cut; for (const i of a) if (p.s[i] !== 1 && p.s[i] !== 4) p.s[i] = 3; keep(w.crates, [a.length, true], 40); w.line += used; r.emit('knock'); r.spend(used); raise('ConnectionError', `the line dropped after ${whole(cut)} ms. The crate of ${a.length} block${a.length === 1 ? '' : 's'} did not arrive`) }
        for (const i of a) { const bad = r.rnd() < w.harm; w.far.add(bad ? 'x' + r.rnd() : markOf(p.c[i])); p.s[i] = bad && p.s[i] !== 4 ? 3 : 4 } keep(w.crates, [a.length, false], 40); w.line += time; r.emit('pay', { road: 0 }); r.spend(time); if (r.rnd() < w.bolt) r.strike(); return null;
      },
      finish: (_v, [h, x]) => {
        const [l, p] = parcel(h, 'finish'), a = marks(x); r.spend(TRIP); r.world.line += TRIP; const i = a.findIndex(m => !r.world.far.has(m)); if (i >= 0) raise('ValueError', `the far office has no block with the mark ${a[i]} (number ${i}). It never arrived, or it was damaged on the way`);
        if (a.length === p.c.length && a.every((m, k) => m === markOf(p.c[k]))) { if (r.vm.now > l.due) r.blame(`the atlas ${p.first} was ${whole((r.vm.now - l.due) / 1000)} seconds late`); r.deliver(l, l.road) } else { l.state = 'gone'; r.lost++; r.blame(`the atlas ${p.first} was put together from the wrong list of marks`); r.emit('lost', { road: l.road }) } return null;
      },
    };
  },
  view: r => {
    const w = r.world, p: Parcel | null = w.cur, wait = r.tray.slice(0, 20);
    return [
      { kind: 'grid', label: p ? `${p.first}: ${p.c.length} blocks. Empty: not at the far office yet. Red: dropped or damaged` : 'No parcel yet', w: 40, v: p ? p.c.map((c, i) => p.s[i] || (w.far.has(markOf(c)) ? 1 : 0)) : [0] },
      { kind: 'bars', label: `Blocks in the last 40 crates, red if the line dropped${w.held ? `. The last time it held for ${whole(w.held)} ms. Blocks that fit into that time: ${Math.max(0, Math.floor((w.held - TRIP) / BLOCK))}` : ''}`, v: w.crates.map((x: any) => x[0]), bad: w.crates.flatMap((x: any, i: number) => x[1] ? [i] : []) },
      { kind: 'bars', label: `Parcels waiting: ${r.tray.length}`, v: wait.map(l => l.h.at.blocks as number), bad: wait.flatMap((l, i) => r.vm.now > l.due ? [i] : []) },
    ];
  },
  hints: [
    'Look at the red bars. A crate that takes longer than the line holds will never arrive, however often you try. And after each drop you start from block 0.',
    'A tiny crate nearly always arrives, but every trip costs 200 ms before the first block moves. What size sits between the two, and how could your program notice that the weather has changed? Who knows for certain which blocks are already over there?',
    'Do not remember what you sent. Ask. missing(marks) is one trip for the whole list, and it answers three questions at once: what never arrived, what was damaged, and what was there since last week. Send only those, in crates that grow while the line holds and shrink when it drops.',
    'marks = [mark(parcel, i) for i in range(parcel.blocks)]\nwhere = {m: i for i, m in enumerate(marks)}\nwhile True:\n    need = missing(marks)\n    if not need:\n        break\n    # walk through need, one crate at a time\n    #   try: send the block numbers of the next few marks\n    #   except ConnectionError: ...\nfinish(parcel, marks)',
  ],
  card: {
    name: 'Chunked, resumable upload with content hashes',
    plain: 'Cut the file in pieces, name each piece by a hash of its content, and ask the other side what is missing. Then a drop, a crash and an old copy are all the same case.',
    work: 'S3 multipart upload, Docker image layers, Git objects, rsync and file sync tools. Many use one fixed piece size of some megabytes, which is good enough on most lines. Here the marks are never the same by accident. At work a long hash such as SHA-256 gives you that.',
    practise: 'Cut a 200 MB file with split -b 8M, write a sha256sum list, and make a small Python uploader that copies only missing pieces. Stop it with Ctrl+C halfway and start it again.',
    say: 'A user uploads a 10 GB video from a train. What does your server store, what does the client remember, and who decides that the upload is complete?',
    twist: 'Somebody adds one page at the very front, so every block moves by a little and every mark changes. How could you choose where to cut so that most marks stay the same?',
  },
  found: [
    'The last page arrives before the rain does. The far office reads the marks back, and Isolde ticks each one twice.',
    'Halfway along the line there is an old break, joined by hand, very neat. Beside it somebody scratched a lamp with two flames. "How many years has that held?" asks Isolde. The dust says eleven.',
  ],
};

// ---- who-is-here ----
type Stay = { hall: number; a: number; b: number };
type Folk = { name: string; road: number; stays: Stay[]; i: number; glow: number; s: number };
type Said = { h: Host; talk: string; n: number; people: Folk[]; born: number; ok: number; read: Set<Folk> };
const SEC = 10000, SILENT = 1000;
const whoIsHere: Night = {
  id: 'who-is-here', place: 'network', words: ['Read in order, in time', 'Late, or in the wrong order', 'Still to be read'], bad: r => r.late + r.lost + r.world.twice,
  title: 'Who is here', job: 'Show every message at the right window, in the right order', need: [1, .98, .99], sizes: ['8 people, 2 halls, a calm line', '60 people, 5 halls, people come and go', '300 people, 12 halls'], par: 96397,
  brief: [
    'Isolde has opened talking halls. People stand at a window and talk with friends in other halls, and every message passes through your program. "How many of them are still standing there?" she asks. Nobody knows. 10 ticks are 1 millisecond.',
    'next_event() gives a message or a heartbeat. Everybody in message.people must read it, the writer too. Each person must read a talk in the order of message.n (1, 2, 3 and so on in each talk), each message once, within 3 seconds. Some messages come before the one in front of them. A few never come, but ask_again(talk, n) finds them.',
    'While somebody stands at a window, the hall writes a heartbeat every 10 seconds: .person, .hall, and .at, the time it was written. A few are lost, and some arrive long after they were written. A new one comes at once when somebody arrives at a window. Nobody says goodbye. A person who comes back wants everything they missed within 8 seconds.',
  ],
  calls: [
    ['is_open()', 'free', 'True while somebody still has something to read'], ['clock()', 'free', 'The time now, in ticks. 10 ticks are 1 ms'], ['HALLS', 'free', 'How many halls there are. They count from 0'],
    ['wait(ticks=None)', '1 tick', 'Sleep until there is an event, or until this many ticks have passed'],
    ['next_event()', '2 ticks', 'The next event, or None. event.kind is "message" or "heartbeat"'],
    ['show(person, hall, message)', '40 ticks, or 1,000 without an answer', 'Show a message at the window of this person in this hall. True if they read it. False if nobody answers'],
    ['ask_again(talk, n)', '500 ticks', 'Get message n of a talk from its history. None if it is not written yet'],
  ],
  start: `# Shows each message at once. Tries every hall until the person answers.\nwhile is_open():\n    wait()\n    event = next_event()\n    if event.kind == 'message':\n        for person in event.people:\n            for hall in range(HALLS):\n                if show(person, hall, event):\n                    break\n`,
  unit: 'ms of work', score: r => Math.round((r.vm.now - r.waited) / 10),
  setup(r, w) {
    const halls = [2, 5, 12][w], n = [30, 420, 2200][w], end = [60, 150, 300][w] * SEC, W = r.world, late = (p: number, most: number) => r.rnd() < p ? Math.floor(r.rnd() * most) : some(r, 100, 900);
    const folk: Folk[] = shuffle(NAMES.slice(), r.rnd).slice(0, [8, 60, 300][w]).map((name: string, i) => {
      const stays: Stay[] = []; let t = 0; if (w && r.rnd() < .3) t = some(r, 5, 60) * SEC;
      for (; ;) { const b = w ? t + some(r, 25, 90) * SEC : Infinity; stays.push({ hall: some(r, 0, halls - 1), a: t, b }); if (b >= end) { stays.at(-1)!.b = Infinity; break } t = b + (r.rnd() < .7 ? 0 : some(r, 20, 120) * SEC); if (t > end) t = end + some(r, 2, 60) * SEC }
      return { name, road: i % 40, stays, i: 0, glow: -1e9, s: 0 };
    });
    const q: [number, Host][] = [];
    for (const p of folk) for (const s of p.stays) for (let t = s.a, k = 0; t < Math.min(s.b, end + 75 * SEC); t += 10 * SEC, k++) if (!k || r.rnd() > .03) q.push([t + (k ? late(w ? .25 : 0, 25 * SEC) : some(r, 100, 900)), new Host('heartbeat', { kind: 'heartbeat', person: p.name, hall: s.hall, at: t })]);
    const talks = Array.from({ length: [3, 24, 130][w] }, (_, i) => ({ name: 'talk-' + (i + 1), n: 0, people: shuffle(folk.slice(), r.rnd).slice(0, some(r, 3, w ? 8 : 4)) as Folk[], got: [] as [Said, number][] })), said = new Map<Host, Said>(), log = new Map<string, Said>(); let total = 0;
    for (let i = 0; i < n; i++) {
      const u = r.rnd(), k = talks[Math.floor(u * u * talks.length)], t = 2 * SEC + Math.floor((end - 2 * SEC) * i / n), who = pick(r, k.people); k.n++; const people = k.people; total += people.length;
      const m: Said = { h: new Host('message', { kind: 'message', talk: k.name, n: k.n, by: who.name, people: new Tuple(people.map(p => p.name)) }), talk: k.name, n: k.n, people, born: t, ok: 0, read: new Set() }; said.set(m.h, m); log.set(k.name + '/' + k.n, m); k.got.push([m, w && r.rnd() < .015 ? -1 : t + late(w ? .14 : 0, 3 * SEC)]);
    }
    // A message can be read once it and all before it could be known. A lost one can be missed as soon as a later one is here.
    for (const k of talks) { const last = k.got.at(-1); if (last && last[1] < 0) last[1] = end; let next = Infinity; for (let i = k.got.length - 1; i >= 0; i--) { const [m, at] = k.got[i]; if (at < 0) m.ok = next + 2 * SEC; else { m.ok = at; next = Math.min(next, at); q.push([at, m.h]) } } let top = 0; for (const [m] of k.got) m.ok = top = Math.max(top, m.ok) }
    q.sort((a, b) => a[0] - b[0]); r.total = total; const loud = talks.reduce((a, b) => b.n > a.n ? b : a);
    Object.assign(W, { halls, folk, byName: new Map(folk.map(p => [p.name, p])), q, qi: 0, qn: 0, said, log, last: new Map<string, number>(), twice: 0, silent: 0, back: [], loud, eye: loud.people[0], strip: [] }); r.dawn = end + 160 * SEC;
  },
  consts: r => ({ HALLS: r.world.halls }),
  api: r => {
    const w = r.world, here = (p: Folk): Stay | undefined => { while (p.i < p.stays.length && p.stays[p.i].b <= r.vm.now) p.i++; const s = p.stays[p.i]; return s && s.a <= r.vm.now ? s : undefined };
    return {
      clock: vm => vm.now,
      wait: (vm, [t]) => { const max = t === undefined || t === null ? Infinity : Math.max(0, num(t, 'ticks')); r.spend(1); const d = Math.ceil(Math.min((w.q[w.qi]?.[0] ?? Infinity) - vm.now, max, 1e8)); if (d > 0) { r.waited += d; vm.sleep(d) } return null },
      next_event: vm => { r.spend(2); const e = w.q[w.qi]; if (!e || e[0] > vm.now) return null; w.qi++; if (w.qi % 40 === 0) { while (w.qn < w.q.length && w.q[w.qn][0] <= vm.now) w.qn++; keep(w.back, w.qn - w.qi, 60) } return e[1] },
      ask_again: (_v, [talk, n]) => { word(talk, 'talk'); int(n, 'n', 1); r.spend(500); if (!w.log.has(talk + '/1')) raise('ValueError', `there is no talk called ${talk}`); const m = w.log.get(talk + '/' + n); return m && m.born <= r.vm.now ? m.h : null },
      show: (vm, [name, hall, h]) => {
        const p: Folk = w.byName.get(word(name, 'person')) ?? raise('ValueError', `nobody is called ${name}`); int(hall, 'hall', 0, w.halls - 1); const m: Said = w.said.get(h) ?? raise('TypeError', `show() needs a message, not ${h === null ? 'None' : typeName(h)}`); if (!m.people.includes(p)) raise('ValueError', `${name} is not in the list of people for this message`);
        const s = here(p); if (s?.hall !== hall) { p.glow = vm.now; p.s = 3; w.silent++; r.spend(SILENT); return false } r.spend(40); p.glow = vm.now; p.s = 4; const key = m.talk + ' ' + p.name, last = w.last.get(key) ?? 0; const road = p.road;
        if (m.read.has(p)) { w.twice++; p.s = 3; r.blame(`${name} had to read message ${m.n} of ${m.talk} twice`); return true } m.read.add(p); w.last.set(key, Math.max(last, m.n)); const wrong = m.n !== last + 1; if (m.talk === w.loud.name && p === w.eye) keep(w.strip, [m.n, wrong], 30);
        if (wrong) { r.lost++; p.s = 3; r.blame(`${name} read message ${m.n} of ${m.talk} ${m.n > last ? `before message ${last + 1}` : `after message ${last}`}`); r.emit('lost', { road }); return true }
        const due = Math.max(m.ok + 3 * SEC, s!.a + 8 * SEC), slow = vm.now > due; if (slow) { r.late++; r.blame(`${name} read message ${m.n} of ${m.talk} ${((vm.now - due) / SEC).toFixed(1)} seconds too late`) } else r.good++; r.emit('send', { road, late: slow }); return true;
      },
    };
  },
  judge: r => r.world.twice > r.total * .002 ? `${r.world.twice} messages were shown to the same person twice` : '',
  view: r => {
    const w = r.world, now = r.vm.now, due: Said | undefined = w.log.get(`${w.loud.name}/${(w.last.get(`${w.loud.name} ${w.eye.name}`) ?? 0) + 1}`), at = (p: Folk) => p.stays.some(s => s.a <= now && now < s.b);
    return [
      { kind: 'cells', label: `What ${w.eye.name} reads in ${w.loud.name}${due && due.born <= now ? `. Number ${due.n} was written ${whole((now - due.born) / SEC)} seconds ago` : ''}${at(w.eye) ? '' : '. Nobody is at the window now'}`, v: w.strip.map((x: any) => x[0]), bad: w.strip.flatMap((x: any, i: number) => x[1] ? [i] : []) },
      { kind: 'grid', label: `One square for each person: empty is away, red is a wrong window or a wrong order. No answer so far: ${whole(w.silent)}`, w: w.folk.length > 100 ? 30 : w.folk.length > 10 ? 15 : 4, v: w.folk.map((p: Folk) => now - p.glow < 2 * SEC ? p.s : at(p) ? 1 : 0) },
      { kind: 'line', label: 'Events waiting for you', v: w.back },
    ];
  },
  hints: [
    'Look at the row of numbers at one window. Red means it came in the wrong order. Then look at how many calls had no answer: each one makes everybody else wait 100 ms.',
    'Message 5 is here and message 4 is not. Which people must wait, and which talks can go on? And when a window does not answer, what will tell you that it is worth trying again?',
    'For each talk, keep the next number you expect and hold back what comes too early. For each person, keep a queue of what they have not read, and the newest heartbeat by .at, not by arrival. Send from the queue only while the person is here. When no window answers, stop until a newer heartbeat. If a gap stays open for a second, ask again.',
    'def flush(person):\n    # while the queue is not empty and the last heartbeat is fresh:\n    #     show the first message\n    #     read it?  take it out of the queue\n    #     no answer?  mark the person as gone and stop\n\ndef accept(message):\n    early[(message.talk, message.n)] = message\n    while (talk, next_n[talk]) in early:\n        # put it in the queue of each person, flush, count up\n    # still a gap?  remember when to ask again\n\n# heartbeat: only if event.at is newer than what you know',
  ],
  card: {
    name: 'Sequence numbers, a routing table and heartbeats',
    plain: 'Order is kept inside one conversation by numbers, not by arrival. Where somebody is, and whether they are there, is only a guess that grows old, so it needs a time on it.',
    work: 'Chat servers, game servers, delivery tracking and phones that lose signal. TCP keeps order inside one connection only. After a reconnect, or across two servers, you need your own numbers. In the game one program does it all. Real systems divide the talks over many servers, and the order still holds because it is only promised inside a talk. Here you always learn if somebody read a message. A real answer can get lost too, so the window must know the numbers and skip what it already has.',
    practise: 'LeetCode 1656 Design an Ordered Stream, 359 Logger Rate Limiter. Then build a chat with two browser tabs and a WebSocket, turn off the network in one tab, and make it catch up.',
    say: 'How do you show that somebody is online, for ten million people, without a database write for each heartbeat?',
    twist: 'One talk has 100,000 people in it. Would you still keep a queue for each person?',
  },
  found: [
    'At window 3 an old man reads forty messages in a row, and laughs at the right places.',
    'Isolde counts the people at the windows: 300. Then she counts the chairs: 301. "The last one always stands a little away from the table," she says. "As if somebody has just gone out to look at the line."',
  ],
};

// ---- the-exhibition ----
type Plan = { shards: number; copies: number; cache: number; queue: boolean };
type Desk = { h: Host; name: string; reads: number; writes: number; items: number; zipf: number; age: number; wait: number; gb: number; grow: number; burst: boolean; phase: number; real: [number, number][]; paper: [number, number][]; run: Plan; next: { at: number; plan: Plan }[]; backlog: number; ash: number; load: number; bad: number; trouble: string };
const POWER = 5000, WRITE = 4, DISK = 1000, MACHINE = 10, MEMORY = .2, QUEUE = 10, STEP = 600, LEAD = 2, RESTORE = 12, SIZES = [0, 1, 2, 4, 8, 16, 32, 64];
const price = (p: Plan) => p.shards * p.copies * MACHINE + p.cache * MEMORY + (p.queue ? QUEUE : 0);
/** The share of reads a cache answers. Items are read by a power law, the cache holds the most read ones, and each item is fetched again when it is older than `age`. An item read L times a second is then found with chance L*age / (1 + L*age). One item is 1 KB. */
const cacheShare = (d: Desk, gb: number, reads: number) => {
  const top = Math.min(d.items, gb * 1e6); if (!top || !reads) return 0; let all = 0, hit = 0, a = 1;
  while (a <= d.items) { const b = Math.min(d.items + 1, Math.ceil(a * 1.4)), n = b - a, w = n * ((a + b - 1) / 2) ** -d.zipf; all += w; a = b } a = 1;
  while (a <= top) { const b = Math.min(top + 1, Math.ceil(a * 1.4)), n = b - a, one = ((a + b - 1) / 2) ** -d.zipf, seen = reads * one / all * d.age; hit += n * one * seen / (1 + seen); a = b } return hit / all;
};
/** The cheapest plan that carries this load, for the budget. */
const cheapest = (d: Desk, reads: number, writes: number, gb: number): number => { let best = Infinity; for (const cache of SIZES) { const left = reads * (1 - cacheShare(d, cache, reads)); for (let copies = 2; copies <= 6; copies++) { const shards = Math.max(Math.ceil((left / copies + writes * WRITE) / POWER), Math.ceil(gb / DISK)); best = Math.min(best, price({ shards, copies, cache, queue: d.wait > 0 })) } } return best };
const theExhibition: Night = {
  id: 'the-exhibition', boss: true, storm: .8, place: 'network', words: ['Good ten minutes', 'Bad ten minutes', 'Still to come'],
  title: 'The exhibition', job: 'Give every desk the machines it needs, and stay inside the purse', need: [1, .95, .95], sizes: ['3 desks, a quiet evening', '5 desks, half a day', '7 desks, a whole day, and the crowd moves'], par: 63993,
  brief: [
    'Isolde has put everything under one roof: short names, the morning paper, the notices, the carts, the parcels, the name finder and the talking halls. "How many?" she says. This time she wants the answer from you, every ten minutes, in coins. Spend no more than BUDGET, and keep every desk good for at least 90% of the day.',
    'A desk stands on machines: shards x copies. One machine does 5,000 units of work a second and holds 1,000 GB. A read costs 1 unit on one of the copies. A write costs 4 units on every copy. Shards split reads, writes and data between them. Machines burn: a shard that loses its only copy shuts the desk for two hours. A cache answers some reads before they reach a machine. A queue lets writes wait, up to desk.max_wait seconds.',
    'The paper forecast knows the shape of the day and when the trains come. It does not know where the crowd will run, or when people get excited about the notices. An order is ready 20 minutes after you give it. Orders given before the doors open are ready at once.',
  ],
  calls: [
    ['is_open()', 'free', 'True until the day is over'], ['next_ten_minutes()', '10 minutes', 'Let the fair run for ten minutes'],
    ['DESKS', 'free', 'The desks: .name, .gb, .max_age (how old an answer may be) and .max_wait, both in seconds. Measured in the last ten minutes: .reads and .writes a second, .load (1.0 is full), .trouble. Running now: .shards, .copies, .cache, .queue'],
    ['order(desk, shards, copies, cache=0, queue=False)', 'free', 'Order machines, GB of cache and a queue. Ready in 20 minutes'],
    ['forecast(desk, ahead=0)', 'free', 'A tuple (reads, writes) a second from the paper. 0 is the next ten minutes, 2 is when an order given now is ready, -1 is the ten minutes just gone'],
    ['cached_share(desk, gb)', 'free', 'The share of the reads, 0 to 1, that a cache of this size would answer with nothing older than desk.max_age'],
    ['BUDGET', 'free', 'Coins for the whole day. For ten minutes a machine costs 10, a queue 10, and 1 GB of cache 0.2. Changing the number of shards costs 1 coin for every 20 GB on the desk'], ['coins()', 'free', 'Coins spent so far'],
  ],
  start: `# The same plan for every desk, all day.\nfor desk in DESKS:\n    print(desk)\n    order(desk, shards=1, copies=2)\n\nwhile is_open():\n    next_ten_minutes()\n`,
  unit: 'coins', score: r => Math.round(r.world.coins),
  setup(r, w) {
    const T = [18, 72, 144][w], size = [.05, .7, 1][w];
    //            name       reads  writes items zipf  age    wait  gb    grow burst
    const raw: [string, number, number, number, number, number, number, number, number, boolean][] = [
      ['names', 60000, 60, 2e7, .95, 3600, 0, 40, 0, false], ['paper', 30000, 700, 4e6, .9, 60, 0, 300, 0, false], ['notices', 1500, 3000, 5e7, .3, 5, 3600, 400, 0, true], ['carts', 6000, 3500, 2e5, .1, 1, 0, 1, 0, false], ['parcels', 900, 300, 9e8, .2, 3600, 0, 2200, 5200, false],
      ['finder', 45000, 10, 3e6, .85, 86400, 0, 20, 0, false], ['talk', 14000, 1800, 6e7, .4, 1, 0, 600, 0, false],
    ];
    const desks: Desk[] = raw.slice(0, [3, 5, 7][w]).map(([name, reads, writes, items, zipf, age, wait, gb, grow, burst]) => ({ h: null as any, name, reads: reads * size, writes: writes * size, items, zipf, age, wait, gb: w ? gb : Math.min(gb, 400), grow: grow * T / 144, burst, phase: r.rnd() * .16 - .08, real: [], paper: [], run: { shards: 1, copies: 1, cache: 0, queue: false }, next: [], backlog: 0, ash: 0, load: 0, bad: 0, trouble: '' }));
    // Trains come every two hours, and then the carts and the halls are full for half an hour. That is on the paper.
    // The crowd runs to a desk nobody expected, stays, and later runs to another one.
    const can = shuffle(desks.filter(d => !d.burst && d.name !== 'parcels').map(d => d.name), r.rnd), runs = w ? Array.from({ length: w === 1 ? 1 : 3 }, (_, i) => ({ name: can[i], at: Math.round(T * (w === 1 ? .4 : [.2, .45, .7][i]) + r.rnd() * T * .06), long: Math.round(T * .24), by: 2 + r.rnd() })) : [];
    for (const d of desks) for (let t = -1, hot = 0; t < T + 10; t++) {
      const day = .35 + .65 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t / T + d.phase + .1) / 1.2))) ** 2 * (w && (d.name === 'carts' || d.name === 'talk') ? (t + 12) % 12 > 3 && (t + 12) % 12 < 7 ? 1.7 : .8 : 1); d.paper[t + 1] = [Math.round(d.reads * day), Math.round(d.writes * day)]; let k = .93 + r.rnd() * .14, b = 1;
      for (const c of runs) if (c.name === d.name) k *= 1 + (c.by - 1) * Math.max(0, Math.min(1, (t - c.at) / 5, (c.at + c.long + 5 - t) / 5)); if (d.burst && w) { b = r.rnd() < .17 && hot < 2 ? 4 : .4; hot = b > 1 ? hot + 1 : 0 }
      d.real[t + 1] = [Math.round(d.paper[t + 1][0] * k), Math.round(d.paper[t + 1][1] * k * b)];
    }
    let need = 0; for (const d of desks) for (let t = 0; t < T; t++) { const [a, b] = d.real[t + 1]; need += cheapest(d, a, d.burst ? d.paper[t + 1][1] : b, d.gb + d.grow * t / T) }
    for (const d of desks) d.h = new Host('desk', { name: d.name, reads: d.real[0][0], writes: d.real[0][1], gb: d.gb, max_age: d.age, max_wait: d.wait, load: new Flt(0), trouble: '', shards: 1, copies: 1, cache: 0, queue: false });
    Object.assign(r.world, { T, t: 0, desks, by: new Map(desks.map(d => [d.h, d])), coins: 0, budget: Math.round(need * [3, 1.5, 1.5][w] / 100) * 100, fire: [0, .12, .16][w], spent: [], plan: [], fires: 0, runs }); r.total = T * desks.length; r.dawn = (T + 5) * STEP * 1000 * 2;
  },
  consts: r => ({ BUDGET: r.world.budget, DESKS: new List(r.world.desks.map((d: Desk) => d.h)) }),
  api: r => {
    const w = r.world, desk = (h: Val, f: string): Desk => w.by.get(h) ?? raise('TypeError', h === undefined ? `${f}() needs a desk, but nothing was given` : `${f}() needs a desk from DESKS, not ${typeName(h)}`);
    return {
      coins: () => Math.round(w.coins),
      forecast: (_v, [h, a]) => { const d = desk(h, 'forecast'), n = a === undefined ? 0 : int(a, 'ahead', -1, 1000); return new Tuple([...d.paper[Math.min(w.t + n + 1, d.paper.length - 1)]]) },
      cached_share: (_v, [h, gb]) => { const d = desk(h, 'cached_share'), n = num(gb, 'gb'); if (n < 0) raise('ValueError', 'gb must be 0 or more'); return new Flt(cacheShare(d, Math.min(n, 1000), d.h.at.reads as number)) },
      order: (_v, [h, sh, co, ca, q]) => {
        const d = desk(h, 'order'), cache = ca === undefined ? 0 : num(ca, 'cache'); if (cache < 0 || cache > 1000) raise('ValueError', `cache must be between 0 and 1,000 GB, not ${cache}`); if (q !== undefined && typeof q !== 'boolean') raise('TypeError', `queue must be True or False, not ${typeName(q)}`);
        const plan: Plan = { shards: int(sh, 'shards', 1, 500), copies: int(co, 'copies', 1, 20), cache, queue: q === true }, was = d.next.at(-1)?.plan ?? d.run; if (JSON.stringify(plan) === JSON.stringify(was)) return null;
        if (w.t && plan.shards !== was.shards) w.coins += Number(d.h.at.gb) / 20; d.next.push({ at: w.t ? w.t + LEAD : 0, plan }); if (!w.t) { d.run = plan; d.next = []; Object.assign(d.h.at, { ...plan, cache: py(cache) }) } return null;
      },
      next_ten_minutes: vm => {
        const t = w.t, all: Desk[] = w.desks; if (t >= w.T) return null; for (const d of all) while (d.next.length && d.next[0].at <= t) d.run = d.next.shift()!.plan;
        let burnt = -1; if (r.rnd() < w.fire) { const m = all.map(d => d.run.shards * d.run.copies); let x = r.rnd() * m.reduce((a, b) => a + b, 0); burnt = m.findIndex(n => (x -= n) < 0); w.fires++; r.emit('strike') }
        all.forEach((d, i) => {
          const [reads, writes] = d.real[t + 1], p = d.run, gb = Math.round(d.gb + d.grow * t / w.T), left = reads * (1 - cacheShare(d, p.cache, reads)); let why = '';
          const alive = burnt === i ? p.copies - 1 : p.copies; if (!alive) d.ash = RESTORE; const perCopy = left / Math.max(1, alive) / p.shards; d.load = (perCopy + writes * WRITE / p.shards) / POWER;
          if (d.ash > 0) { d.ash--; d.load = 0; why = 'a machine with the only copy of a shard burned. The desk is shut until the data is back' }
          else if (gb > p.shards * DISK) why = `${whole(gb)} GB do not fit on ${p.shards} shard${p.shards === 1 ? '' : 's'}`;
          else if (p.queue && d.wait) { const room = Math.max(1, (POWER - perCopy) * p.shards / WRITE); d.backlog = Math.max(0, d.backlog + (writes - room) * STEP); const wait = d.backlog / room; d.load = d.backlog ? 1 : d.load; if (perCopy > POWER) why = `the reads alone need ${whole(100 * perCopy / POWER)}% of the machines`; else if (wait > d.wait) why = `writes waited ${whole(wait / 60)} minutes in the queue` }
          else if (d.load > 1) why = `the machines were at ${whole(100 * d.load)}%: ${whole(left)} reads and ${whole(writes)} writes a second`;
          d.trouble = why; w.coins += price(p); if (why) { d.bad++; r.late++; r.blame(`ten minutes ${t + 1}, ${d.name}: ${why}`) } else r.good++; r.emit('send', { road: (i * 6 + t) % 40, late: !!why });
          Object.assign(d.h.at, { reads, writes, gb, load: new Flt(Math.round(d.load * 100) / 100), trouble: why, shards: p.shards, copies: p.copies, cache: py(p.cache), queue: p.queue });
        });
        w.spent.push(Math.round(w.coins)); w.t++; vm.sleep(STEP * 1000); r.waited += STEP * 1000; return null;
      },
    };
  },
  judge: r => { const w = r.world, low = w.desks.filter((d: Desk) => w.t && d.bad / w.T > .1).map((d: Desk) => `${d.name} was bad for ${Math.round(100 * d.bad / w.T)}% of the day`); return [w.coins > w.budget && `spent ${whole(w.coins)} coins of ${whole(w.budget)}`, ...low.slice(0, 2)].filter(Boolean).join(', ') },
  view: r => {
    const w = r.world, d: Desk[] = w.desks, worst = d.slice().sort((a, b) => b.bad - a.bad), sick = worst.find(x => x.trouble), k = Math.max(1, Math.ceil(w.spent.length / 70)), v = w.spent.filter((_: number, i: number) => i % k === 0);
    return [
      { kind: 'bars', label: `How full the machines are, in %. ${sick ? `Red: the last ten minutes were bad. ${sick.name}: ${sick.trouble}` : worst[0].bad ? `Every desk is good now. The worst so far: ${worst[0].name}, bad for ${Math.round(100 * worst[0].bad / w.T)}% of the day` : 'Every desk is good'}`, v: d.map(x => Math.round(Math.min(200, x.load * 100))), names: d.map(x => x.name), max: 200, limit: 100, bad: d.flatMap((x, i) => x.trouble ? [i] : []) },
      { kind: 'cells', label: `Shards x copies, c: GB of cache, q: queue. Machines burned so far: ${w.fires}`, v: d.map(x => `${x.name} ${x.run.shards}x${x.run.copies}${x.run.cache ? ` c${Math.round(x.run.cache)}` : ''}${x.run.queue ? ' q' : ''}`), mark: d.flatMap((x, i) => x.next.length ? [i] : []), bad: d.flatMap((x, i) => x.ash ? [i] : []) },
      { kind: 'line', label: `Coins: ${whole(w.coins)} of ${whole(w.budget)}. Second line: an even share of the purse`, v, v2: v.map((_: number, i: number) => Math.round(w.budget * (i * k + 1) / w.T)), max: w.budget * 1.2, limit: w.budget },
    ];
  },
  hints: [
    'print(desk) for each desk, then read desk.trouble after a bad ten minutes. Each desk fails for its own reason: too many reads, too many writes, too much data, a burned machine. One plan cannot fit them all.',
    'For one desk, write the sum by hand: how many units a second does one machine carry if there are s shards and c copies? Which part of it gets smaller with more copies, and which does not? What does a cache take away?',
    'Let the program do that sum for every cache size and number of copies, find the shards it needs, and take the cheapest plan that fits. Give it the load you expect in 20 minutes: the paper for that time, multiplied by how wrong the paper is right now, and a little spare. For a desk with a queue, plan for the average and not for the burst.',
    'def design(desk, reads, writes):\n    for cache in (0, 1, 2, 4, 8, 16, 32, 64):\n        left = reads * (1 - cached_share(desk, cache))\n        for copies in range(2, 7):\n            work = ...                # units a second, if there were one shard\n            shards = max(ceil(work / 5000), ceil(desk.gb / 1000))\n            # keep the cheapest\n\n# every ten minutes, for each desk:\n#   wrong = measured now / paper for now      (forecast(desk, -1))\n#   expected = paper in 20 minutes * wrong * 1.25\n#   order the design, but do not move for a tiny saving',
  ],
  card: {
    name: 'Capacity planning: a whole design with a budget',
    plain: 'Estimate the load, find what runs out first, and add the part that helps exactly that: a cache for repeated reads, copies for other reads and for safety, shards for writes and data, a queue for bursts that may wait.',
    work: 'This is the system design interview, and also the monthly cloud bill. The prices and the speed of a machine are simple round numbers here, caches here start full, copies are never behind, and every shard gets an equal part. The rules are real: copies do not help writes, and a cache is only useful if an old answer is allowed.',
    practise: 'Take a system you know. On one page, write requests a second, bytes a second, storage for a year, and the part that breaks first at ten times the load. Then say it aloud in five minutes.',
    say: 'Reads doubled and your database is full. Would you add a cache, a copy or a shard, and which two numbers would you ask for first?',
    twist: 'One single short name gets half of all writes, a counter for example. More shards do not help it. What does?',
  },
  found: [
    'The doors close. Nobody had to wait, and there are still coins in the purse. Isolde looks at you. "How many?" You say: "Enough." She writes it down.',
    'Behind the big plan hangs a smaller one, eleven years old. The same roof, the same desks, a lamp with two flames in the corner, and one line in a small careful hand: "I saw the wrong number and I said nothing. If you see one, say it."',
  ],
};

export const hldB: Night[] = [sayItOnce, longParcel, whoIsHere, theExhibition];
