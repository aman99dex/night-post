import { Dict, Halt, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Panel, Run } from '../run.ts';
import { NAMES, VILLAGES, shuffle, gap, py, js, int, num, question, answer, Flt, Host } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** Finds the hidden record behind an object the player holds, or explains what was expected. */
const real = (r: Run, h: Val, f: string, what: string): any => r.world.real.get(h) ?? raise('TypeError', `${f}() needs ${what}, not ${typeName(h ?? null)}`);
/** Lightning that is due soon: it lets a few more strokes pass, then falls between two of them. */
const bolt = (r: Run) => { const w = r.world; if (w.bolts.length && r.vm.now >= w.bolts[0] && r.left > 0) { w.fuse ??= Math.floor(r.rnd() * w.fuseMax); if (w.fuse-- <= 0) { w.fuse = null; w.bolts.shift(); r.strike() } } };

// ---- the long strip ----
type Note = { h: Host; book: Book; n: number; strip: number; place: number; due: number; done: number };
type Book = { name: string; last: number; next: number; log: number[]; bad: number[]; count: number };
const deal = (r: Run) => { const w = r.world, k = w.readers - (r.strikes % 2 && w.wave ? 1 : 0), s = Math.ceil(w.S / k); w.hosts = Array.from({ length: k }, (_, i) => new Host('reader', { id: i, hands: 0, strips: new Tuple(Array.from({ length: w.S }, (_, j) => j).filter(j => w.wave === 2 ? Math.floor(j / s) === i : j % k === i)) })).filter(h => h.at.strips.a.length); w.cur = w.hosts[0] };

// ---- late rain ----
type Rep = { g: number; time: number; at: number; mm: number; dark: boolean; h: Host };
/** early: the right total without the reports of a cut gauge. s: 0 open, 2 told but old reports will still come, 3 wrong or late, 4 right. sure: when the reports that came in reached FLOOD. bell: 1 rung in time, 2 too late, 3 for nothing. */
type Hour = { early: number; full: number; ready: number; told: number | null; fix: number; s: number; got: number; sure: number; bell: number };

// ---- half done ----
/** st, for each office: 0 not asked, 1 did it, 3 undone, 4 refused. end: 0 open, 1 settled, 2 left half done. */
type Order = { h: Host; id: number; needs: string[]; no: number; st: number[]; page: Val; told: string; at: number; end: number };
type Mail = { h: Host; at: number; says: string; o: Order };
const AGAIN = ['paper mill', 'scribes', 'ink house', 'gold leaf', 'reading room'], ONCE = ['bindery', 'carrier'], UNDO_OK = (o: string) => AGAIN.includes(o);
const mail = (at: number, says: string, o: Order, office: string): Mail => ({ h: new Host('letter', { says, order: o.h, office: office || null }), at, says, o });

// ---- only the column ----
const COLS = 'day village kind clerk coins fee weight copies miles hours shelf ink', KINDS = ['lent', 'returned', 'mended', 'copied', 'sold'], TOPS = [90, 20, 400, 9, 60, 30, 12, 700];

// ---- the fire ----
type Slip = { at: number; time: number; h: Host };
/** How many slips of a strip came before a moment. */
const ashes = (a: Slip[], t: number) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].at < t) lo = m + 1; else hi = m } return lo };
/** A deep copy that shares nothing with the player's own lists, and how many values are in it. */
const copy = (x: Val, deep = 0): { v: Val; n: number } => {
  if (deep > 8) raise('ValueError', 'these lists are nested too deep to cut in stone'); if (x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt) return { v: x, n: 1 }; if (typeof x === 'string') return { v: x, n: Math.max(1, Math.ceil(x.length / 12)) };
  if (x instanceof List || x instanceof Tuple) { const a = x.a.map(y => copy(y, deep + 1)), v = a.map(y => y.v); return { v: x instanceof List ? new List(v) : new Tuple(v), n: a.reduce((n, y) => n + y.n, 0) } }
  if (x instanceof Dict) { const d = new Dict(); let n = 0; d.def = x.def; d.counter = x.counter; for (const [k, [a, b]] of x.m) { if (a !== null && typeof a === 'object' && !(a instanceof Tuple)) raise('TypeError', 'only numbers, texts and tuples can be the keys of a dict in stone'); const c = copy(b, deep + 1); d.m.set(k, [a, c.v]); n += c.n + copy(a, deep + 1).n } return { v: d, n } }
  return raise('TypeError', `save() can cut numbers, texts, lists, tuples and dicts, not ${typeName(x)}`);
};

export const storeB: Night[] = [
  {
    id: 'the-long-strip', place: 'floor', storm: .4, words: ['Done in order', 'Late or out of order', 'Not done yet'], bad: r => r.late + r.lost + r.world.twice,
    title: 'The long strip', job: 'Keep every library card right', need: [1, .98, .98], sizes: ['40 notes, 3 strips', '1,500 notes, 6 strips, lightning', '6,000 notes, 8 strips, heavy lightning'], par: 36113,
    brief: ['Corvin Ash, the librarian, does not trust paper with only one copy. Everything that happens to a book is first pasted as a note on a long paper strip: lent, returned, moved, mended. Readers walk along the strips and change the card of each book. The notes of one book must be done in the order they were written, each of them once, and within about 14 beats.', 'You write two functions. choose_strip(note) says on which strip a new note is pasted. turn(reader) is called for every reader on every beat. A reader has 24 hands in a beat. Doing a note takes one, moving a bookmark takes one.', 'Lightning wipes everything your program remembers and starts it again from the first line. Notes, cards and bookmarks stay. Afterwards there may be fewer readers, and the strips are dealt out to them again.'], calls: [
      ['choose_strip(note)', 'you write this', 'Called once for each new note. Return the strip it is pasted on, from 0 to STRIPS - 1. note.book is a name'],
      ['turn(reader)', 'you write this', 'Called for every reader on every beat. reader.strips are the strips this reader has now, reader.hands is how many strokes are left in this beat'],
      ['STRIPS', 'free', 'How many paper strips there are'],
      ['read(strip, place)', '2 ticks', 'A list of the next notes from that place on, at most 24. Each has .book, .strip and .place. An empty list means the end'],
      ['do(note)', '1 hand', 'Change the card of note.book. The card also gets note.place written on it, in the same stroke'],
      ['last_on(book)', '1 tick', 'The place written on this book\'s card, or -1 if nothing is written there'],
      ['set_mark(strip, place)', '1 hand', 'Put the bookmark of a strip at a place. It survives lightning'],
      ['mark(strip)', '1 tick', 'Where the bookmark is. It starts at 0'],
    ],
    driver: 'while _open():\n    _beat()\n    for _ in range(_arrived()):\n        _paste(choose_strip(_note()))\n    for _i in range(_readers()):\n        turn(_reader(_i))\n',
    start: `# Deals the notes out one by one, so that all strips are equally long.
def choose_strip(note):
    return note.id % STRIPS

def turn(reader):
    for strip in reader.strips:
        for note in read(strip, mark(strip)):
            if reader.hands < 2:
                return
            do(note)
            set_mark(strip, note.place + 1)
`,
    setup(r, w) {
      const n = [40, 1500, 6000][w], S = [3, 6, 8][w], perBeat = [1, 30, 42][w], B = [12, 120, 400][w], names = shuffle(NAMES.slice(), r.rnd).slice(0, B), BEAT = 1000, dueIn = [30, 14, 14][w] * BEAT;
      const books: Book[] = names.map(name => ({ name, last: -1, next: 0, log: [], bad: [], count: 0 })), when = new Map(books.map(b => [b, -9])), notes: Note[] = [], real = new Map();
      for (let i = 0, t = 0; i < n; i++) { const beat = Math.floor(i / perBeat); let b = pick(r, books); if (!w) while (beat - when.get(b)! < 4) b = pick(r, books); when.set(b, beat); t = beat * BEAT + 500; const x: Note = { h: new Host('note', { id: i, book: b.name, says: pick(r, ['lent', 'returned', 'moved', 'mended']), strip: null, place: null }), book: b, n: b.count++, strip: -1, place: -1, due: t + dueIn, done: 0 }; notes.push(x); real.set(x.h, x) }
      const end = Math.ceil(n / perBeat) * BEAT; r.world = { wave: w, S, BEAT, end, readers: [3, 4, 4][w], notes, real, books: new Map(books.map(b => [b.name, b])), strips: Array.from({ length: S }, () => [] as Note[]), marks: Array(S).fill(0), at: 0, twice: 0, beat: -1, bolts: Array.from({ length: [0, 3, 9][w] }, (_, i, k = [0, 3, 9][w]) => Math.floor(end * (i + .3 + r.rnd() * .5) / k)), fuse: null, fuseMax: 25, perBeat, card: null, strip: 0, used: [0, 0] };
      r.total = n; r.dawn = end + dueIn + 30 * BEAT; deal(r);
    },
    consts: r => ({ STRIPS: r.world.S }),
    reboot(r) { const w = r.world; let k = 0; w.strips.forEach((s: Note[], i: number) => { for (let p = 0; p < w.marks[i]; p++) if (!s[p].done) { s[p].done = -1; k++; r.lost++; w.card = s[p].book; w.card.log.push(s[p].n); w.card.bad.push(w.card.log.length - 1); r.emit('lost', { road: i }) } }); if (k) r.blame(`the lightning came, and the bookmarks were already past ${k} note${k === 1 ? '' : 's'} that nobody had done`); deal(r) },
    api: r => {
      const w = () => r.world, strip = (x: Val, f: string) => { const s = int(x, 'the strip', 0, w().S - 1); if (!w().cur.at.strips.a.includes(s)) raise('ValueError', `reader ${w().cur.at.id} does not have strip ${s}. ${f}() works for the strips in reader.strips`); w().strip = s; return s };
      const hand = (f: string) => { const c = w().cur; if (c.at.hands < 1) raise('RuntimeError', `reader ${c.at.id} has no hands left in this beat, so ${f}() cannot be done. Look at reader.hands and return when it is 0`); c.at.hands--; w().used[+(f === 'set_mark')]++; r.spend(1) };
      return {
        _open: () => r.left > 0,
        _beat: vm => { const t = (Math.floor(vm.now / w().BEAT) + 1) * w().BEAT; r.waited += t - vm.now; vm.sleep(t - vm.now); for (const h of w().hosts) h.at.hands = 24; return null },
        _arrived: vm => Math.max(0, Math.min(w().notes.length, (Math.floor(vm.now / w().BEAT)) * w().perBeat) - w().at),
        _note: () => w().notes[w().at].h,
        _paste: (_v, [x]) => { if (x === null || x === undefined) raise('TypeError', 'choose_strip() returned nothing. Return a strip number'); const s = int(x, 'the strip from choose_strip()', 0, w().S - 1), n: Note = w().notes[w().at++]; n.strip = s; n.place = w().strips[s].length; w().strips[s].push(n); n.h.at.strip = s; n.h.at.place = n.place; return null },
        _readers: () => w().hosts.length, _reader: (_v, [i]) => w().cur = w().hosts[i],
        read: (_v, [s, p]) => { const k = strip(s, 'read'), a = int(p, 'the place', 0); r.spend(2); return new List(w().strips[k].slice(a, a + 24).map((n: Note) => n.h)) },
        mark: (_v, [s]) => { const k = int(s, 'the strip', 0, w().S - 1); r.spend(1); return w().marks[k] },
        last_on: (_v, [b]) => { r.spend(1); const x = w().books.get(b instanceof Host ? b.at.book : b); return x ? x.last : raise('ValueError', 'last_on() needs the name of a book, such as note.book') },
        set_mark: (_v, [s, p]) => { const k = strip(s, 'set_mark'), a = int(p, 'the place', 0, w().strips[k].length); hand('set_mark'); w().marks[k] = a; bolt(r); return null },
        do: (_v, [h]) => {
          const x: Note = real(r, h, 'do', 'a note from read()'); if (x.strip < 0) raise('ValueError', 'that note is not on a strip yet'); strip(x.strip, 'do'); hand('do'); const b = x.book; w().card = b; b.last = x.place; b.log.push(x.n);
          if (x.done) { b.bad.push(b.log.length - 1); if (x.done > 0) { w().twice++; r.blame(`note ${x.place} on strip ${x.strip}, for ${b.name}, was done twice`) } r.emit('pay', { road: x.strip, late: true }) }
          else { x.done = 1; if (x.n !== b.next) { r.lost++; b.bad.push(b.log.length - 1); r.blame(`${b.name} got its note number ${x.n + 1} when number ${b.next + 1} was due. Its card is wrong now`); r.emit('lost', { road: x.strip }) } else if (r.vm.now > x.due) { r.late++; r.blame(`a note for ${b.name} waited ${Math.round((r.vm.now - x.due) / w().BEAT) + 14} beats on strip ${x.strip}`); r.emit('send', { road: x.strip, late: true }) } else { r.good++; r.emit('send', { road: x.strip, late: false }) } b.next = x.n + 1 }
          bolt(r); return null;
        },
      };
    },
    judge: r => { const n = new Set(r.world.notes.filter((x: Note) => x.book.bad.length).map((x: Note) => x.book)).size; return n ? `${n} card${n === 1 ? ' is' : 's are'} wrong${r.world.twice ? `, ${r.world.twice} note${r.world.twice === 1 ? '' : 's'} done twice` : ''}` : '' },
    view: r => {
      const w = r.world, s: Note[] = w.strips[w.strip], m = w.marks[w.strip], from = Math.max(0, m - 8), part = s.slice(from, from + 36), wait: number[] = w.strips.map((x: Note[]) => { let p = x.length; while (p && !x[p - 1].done) p--; return x.length - p });
      const b: Book | null = w.card, cut = b ? Math.max(0, b.log.length - 24) : 0;
      return [
        { kind: 'bars', label: `Notes waiting on each strip. Bright: the strips of reader ${w.cur.at.id}`, v: wait, names: wait.map((_: number, i: number) => 'strip ' + i), max: Math.max(60, ...wait), mark: w.cur.at.strips.a.slice() },
        { kind: 'cells', label: `Strip ${w.strip} around its bookmark (at ${m}). Dim: done. Red: skipped for ever. Hands used tonight: ${w.used[0]} for notes, ${w.used[1]} for bookmarks`, v: part.map(n => n.book.name.slice(0, 5)), dim: part.flatMap((n, i) => n.done > 0 ? [i] : []), bad: part.flatMap((n, i) => n.done < 0 ? [i] : []), mark: m - from < part.length ? [m - from] : [] },
        { kind: 'cells', label: b ? `The card of ${b.name}: its notes, in the order they were done` : 'No card has been changed yet', v: b ? b.log.slice(cut).map(x => x + 1) : [], bad: b ? b.bad.filter(i => i >= cut).map(i => i - cut) : [] },
      ];
    },
    hints: ['Look at the lowest panel. The numbers on a card should climb by one. When two strips are not equally far behind, two notes about the same book can pass each other.', 'Only the notes of one book need an order. Two different books never care about each other. Which part of the note could decide the strip, so that a book always finds its own strip again?', 'Now think of lightning between two strokes. If the bookmark moves first, some notes are skipped for ever. If the work comes first, some notes come round again. One of these two you can notice, because the card itself remembers a place. And a bookmark after every note costs half of your hands.', 'def choose_strip(note):\n    return hash(note.book) % STRIPS\n\ndef turn(reader):\n    for strip in reader.strips:\n        for note in read(strip, ...):\n            if last_on(note.book) < note.place:\n                do(note)\n        # one bookmark for many notes.\n        # Leave a hand free for it: look at reader.hands'],
    card: { name: 'Partitioned log with consumer offsets', plain: 'Split the stream by key, so that each key keeps its order while many readers work at once. Each reader remembers how far it got, saves that after the work, and recognises what it has already done.', work: 'Kafka, Redpanda and Kinesis work this way: a partition is a strip, an offset is a bookmark, and in one consumer group each partition has one reader at a time. Here the card and its place change in one stroke. At work you get that by saving the offset in the same database transaction as the result.', practise: 'Build it with files: one file per strip, one small file for the bookmark. Stop the program in the middle with Ctrl+C, start it again, and check that no line was lost or counted twice', say: 'You have 8 partitions and start 12 readers in one group. What do the last four do?', twist: 'In real Python, hash() of a text is different each time a program starts, so real systems use a fixed hash such as crc32 or murmur. And what happens to the order of one book if you add a ninth strip in the middle of the night?' },
    found: ['Every card in the drawer is right. Corvin Ash checks nine of them by hand, and then nine more.', 'On the lamp above the strips somebody has scratched a small mark, a lamp with two flames. Corvin says it was there when they got the keys: "The strips had been mended too. Nobody ever sent a bill."'],
  },
  {
    id: 'late-rain', place: 'network', storm: .6, words: ['Told right', 'Wrong or late', 'Not told yet'],
    title: 'Late rain', job: 'Say how much rain fell in each hour', need: [1, .95, .95], sizes: ['4 gauges, 8 hours', '12 gauges, 24 hours', '24 gauges, 48 hours'], par: 150,
    brief: ['Rain gauges stand in the hills around the library. Runners carry their reports down, and the mill below wants one number for each hour: how much rain fell in all gauges together. A report belongs to the hour when it was measured, report.time, not to the hour when it reaches you. Each gauge sends its reports in the order they were measured, at least two in every hour, even when it is 0 mm. But the paths are not equal, and a path can become slow and quick again.', 'There is also a bell. In an hour with FLOOD mm or more, the river comes into the lower rooms of the mill. Ring bell(hour) for each such hour and for no other: when it rings, people run out into the rain. The mill wants the bell and the number as soon as each of them can be known for certain. 2,500 ticks after that is too late.', 'Sometimes the rope of a gauge is cut. When it has been silent for QUIET ticks, stop waiting for it and tell the hours without it. When the rope is mended, all its old reports come at once. Then send the mill the new totals with correct(), at most 5,000 ticks after the last report for that hour. Old reports can also show that an hour needs the bell after all.'], calls: [
      ['is_open()', 'free', 'True until every hour is settled'],
      ['next_report()', '2 ticks', 'The next report that has come in: .gauge, .time (when the rain was measured) and .mm. Sleeps until there is one. After 500 ticks without any it gives None'],
      ['clock()', 'free', 'The tick it is now'],
      ['FLOOD', 'free', 'An hour with this many mm or more needs the bell'],
      ['HOURS', 'free', 'How many hours you must tell, from 0'],
      ['HOUR', 'free', 'How many ticks one hour has. Hour 2 is from 2 * HOUR up to, but not including, 3 * HOUR'],
      ['GAUGES', 'free', 'How many gauges there are, from 0'],
      ['QUIET', 'free', 'A gauge that says nothing for this many ticks has lost its rope'],
      ['bell(hour)', '20 ticks', 'Warn the people in the lower rooms. To ring twice for the same hour does no harm'],
      ['tell(hour, mm)', '20 ticks', 'Tell the mill how much rain fell in an hour. Once for each hour'],
      ['correct(hour, mm)', '40 ticks', 'Send a new total for an hour that was already told. If the total is the same, there is no need'],
    ],
    start: `# Adds up each hour. When the clock says the hour is over, rings if needed and tells the mill.
rain = {hour: 0 for hour in range(HOURS + 9)}
hour = 0
while is_open():
    report = next_report()
    if report:
        rain[report.time // HOUR] += report.mm
    if hour < HOURS and clock() >= (hour + 1) * HOUR + 450:
        if rain[hour] >= FLOOD:
            bell(hour)
        tell(hour, rain[hour])
        hour += 1
`,
    setup(r, w) {
      const G = [4, 12, 24][w], H = [8, 24, 48][w], HOUR = [2200, 9000, 14000][w], FLOOD = G * 9, QUIET = HOUR * 2, PAT = 2500, end = (H + 4) * HOUR, reps: Rep[] = [], gauges: { cut: number; mend: number; top: number; seen: number; slow: number }[] = [];
      const cutters = new Set(shuffle(Array.from({ length: G }, (_, i) => i), r.rnd).slice(0, [0, 2, 5][w])); let turn = 0;
      const wet = new Set(shuffle(Array.from({ length: H }, (_, i) => i), r.rnd).slice(0, [2, 6, 13][w])), sky = Array.from({ length: H }, (_, h) => wet.has(h) ? 2 + r.rnd() * 1.2 : .4 + r.rnd() * .9);
      for (let g = 0; g < G; g++) {
        const base = 60 + r.rnd() * 300, cut = cutters.has(g) ? HOUR * (H * (.12 + .75 * turn++ / cutters.size) + r.rnd() * 3) : Infinity, mend = cut + HOUR * (5 + r.rnd() * 5);
        const slow = Array.from({ length: cutters.has(g) || g % [9, 3, 2][w] ? 0 : w }, () => ({ at: (.1 + .85 * r.rnd()) * H * HOUR, big: HOUR * (1 + r.rnd() * 1.2) })); let prev = 0;
        for (let t = r.rnd() * HOUR * .3; t < end; t += HOUR * (.2 + r.rnd() * .3)) {
          const time = Math.floor(t), lag = base + r.rnd() * 60 + Math.max(0, ...slow.map(s => s.big - Math.abs(time - s.at) * .7)), dark = time + lag > cut && time < mend;
          const at = Math.max(prev + 1, Math.floor(dark ? mend + r.rnd() * 20 : Math.max(time + lag, time > cut ? mend + 40 : 0))); prev = at; reps.push({ g, time, at, mm: Math.floor(r.rnd() * r.rnd() * 9 * (sky[Math.floor(time / HOUR)] ?? 0)), dark, h: null as any });
        }
        gauges.push({ cut, mend, top: 0, seen: 0, slow: 0 });
      }
      reps.sort((a, b) => a.at - b.at || a.g - b.g); const of = gauges.map((_, g) => reps.filter(x => x.g === g)); const hours: Hour[] = Array.from({ length: H }, (_, h) => {
        const mine = reps.filter(x => Math.floor(x.time / HOUR) === h); let ready = 0;
        for (let g = 0; g < G; g++) { let heard = 0, free = 0; for (const x of of[g]) { if (x.at > (h + 1) * HOUR && x.at - heard > QUIET) { free = Math.max((h + 1) * HOUR, heard + QUIET); break } heard = x.at; if (x.time >= (h + 1) * HOUR) { free = x.at; break } } ready = Math.max(ready, free) }
        const lateOnes = mine.filter(x => x.dark && x.at > ready), sum = (a: Rep[]) => a.reduce((n, x) => n + x.mm, 0); return { early: sum(mine) - sum(lateOnes), full: sum(mine), ready, told: null, fix: lateOnes.length ? Math.max(...lateOnes.map(x => x.at)) : 0, s: 0, got: 0, sure: Infinity, bell: 0 };
      });
      const sums = Array(H + 9).fill(0); for (const x of reps) { const h = Math.floor(x.time / HOUR); if (sums[h] < FLOOD && (sums[h] += x.mm) >= FLOOD) hours[h].sure = x.at }
      for (const x of reps) x.h = new Host('report', { gauge: x.g, time: x.time, mm: x.mm });
      r.world = { G, H, HOUR, QUIET, PAT, FLOOD, reps, next: 0, gauges, hours, cells: new Map(), nothing: 0, sum: 0, n: 0 }; r.total = H + hours.filter(o => o.sure < Infinity).length; r.dawn = end + 30 * HOUR;
    },
    consts: r => ({ HOURS: r.world.H, HOUR: r.world.HOUR, GAUGES: r.world.G, QUIET: r.world.QUIET, FLOOD: r.world.FLOOD }),
    api: r => {
      const w = () => r.world, hourArg = (x: Val) => int(x, 'the hour', 0, w().H - 1);
      const settle = (h: number, s: number, why = '') => { const o: Hour = w().hours[h]; o.s = s; if (s === 4) { r.good++; r.emit('send', { road: h % 40, late: false }) } else { r.lost++; r.blame(why); r.emit('lost', { road: h % 40 }) } };
      const count = (late: number) => { w().sum += Math.max(0, late); w().n++ };
      const overdue = () => { const hs: Hour[] = w().hours; for (let h = 0; h < hs.length; h++) if (!hs[h].bell && r.vm.now > hs[h].sure + w().PAT) { hs[h].bell = 2; r.late++; count(w().PAT); r.blame(`your reports for hour ${h} reached ${w().FLOOD} mm at tick ${hs[h].sure}, and ${w().PAT} ticks later the bell was still silent. The water came in`); r.emit('flood', { road: h % 40 }) } else if (hs[h].s === 2 && r.vm.now > hs[h].fix + w().PAT * 2) settle(h, 3, `old reports for hour ${h} came in after it was told, and the mill still has the old number ${hs[h].told}. It should be ${hs[h].full}`) };
      return {
        clock: vm => vm.now,
        next_report: vm => { overdue(); const x: Rep | undefined = w().reps[w().next], d = Math.min(500, Math.max(0, x ? x.at - vm.now - 2 : 500)); if (d > 0) { r.waited += d; vm.sleep(d) } r.spend(2); if (!x || x.at > vm.now) return null; w().next++; const g = w().gauges[x.g]; g.top = x.time; g.seen = vm.now; const o: Hour | undefined = w().hours[Math.floor(x.time / w().HOUR)]; if (o) o.got += x.mm; const k = Math.floor(x.time / w().HOUR) * 100 + x.g; w().cells.set(k, x.dark ? 2 : 1); r.emit('sign', { road: x.g }); return x.h },
        bell: (vm, [h]) => {
          const k = hourArg(h), o: Hour = w().hours[k]; r.spend(20); overdue(); if (o.bell) return null;
          if (o.sure === Infinity) { o.bell = 3; w().nothing++; r.blame(`the bell rang for hour ${k}, but only ${o.full} mm fell in it. People ran out for nothing`); r.emit('dark', { road: k % 40 }) } else { o.bell = 1; r.good++; count(vm.now - o.sure); r.emit('light', { road: k % 40 }) } return null;
        },
        tell: (_v, [h, x]) => {
          const k = hourArg(h), mm = num(x ?? undefined, 'the rain'), o: Hour = w().hours[k]; r.spend(20); if (o.told !== null) raise('ValueError', `hour ${k} was already told. If the number changed, use correct(${k}, ${mm})`); o.told = mm; count(r.vm.now - o.ready);
          const missing = w().reps.slice(w().next).filter((y: Rep) => Math.floor(y.time / w().HOUR) === k), wet = missing.reduce((n: number, y: Rep) => n + y.mm, 0);
          if (mm !== o.early && mm !== o.full) settle(k, 3, `hour ${k} was told as ${mm} mm, but ${mm < o.full && missing.length ? `${missing.length} report${missing.length === 1 ? '' : 's'} with ${wet} mm for it ${missing.length === 1 ? 'was' : 'were'} still on the way` : `its reports add up to ${o.early} mm`}`);
          else if (r.vm.now > o.ready + w().PAT) { o.s = 3; r.late++; r.blame(`hour ${k} was told ${r.vm.now - o.ready - w().PAT} ticks too late. The mill had to guess`); r.emit('send', { road: k % 40, late: true }) }
          else if (mm === o.full) settle(k, 4); else { o.s = 2; r.emit('pay', { road: k % 40 }) } return null;
        },
        correct: (_v, [h, x]) => { const k = hourArg(h), mm = num(x ?? undefined, 'the rain'), o: Hour = w().hours[k]; r.spend(40); overdue(); if (o.told === null) raise('ValueError', `hour ${k} was never told, so there is nothing to correct. Use tell(${k}, ${mm})`); o.told = mm; if (o.s === 2 && mm === o.full) settle(k, 4); else if (o.s === 4 && mm !== o.full) { r.good--; settle(k, 3, `hour ${k} was right at ${o.full} mm, and then you changed it to ${mm}`) } return null },
      };
    },
    unit: 'ticks between certain and told, on average', score: r => Math.round(r.world.sum / (r.world.n || 1)),
    judge: r => r.world.nothing ? `the bell rang ${r.world.nothing} time${r.world.nothing === 1 ? '' : 's'} for nothing` : '',
    view: r => {
      const w = r.world, now = r.vm.now, cur = Math.floor(now / w.HOUR), wide = Math.min(40, w.H + 4), from = Math.max(0, Math.min(w.H - wide + 4, cur - 28)), v: number[] = [], hs: Hour[] = w.hours.slice(from, from + wide);
      for (let g = 0; g < w.G; g++) { const a = w.gauges[g], cut = now - a.seen > w.QUIET; for (let h = from; h < from + wide; h++) { const c = w.cells.get(h * 100 + g); v.push(c === 2 ? 2 : (h + 1) * w.HOUR <= a.top ? 4 : cut && h <= cur ? 3 : c ? 1 : 0) } }
      return [
        { kind: 'grid', label: `One line for each gauge, one column for each hour from ${from}. Green: this gauge has moved on to a later hour. Red: silent for more than QUIET. Bright: old reports from a mended gauge`, w: wide, v },
        { kind: 'bars', label: `Rain in the reports you have, for each hour from ${from}. The line is FLOOD. Bright: the bell rang in time. Red: the bell came too late, or for nothing`, v: hs.map(o => o.got), names: hs.map((_, i) => String(from + i)), max: w.FLOOD * 2, limit: w.FLOOD, mark: hs.flatMap((o, i) => o.bell === 1 ? [i] : []), bad: hs.flatMap((o, i) => o.bell > 1 ? [i] : []) },
        { kind: 'cells', label: 'What the mill was told for each of these hours. Dim: right. Red: wrong or too late. Bright: will need a new number', v: hs.map(o => o.told), dim: hs.flatMap((o, i) => o.s === 4 ? [i] : []), bad: hs.flatMap((o, i) => o.s === 3 ? [i] : []), mark: hs.flatMap((o, i) => o.s === 2 ? [i] : []) },
      ];
    },
    hints: ['Red bars and red numbers have different causes. For a red bar, compare the moment when the bar went over the line with the moment when your program looked at it. For a red number, look at the green edge in the first panel. It is not a straight line, so the clock on the wall does not tell you what is still on the way.', 'Half of the gauges have sent their rain for hour 7, and it is already more than FLOOD. Can the other half make it less? And when a gauge has sent a report from hour 7, what do you know about its reports from hour 6?', 'A sum of rain only grows, so the bell never has to wait for anybody. The total must wait for everybody. Keep the newest measuring time of each gauge. The smallest of these is a line: everything before it has arrived. A silent gauge would hold that line still for ever, so leave it out after QUIET ticks. If its old reports come later, the hour gets a second, better number.', 'reached[report.gauge] = report.time\nheard[report.gauge] = clock()\nif ...:                      # does this hour need the bell already?\n    bell(...)\n...\nsafe = min(reached[g] for g in range(GAUGES) if ...)\nwhile hour < HOURS and safe >= (hour + 1) * HOUR:\n    tell(hour, ...)\n    hour += 1\n# and if a report belongs to an hour before `hour`?'],
    card: { name: 'Event time, windows and watermarks', plain: 'Sort events by when they happened, not by when they arrived. A watermark is a promise: nothing older than this is still on the way. When it passes the end of a window, the total is final. An alarm on a sum that can only grow needs no such promise and can go off at once.', work: 'Flink, Beam and Spark streaming use watermarks for hourly sales, usage bills and fraud checks. An answer before the window closes is an early result, leaving out a silent source is called idleness, and a second result for a closed window is allowed lateness. Simplified here: each gauge sends in order, so the line is exact. Most real sources promise no order, so teams guess a longest delay and accept that some events come after it.', practise: 'Take a log file with times, shuffle each line by a few places, and write a program that prints the count for each minute without reading the whole file first', say: 'Your hourly report has been one hour behind since this morning, and nothing has crashed. What do you look at first?', twist: 'Some gauges now also send repairs below zero, such as -3 mm. Which of your two answers is no longer certain when you give it? And if the clock of one gauge runs a year fast, what does one report do to a line made from the newest time of all gauges, and what does it do to yours?' },
    found: ['The mill wheel turns at the right speed all night. The miller sends up a sack of flour and no letter.', 'One gauge on the far ridge is new, though nobody here put it up. Its rope is tied with a careful double knot, and the box beside it holds a kettle, filled to the top.'],
  },
  {
    id: 'half-done', place: 'office', storm: .5, words: ['Settled', 'Half done or late', 'Open'], bad: r => r.late + r.lost + r.world.both + r.world.twice,
    title: 'Half done', job: 'Finish every order, or leave no trace of it', need: [1, .97, .97], sizes: ['10 orders, nobody refuses', '100 orders, some refused, lightning', '400 orders, some refused, heavy lightning'], par: 37377,
    brief: ['People order a new copy of an old book. Three offices must each do a part, and each may refuse. No office can see what the others do. Either all three did their part and you tell the customer \'done\'. Or one of them refused: then nothing may be left of the order anywhere, and you tell the customer \'sorry\'.', 'You talk to the offices by letter. post(order, \'ask\', office) brings back a letter that says \'yes\' or \'no\'. post(order, \'undo\', office) takes back what was done. But some offices cannot undo: cut leather stays cut. UNDOES tells you which. Every order has a due tick for the answer to the customer. The word \'done\' is also the bill: a customer who hears it twice pays twice.', 'Lightning can fall after any write, post or finish. Your variables are gone then, but the stone book and the tray are not: a letter you did not finish is given to you again. The runners are nervous and sometimes bring the same answer twice. The offices are calm: asked twice for the same order, they do it once.'], calls: [
      ['is_open()', 'free', 'True until every order is settled'],
      ['next_letter()', '2 ticks', 'The oldest letter you have not finished. Sleeps until there is one. .says is \'order\', \'yes\' or \'no\'. .order is the order. .office is who answers'],
      ['finish(letter)', '2 ticks', 'Take a letter out of the tray for good'],
      ['UNDOES', 'free', 'A dict: UNDOES[office] is True if that office can undo its work'],
      ['page(order)', '3 ticks', 'What the stone book says about this order, or None'],
      ['write(order, words, post=[])', '6 ticks', 'Replace the page of this order. words is a text, a number or a small tuple. post is a list of letters such as (\'ask\', \'scribes\'). They leave in the same stroke: lightning cannot fall between'],
      ['post(order, verb, to)', '5 ticks', 'Send one letter now. verb is \'ask\' or \'undo\', and to is an office. An undo brings no answer. Or verb is \'tell\', and to is \'done\' or \'sorry\': this goes to the customer'],
    ],
    start: `# Asks the three offices one after the other, as they stand on the form.
yes = {}
while is_open():
    letter = next_letter()
    order = letter.order
    if letter.says == 'order':
        yes[order.id] = 0
        post(order, 'ask', order.needs[0])
    elif letter.says == 'yes':
        yes[order.id] = yes.get(order.id, 0) + 1
        if yes[order.id] >= 3:
            post(order, 'tell', 'done')
        else:
            post(order, 'ask', order.needs[yes[order.id]])
    else:
        post(order, 'tell', 'sorry')
    finish(letter)
`,
    setup(r, w) {
      const n = [10, 100, 400][w], g = [500, 170, 130][w], orders: Order[] = [], real = new Map(), E: Mail[] = []; let t = 100;
      for (let i = 0; i < n; i++) {
        const needs = shuffle([pick(r, ONCE), ...shuffle(AGAIN.slice(), r.rnd).slice(0, 2)], r.rnd), h = new Host('order', { id: i + 1, needs: new Tuple(needs), due: t + 9000 });
        const o: Order = { h, id: i + 1, needs, no: w && r.rnd() < .42 ? Math.floor(r.rnd() * 3) : -1, st: [0, 0, 0], page: null, told: '', at: 0, end: 0 }; orders.push(o); real.set(h, o); const m = mail(t, 'order', o, ''); real.set(m.h, m); E.push(m); t += 1 + gap(r, g);
      }
      r.world = { w, orders, real, E, tray: [] as Mail[], sent: [] as { at: number; o: Order; k: number; verb: string }[], both: 0, twice: 0, cur: null, seen: [] as Order[], bolt: [0, .008, .014][w], dup: [0, .12, .15][w], bolts: 0 }; r.total = n; r.dawn = t + 14000;
    },
    consts: r => ({ UNDOES: py(new Map([...AGAIN, ...ONCE].map(o => [o, AGAIN.includes(o)]))) }),
    api: r => {
      const w = () => r.world, zap = () => { if (r.rnd() < w().bolt && r.left > 0) r.strike() };
      const order = (h: Val, f: string): Order => { const o = w().real.get(h); return o?.needs ? o : raise('TypeError', `${f}() needs an order, such as letter.order, not ${typeName(h ?? null)}`) };
      const put = (q: any[], x: any) => { let i = q.length; while (i && q[i - 1].at > x.at) i--; q.splice(i, 0, x) };
      const end = (o: Order, ok: boolean, why = '') => { if (o.end) return; o.end = ok ? 1 : 2; const road = o.id % 40; if (!ok) { r.lost++; r.blame(why); r.emit('lost', { road }) } else if (o.at > o.h.at.due) { r.late++; r.blame(`the customer of order ${o.id} waited too long for an answer`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) } };
      const coming = (o: Order, k: number, verb: string) => w().sent.some((m: any) => m.o === o && m.k === k && m.verb === verb);
      /** Nothing held, and nothing on its way that would be held. */
      const clean = (o: Order) => o.st.every((s, k) => s === 3 || s === 4 || (coming(o, k, 'undo') && UNDO_OK(o.needs[k])) || (s === 0 && !coming(o, k, 'ask')));
      const holds = (o: Order) => o.needs.filter((_, k) => (o.st[k] === 1 || coming(o, k, 'ask')) && !(coming(o, k, 'undo') && UNDO_OK(o.needs[k]))).join(' and the ');
      const world = (now: number) => {
        const s = w().sent; while (s.length && s[0].at <= now) { const m = s.shift(), o: Order = m.o; if (m.verb === 'undo') { if (UNDO_OK(o.needs[m.k])) { if (o.st[m.k] !== 4) o.st[m.k] = 3 } else r.blame(`the ${o.needs[m.k]} cannot undo what they did for order ${o.id}`) } else { if (!o.st[m.k]) o.st[m.k] = o.no === m.k ? 4 : 1; const say = o.st[m.k] === 1 ? 'yes' : 'no', back = m.at + 150 + Math.floor(r.rnd() * 350); for (const at of r.rnd() < w().dup ? [back, back + 50 + Math.floor(r.rnd() * 900)] : [back]) { const x = mail(at, say, o, o.needs[m.k]); w().real.set(x.h, x); put(w().E, x) } } }
        while (w().E.length && w().E[0].at <= now) { const m = w().E.shift(); w().tray.push(m); if (m.says === 'order') { w().seen.push(m.o); r.emit('arrive', { id: m.o.id }) } }
        for (const o of w().seen) if (!o.end && o.told === 'sorry') { if (clean(o)) end(o, true); else if (now > o.at + 1500) end(o, false, `the customer of order ${o.id} was told sorry, but work for it is still going on at the ${holds(o)}`) }
      };
      const send = (o: Order, verb: Val, to: Val) => {
        const now = r.vm.now;
        if (verb === 'tell') { if (to !== 'done' && to !== 'sorry') raise('ValueError', "'tell' goes with 'done' or 'sorry'"); if (o.told && o.told !== to) { w().both++; r.blame(`the customer of order ${o.id} was told '${o.told}' and later '${to}'`); return } if (o.told) { if (to === 'done') { w().twice++; r.blame(`the customer of order ${o.id} was told 'done' twice, and paid twice`); r.emit('pay', { road: o.id % 40, late: true }) } return } o.told = to; o.at = now; if (to === 'sorry' && !o.st.includes(4)) { end(o, false, `the customer of order ${o.id} was told sorry, but no office had refused`); return } if (to === 'done') end(o, o.st.every(s => s === 1) && !o.needs.some((_, k) => coming(o, k, 'undo')), `the customer of order ${o.id} was told it is done, but the ${o.needs.filter((_, k) => o.st[k] !== 1).join(' and the ')} did not do it`); return }
        if (verb !== 'ask' && verb !== 'undo') raise('ValueError', "a letter begins with 'ask', 'undo' or 'tell'"); const k = o.needs.indexOf(to); if (k < 0) raise('ValueError', `order ${o.id} does not need ${typeof to === 'string' ? `'${to}'` : typeName(to ?? null)}. It needs: ${o.needs.join(', ')}`); put(w().sent, { at: now + 60 + Math.floor(r.rnd() * 60), o, k, verb });
      };
      return {
        is_open: () => r.left > 0,
        next_letter: vm => {
          world(vm.now); while (!w().tray.length) { const t = Math.min(w().E[0]?.at ?? Infinity, w().sent[0]?.at ?? Infinity); if (t === Infinity) { for (const o of w().orders as Order[]) if (!o.end) end(o, o.told === 'sorry' && clean(o), o.st.every(s => s === 1) ? `order ${o.id} is ready, but nobody ever told the customer` : `nobody works on order ${o.id} any more. ${holds(o) ? 'Half of it is still at the ' + holds(o) : 'Its customer still waits for an answer'}`); r.spend(1); return null } const d = Math.max(0, t - vm.now); r.waited += d; vm.sleep(d); world(vm.now) }
          r.spend(2); const m = w().tray[0]; w().cur = m.o; return m.h;
        },
        finish: (_v, [h]) => { const m = w().real.get(h); if (!m?.says) raise('TypeError', `finish() needs a letter from next_letter(), not ${typeName(h ?? null)}`); r.spend(2); const i = w().tray.indexOf(m); if (i < 0) raise('ValueError', 'that letter is already finished'); w().tray.splice(i, 1); zap(); return null },
        page: (_v, [h]) => { const o = order(h, 'page'); r.spend(3); return o.page },
        write: (_v, [h, x, p]) => {
          const o = order(h, 'write'); if (x === undefined || !(x === null || typeof x === 'string' && x.length <= 64 || typeof x === 'number' || typeof x === 'boolean' || x instanceof Tuple && x.a.length <= 8 && x.a.every(v => v === null || typeof v !== 'object'))) raise('TypeError', 'a page holds a short text, a number, or a tuple of up to 8 of them');
          const l = p === undefined || p === null ? [] : p instanceof List || p instanceof Tuple ? p.a : raise('TypeError', "post must be a list of letters, such as [('ask', 'scribes')]"); if (l.length > 8) raise('ValueError', 'at most 8 letters fit in one stroke'); for (const m of l) if (!(m instanceof Tuple) || m.a.length !== 2) raise('TypeError', "each letter in post is a pair, such as ('ask', 'scribes') or ('tell', 'done')");
          r.spend(6); w().cur = o; for (const v of ['undo', 'ask', 'tell']) for (const m of l) if (m.a[0] === v) send(o, m.a[0], m.a[1]); for (const m of l) if (!['undo', 'ask', 'tell'].includes(m.a[0])) send(o, m.a[0], m.a[1]); o.page = x; zap(); return null;
        },
        post: (_v, [h, v, to]) => { const o = order(h, 'post'); r.spend(5); w().cur = o; send(o, v, to); zap(); return null },
      };
    },
    judge: r => { const w = r.world, n = r.lost; return n || w.both || w.twice ? [n && `${n} order${n === 1 ? '' : 's'} ended wrong`, w.both && `${w.both} customer${w.both === 1 ? ' was' : 's were'} told both yes and no`, w.twice && `${w.twice} customer${w.twice === 1 ? '' : 's'} paid twice`].filter(Boolean).join(', ') : '' },
    view: r => {
      const w = r.world, a: Order[] = w.seen.slice(-40), v: number[] = []; for (let k = 0; k < 3; k++) for (const o of a) v.push([0, 4, 0, 0, 5][o.st[k]] || (w.sent.some((m: any) => m.o === o && m.k === k) ? 2 : 0)); for (const o of a) v.push(o.end === 2 ? 3 : o.end ? 4 : o.told ? 2 : 0);
      const o: Order | null = w.cur, show = (x: Val) => x === null ? 'empty' : x instanceof Tuple ? x.a.join(' ') : String(x);
      return [
        ...(a.length ? [{ kind: 'grid', label: 'Newest orders: three offices, then the customer. Green: done. Dark: refused. Bright: a letter is on its way. Red: told, but half done', w: a.length, v } as Panel] : []),
        { kind: 'cells', label: o ? `Order ${o.id}: what each office has, then the page in stone` : 'No order yet', v: o ? [...o.needs.flatMap((x, k) => [x, ['not asked', 'done', '', 'undone', 'refused'][o.st[k]]]), 'page', show(o.page).slice(0, 24)] : [], bad: o && o.end === 2 ? [1, 3, 5].filter(i => o.st[(i - 1) / 2] === 1) : [], mark: o ? [7] : [] },
        { kind: 'cells', label: 'Letters in the tray, oldest first', v: w.tray.slice(0, 30).map((m: Mail) => `${m.o.id} ${m.says}`), mark: w.tray.length ? [0] : [] },
      ];
    },
    hints: ['Look at the columns in the first panel that stop with one green field and one dark field. The third office said no. Who tells the first one?', 'Which office should be asked last, if one of the three can never undo? And after lightning, how do you know which step an order had reached?', 'Give each order a page with the step it waits for. A letter that does not answer this step is old news: only finish it. Then imagine lightning between writing the page and posting the next letter. The page says the letter was sent, and it was not. Turn the two around, and a customer may pay twice. The call write() has a way out of this.', 'steps = sorted(order.needs, key=lambda office: not UNDOES[office])\nn = page(order)   # the step this order waits for\nif letter.office == steps[n]:\n    if letter.says == \'yes\':\n        write(order, n + 1, [(\'ask\', steps[n + 1])])\n    else:\n        # one stroke: the page, an \'undo\' for each office\n        # before n, and the word to the customer\n# the first letter, the last yes, and closed orders are yours'],
    card: { name: 'Saga with compensation, and the outbox', plain: 'When several systems cannot share one transaction, do one small step at a time and know how to take each one back. Put the step that cannot be taken back last. Save the new state and the message about it in the same write.', work: 'Travel bookings, shop orders and payments across services. Temporal and AWS Step Functions run such flows. The outbox is a table in the same database as the order: a separate worker reads it and sends the messages, so one can be sent twice but never forgotten. Simplified here: a letter that leaves with the page arrives exactly once. In real life a bill also carries its own number (an idempotency key), so that the second one is thrown away.', practise: 'With SQLite: one table for orders and one for messages, both changed in one transaction, and a second small script that sends the messages and marks them as sent. Kill it in the middle', say: 'Between step one and step three, another program can see the half-finished order. How is that different from a database transaction, and what can you do about it?', twist: 'An undo can fail too. What do you do with an order that can go neither forward nor back?' },
    found: ['Hundreds of people have a new book. The others have an honest no, and no paper is missing from any shelf.', 'The bindery sends a note: "Somebody taught us years ago to cut the leather last. She never said her name, and she mended our press before she left."'],
  },
  {
    id: 'only-the-column', place: 'floor', words: ['Answered', 'Wrong or late', 'Questions waiting'],
    title: 'The wide ledger', job: 'Answer sums from a very wide ledger', need: [1, .95, .95], sizes: ['200 lines, 8 questions', '1,600 lines, 40 questions', '4,800 lines, 120 questions'], par: 1024221,
    brief: ['The great ledger of the library has 12 columns, and its lines are in order of the day. People ask for sums: all coins paid for the village Brack from day 12 to day 20, but only for parcels with a weight of 150 or more. For each question somebody carries whole pages, with all 12 columns, to look at four of them.', 'Write prepare(). It runs once, before the library opens at tick OPEN. There you may read the old ledger and carve new slabs in any shape you like. Then write total(question). question.where is village, kind or clerk. question.over and question.sum are two of the last eight columns. People choose question.least freely, so no two questions are quite the same, and each answer has a due tick.', 'After each answer the clerk goes home and a new one sits down. A new clerk knows nothing: every variable is gone, and only the old ledger and your slabs remain. Carrying costs 3 ticks for each value on the slab, and reading what you carried costs 1, as always. A text of up to 12 letters is one value, and a tuple counts everything in it.'], calls: [
      ['prepare()', 'you write this', 'Called once, before the library opens at tick OPEN. Your chance to carve slabs'],
      ['total(question)', 'you write this', 'Return the sum of the column question.sum over the lines from question.first_day to question.last_day where the column question.where is question.value and the column question.over is question.least or more'],
      ['COLUMNS', 'free', 'The names of the 12 columns, in the order they have in a line'],
      ['OPEN', 'free', 'The tick when the first question comes'],
      ['PAGES', 'free', 'How many pages the old ledger has'],
      ['old_page(n)', '20 ticks + 3 a value', 'Page n of the old ledger: a list of 40 lines, oldest day first. Each line is a tuple of 12 values'],
      ['carve(name, values)', '20 ticks + 3 a value', 'Carve a list on a new slab. Slabs stay for ever'],
      ['lift(name)', '20 ticks + 3 a value', 'Carry a slab to the desk and get its list back'],
    ],
    driver: 'if _first():\n    prepare()\nwhile _open():\n    _answer(total(_question()))\n',
    start: `# Nothing is prepared. Every question reads the old ledger from the first page.
def prepare():
    pass

def total(question):
    day = COLUMNS.index('day')
    where = COLUMNS.index(question.where)
    over = COLUMNS.index(question.over)
    wanted = COLUMNS.index(question.sum)
    answer = 0
    for n in range(PAGES):
        for line in old_page(n):
            if question.first_day <= line[day] <= question.last_day and line[where] == question.value:
                if line[over] >= question.least:
                    answer += line[wanted]
    return answer
`,
    setup(r, w) {
      const n = [200, 1600, 4800][w], q = [8, 40, 120][w], days = [10, 60, 160][w], towns = VILLAGES.slice(0, [5, 14, 24][w]), clerks = ['Ash', 'Birch', 'Hazel', 'Oak', 'Rowan', 'Yew'], rows: Val[][] = []; let kind = KINDS[0], town = towns[0], leftT = 0, leftK = 0, clerk = clerks[0], day = -1;
      for (let i = 0; i < n; i++) { const d = Math.floor(i * days / n); if (d !== day) { day = d; clerk = pick(r, clerks); leftT = 0 } if (!leftT--) { town = pick(r, towns); leftT = 5 + Math.floor(r.rnd() * 14); leftK = 0 } if (!leftK--) { kind = pick(r, KINDS); leftK = 2 + Math.floor(r.rnd() * 9) } rows.push([d + 1, town, kind, clerk, ...TOPS.map(m => 1 + Math.floor(r.rnd() * m))]) }
      const open = n * 220, step = [15000, 30000, 15000][w]; let t = open; const cols = COLS.split(' '); r.world = { w, rows, pages: Math.ceil(n / 40), slabs: new Map(), open, first: true, now: new Set(), pagesNow: new Set(), carried: 0, hist: [], last: null, step };
      for (let i = 0; i < q; i++) { const long = Math.max(2, Math.floor(days * (.06 + r.rnd() * .14))), a = 1 + Math.floor(r.rnd() * (days - long)), b = a + long, c = 1 + Math.floor(r.rnd() * 3), s = 4 + Math.floor(r.rnd() * 8), o = 4 + (s - 3 + Math.floor(r.rnd() * 7)) % 8, least = 1 + Math.ceil(TOPS[o - 4] * (.1 + .5 * r.rnd())), inside = rows.filter(x => x[0] >= a && x[0] <= b), v = pick(r, inside)[c]; question(r, t, t + step * 2.5, i % 40, { sum: cols[s], first_day: a, last_day: b, where: cols[c], value: v, over: cols[o], least }, inside.reduce((k, x) => k + (x[c] === v && (x[o] as number) >= least ? x[s] as number : 0), 0), 'question'); t += Math.floor(step * (.6 + r.rnd() * .8)) }
      r.dawn = t + step * 12;
    },
    consts: r => ({ COLUMNS: new Tuple(COLS.split(' ')), OPEN: r.world.open, PAGES: r.world.pages }),
    api: r => {
      const w = () => r.world, carry = (n: number) => { w().carried += 20 + 3 * n; r.spend(20 + 3 * n) };
      const size = (x: Val): number => typeof x === 'string' ? Math.max(1, Math.ceil(x.length / 12)) : x instanceof Tuple ? x.a.reduce((n: number, v: Val) => n + size(v), 0) : x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt ? 1 : raise('TypeError', `a slab holds numbers, texts and tuples of them, not ${typeName(x)}`);
      const name = (x: Val, f: string) => typeof x === 'string' && x.length <= 64 ? x : typeof x === 'number' ? String(x) : x instanceof Tuple && x.a.length <= 8 && x.a.every(v => typeof v === 'string' || typeof v === 'number') ? x.a.join(' ') : raise('TypeError', `${f}() needs a name for the slab: a short text, a number, or a small tuple of them`);
      return {
        _first: () => { const f = w().first; w().first = false; return f }, _open: () => r.left > 0,
        _question: vm => { r.sync(); const at = r.tray.length ? 0 : r.L[r.nextL].at - vm.now; if (at > 0) { r.waited += at; vm.sleep(at); r.sync() } const l = r.tray.shift()!; l.state = 'hand'; w().now = new Set(); w().pagesNow = new Set(); w().carried = 0; w().cur = l; return l.h },
        _answer: (vm, [x]) => { const l = w().cur; w().hist.push(w().carried); answer(r)(vm, [l.h, x]); if (r.left > 0) throw new Halt('strike'); return null },
        old_page: (_v, [n]) => { const p = int(n, 'the page', 0, w().pages - 1), a = w().rows.slice(p * 40, p * 40 + 40); carry(a.length * 12); w().pagesNow.add(p); return new List(a.map((x: Val[]) => new Tuple(x.slice()))) },
        carve: (vm, [n, x]) => { const k = name(n, 'carve'); if (w().slabs.has(k)) raise('ValueError', `there is already a slab called '${k}'. Slabs cannot be changed`); if (x === undefined || x === null || typeof x === 'string' || typeof x !== 'object') raise('TypeError', `carve() needs a list of values, not ${typeName(x ?? null)}`); if (w().slabs.size >= 6000) raise('RuntimeError', 'the library has no room for more than 6,000 slabs'); const a = vm.list(x).slice(), s = a.reduce((m: number, v: Val) => m + size(v), 0); r.spend(20 + 3 * s); w().slabs.set(k, { a, s, row: k.replace(/\d+/, '#').trim(), col: +(k.match(/\d+/)?.[0] ?? 0) }); w().last = k; w().map = null; return null },
        lift: (_v, [n]) => { const k = name(n, 'lift'), s = w().slabs.get(k); if (!s) { r.spend(20); raise('KeyError', `there is no slab called '${k}'`) } carry(s.s); w().now.add(k); w().last = k; return new List(s.a.slice()) },
      };
    },
    view: r => {
      const w = r.world, last = w.last && w.slabs.get(w.last), hist = w.hist.slice(-30), panels: Panel[] = [];
      if (w.slabs.size) {
        if (!w.map) { const rows = [...new Set([...w.slabs.values()].map((s: any) => s.row))].slice(0, 16), cols = [...new Set([...w.slabs.values()].map((s: any) => s.col))].sort((a: any, b: any) => a - b).slice(0, 70), at = new Map<string, number>(); for (const [k, s] of w.slabs) { const y = rows.indexOf(s.row), x = cols.indexOf(s.col); if (x >= 0 && y >= 0) at.set(k, y * cols.length + x) } w.map = { rows, wide: cols.length, at } }
        const v = Array(w.map.rows.length * w.map.wide).fill(0); for (const i of w.map.at.values()) v[i] = 1; for (const k of w.now) { const i = w.map.at.get(k); if (i !== undefined) v[i] = 2 } panels.push({ kind: 'grid', label: `Your slabs, one line for each kind of name. Bright: carried for this question (${w.now.size} of ${w.slabs.size})`, w: w.map.wide, v });
      } else panels.push({ kind: 'grid', label: 'Pages of the old ledger. Bright: carried for this question', w: 30, v: Array.from({ length: w.pages }, (_, i) => w.pagesNow.has(i) ? 2 : 1) });
      panels.push({ kind: 'bars', label: 'Ticks spent on carrying for each of the last questions. The line: the usual time between two questions', v: [...hist, w.carried], max: Math.max(w.step, ...hist), limit: w.step, bad: hist.flatMap((x: number, i: number) => x > w.step ? [i] : []), mark: [hist.length] });
      if (last) panels.push({ kind: 'cells', label: `Slab '${w.last}', ${last.s} values. The first ones:`, v: last.a.slice(0, 24).map((x: Val) => x instanceof Tuple ? x.a.map((y: Val) => String(js(y))).join(' ').slice(0, 18) : js(x)) });
      return panels;
    },
    hints: ['The second panel shows how many values were carried for each question. How many of them did the answer really need?', 'A page keeps a whole line together. What would a slab look like that you could carry without the other eight columns? And could you know, before you carry a slab, that none of its days is wanted?', 'Cut the ledger into blocks of a few pages, with one slab for each column of a block, and one short slab that lists the first and last day of every block. Then look at the villages in one slab: Brack, Brack, Brack, Brack, Quill, Quill. How would you say that aloud?', '# prepare: for each block, for each column\n#     carve(f\'{block} {name}\', values)\n#     words that repeat become pairs: (\'Brack\', 4), (\'Quill\', 2)\n#     (from itertools import groupby helps)\n# carve(\'contents\', [(block, first_day, last_day), ...])\n#\n# total: for block, first, last in lift(\'contents\'):\n#     skip it if the days do not fit\n#     walk the pairs of question.where and count lines as you go\n#     carry the two columns of numbers only if something matched'],
    card: { name: 'Columnar storage, run lengths and block skipping', plain: 'Keep each column together, so a question carries only the columns it names. Write repeated values once with a count. Keep the smallest and largest value of each block, and do not open blocks that cannot match.', work: 'Parquet files, ClickHouse, DuckDB, BigQuery and Snowflake. A Parquet file is cut into row groups, each column is stored apart, and the footer holds the smallest and largest values. Skipping blocks helps only when the data is sorted by something people ask for. Simplified here: the runs are the only packing, while real formats also use dictionaries and general compression.', practise: 'LeetCode 443 String Compression, 900 RLE Iterator. If you have DuckDB, write one table as CSV and as Parquet and compare the sizes and the time of one sum', say: 'Why is this shape good for sums over a year and bad for changing one line?', twist: 'Smaller blocks skip better, but the contents slab grows and every clerk must carry it. Where is the best size for tonight, and what would move it? Another way is a full copy of the ledger for each of village, kind and clerk, sorted by that word. What gets faster, and what do you pay?' },
    found: ['The clerks stop carrying whole pages. One of them asks what to do with the free evening, and nobody knows.', 'Behind the old ledger stood one narrow slab that nobody had asked for. It holds a single column: the number of lamps lit in the valley, day by day, for eleven years. Most of it is one short pair: nought, and a very large count.'],
  },
  {
    id: 'the-fire', place: 'furnace', storm: 1, boss: true, words: ['Told right', 'Wrong or late', 'Not told yet'], bad: r => r.late + r.lost,
    title: 'The fire', job: 'Count the books that get out', need: [1, .9, .9], sizes: ['2 stairs, 3 rooms, 5 hours', '5 stairs, 6 rooms, 16 hours, lightning', '8 stairs, 10 rooms, 36 hours, everything'], par: 241354,
    brief: ['Corvin Ash has seen one fire. The books were lost, and so was the list of what had been saved. Tonight there is smoke in the east wing. People carry books down the stairs, and at the foot of each stair a slip is pasted on a strip: which room, how many books, and when they left the room. The slips of one stair are in the order of time, but some stairs are slow.', 'For each hour, tell the fire crew how many books left each room, 0 too. A number is late 5,000 ticks after it could be known for certain. A wrong number sends people into a burning room, so not one may be wrong. A stair that is silent for QUIET ticks has fallen, and no more slips will come from it.', 'The fire also eats the strips. Four hours after a slip was pasted it is ash. And lightning, or a falling beam, wipes your memory again and again. Only what you save() in stone stays.'], calls: [
      ['is_open()', 'free', 'True until every number is settled'],
      ['clock()', 'free', 'The tick it is now'],
      ['STAIRS', 'free', 'How many stairs there are, from 0'], ['ROOMS', 'free', 'A tuple with the names of the rooms'],
      ['HOURS', 'free', 'How many hours you must tell, from 0'], ['HOUR', 'free', 'How many ticks one hour has'],
      ['QUIET', 'free', 'A stair with no new slip for this many ticks has fallen down'],
      ['wait()', '1 tick', 'Sleep until a new slip is pasted on any strip, but never longer than 500 ticks'],
      ['read(stair, place)', '4 ticks', 'A list of up to 40 slips from that place on. Each has .place, .time, .room and .books. An empty list means the end for now. Burnt places are left out'],
      ['save(name, values)', '150 ticks + 2 a value', 'Cut numbers, texts, lists, tuples and dicts in stone, in one stroke. The same name replaces the old one'],
      ['saved(name)', '50 ticks + 1 a value', 'Get back what was cut under that name, or None'],
      ['tell(room, hour, books)', '5 ticks', 'Tell the fire crew how many books left a room in an hour. The same number twice does no harm. A different one does'],
    ],
    start: `# Counts in memory, and tells an hour when the next one is well under way.
place = [0] * STAIRS
books = {}
hour = 0
while is_open():
    wait()
    for stair in range(STAIRS):
        for slip in read(stair, place[stair]):
            place[stair] = slip.place + 1
            key = (slip.room, slip.time // HOUR)
            books[key] = books.get(key, 0) + slip.books
    if hour < HOURS and clock() > (hour + 1) * HOUR + 1500:
        for room in ROOMS:
            tell(room, hour, books.get((room, hour), 0))
        hour += 1
`,
    setup(r, w) {
      const S = [2, 5, 8][w], R = [3, 6, 10][w], H = [5, 16, 36][w], HOUR = [4000, 6000, 7000][w], per = [6, 14, 24][w], QUIET = HOUR * 2, PAT = 5000, end = (H + 3) * HOUR, rooms = ['maps', 'songs', 'letters', 'births', 'seeds', 'stars', 'laws', 'tides', 'ghosts', 'recipes'].slice(0, R);
      const fall = new Map(shuffle(Array.from({ length: S }, (_, i) => i), r.rnd).slice(0, [0, 1, 2][w]).map((s, i) => [s, HOUR * H * (.25 + .4 * i + r.rnd() * .2)])), strips: Slip[][] = [], want = new Map<string, number>(), all: number[] = [];
      for (let s = 0; s < S; s++) {
        const a: Slip[] = [], base = 60 + r.rnd() * 300, slow = s % 2 === 0 || !w ? [] : [{ at: (.1 + .8 * r.rnd()) * H * HOUR, big: HOUR * (.9 + r.rnd() * .7) }], cut = fall.get(s) ?? Infinity; let prev = 0;
        for (let t = r.rnd() * 300; t < end; t += HOUR / per * (.4 + r.rnd() * 1.2)) { const time = Math.floor(t), at = Math.max(prev + 1, Math.floor(time + base + r.rnd() * 60 + Math.max(0, ...slow.map(q => q.big - Math.abs(time - q.at) * .7)))); if (at > cut) break; prev = at; const room = pick(r, rooms), n = 1 + Math.floor(r.rnd() * 40), k = `${room} ${Math.floor(time / HOUR)}`; want.set(k, (want.get(k) ?? 0) + n); a.push({ at, time, h: new Host('slip', { place: a.length, time, room, books: n }) }); all.push(at) }
        strips.push(a);
      }
      const ready = Array.from({ length: H }, (_, h) => Math.max(...strips.map(a => { let heard = 0; for (const x of a) { if (x.at > (h + 1) * HOUR && x.at - heard > QUIET) break; heard = x.at; if (x.time >= (h + 1) * HOUR) return x.at } return Math.max((h + 1) * HOUR, heard + QUIET) })));
      const k = [0, 4, 12][w]; r.world = { w, S, H, HOUR, QUIET, PAT, KEEP: HOUR * 4, rooms, strips, want, ready, all: all.sort((a, b) => a - b), next: 0, stone: new Map(), told: new Map(), read: Array(S).fill(0), safe: Array(S).fill(0), cuts: [], ash: 0, two: 0, bolts: Array.from({ length: k }, (_, i) => Math.floor(H * HOUR * (i + .25 + r.rnd() * .6) / k)), fuse: null, fuseMax: 14 }; r.total = R * H; r.dawn = end + 12 * HOUR;
    },
    consts: r => ({ STAIRS: r.world.S, ROOMS: new Tuple(r.world.rooms), HOURS: r.world.H, HOUR: r.world.HOUR, QUIET: r.world.QUIET }),
    reboot(r) { r.world.read = r.world.safe.slice() },
    api: r => {
      const w = () => r.world, text = (x: Val, f: string) => typeof x === 'string' && x.length <= 64 ? x : raise('TypeError', `${f}() needs a name in quotes, not ${typeName(x ?? null)}`);
      const zap = (stone = false) => { const o = w(); if (o.bolts.length % 2 && !stone && r.vm.now < (o.bolts[0] ?? 0) + o.HOUR) return; if (stone && o.bolts.length % 2 && r.vm.now >= o.bolts[0] && r.rnd() < .5) o.fuse = 0; bolt(r) };
      return {
        is_open: () => r.left > 0, clock: vm => vm.now,
        wait: vm => { r.spend(1); while (w().next < w().all.length && w().all[w().next] <= (w().slept ?? 0)) w().next++; const t = Math.min(vm.now + 500, Math.max(vm.now, w().all[w().next] ?? Infinity)); if (t > vm.now) { r.waited += t - vm.now; vm.sleep(t - vm.now) } w().slept = vm.now; return null },
        read: (vm, [s, p]) => {
          const k = int(s, 'the stair', 0, w().S - 1), from = int(p, 'the place', 0), a: Slip[] = w().strips[k]; r.spend(4); const ash = ashes(a, vm.now - w().KEEP); if (from < ash) { w().ash += ash - from; r.blame(`places ${from} to ${ash - 1} on the strip of stair ${k} were burnt before you read them`) } const o: Slip[] = []; for (let i = Math.max(from, ash); i < a.length && a[i].at <= vm.now && o.length < 40; i++) o.push(a[i]); w().read[k] = Math.max(from, ash) + o.length; zap(); return new List(o.map(x => x.h));
        },
        save: (_v, [n, x]) => { const k = text(n, 'save'); if (x === undefined) raise('TypeError', 'save() needs a name and the values to cut'); const c = copy(x); if (c.n > 20000) raise('ValueError', `that is ${c.n} values. No stone is so big`); r.spend(150 + 2 * c.n); w().stone.set(k, c); w().cuts.push(c.n); w().safe = w().read.slice(); r.emit('light', { road: w().cuts.length % 40 }); zap(true); return null },
        saved: (_v, [n]) => { const c = w().stone.get(text(n, 'saved')); r.spend(50 + (c?.n ?? 0)); return c ? copy(c.v).v : null },
        tell: (vm, [a, h, x]) => {
          const room = text(a, 'tell'); if (!w().rooms.includes(room)) raise('ValueError', `there is no room called '${room}'`); const hour = int(h, 'the hour', 0, w().H - 1), n = num(x ?? undefined, 'the number of books'), k = `${room} ${hour}`, right = w().want.get(k) ?? 0, old = w().told.get(k), road = w().rooms.indexOf(room); r.spend(5);
          if (old) { if (old.n !== n) { w().two++; old.s = 3; r.blame(`the crew was told ${old.n} books for ${room} in hour ${hour}, and later ${n}`) } }
          else { const late = vm.now - w().ready[hour] - w().PAT; w().told.set(k, { n, s: n !== right || late > 0 ? 3 : 4 }); if (n !== right) { r.lost++; r.blame(`${room} in hour ${hour} was told as ${n} books, but it was ${right}`); r.emit('lost', { road }) } else if (late > 0) { r.late++; r.blame(`${room} in hour ${hour} was told ${late} ticks too late`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) } }
          zap(); return null;
        },
      };
    },
    judge: r => { const w = r.world; return r.lost || w.two ? `${r.lost + w.two} number${r.lost + w.two === 1 ? ' was' : 's were'} wrong` : '' },
    view: r => {
      const w = r.world, now = r.vm.now, W0 = 60, step = w.HOUR / 6, from = Math.max(0, Math.floor(now / step) - W0 + 4) * step, v: number[] = [], hour = Math.floor(now / w.HOUR), h0 = Math.max(0, hour - 30), wide = Math.min(w.H, h0 + 34) - h0, t: number[] = [];
      for (let s = 0; s < w.S; s++) { const a: Slip[] = w.strips[s], ash = ashes(a, now - w.KEEP); let i = ashes(a, from); for (let c = 0; c < W0; c++) { const to = from + (c + 1) * step, i0 = i; while (i < a.length && a[i].at < to) i++; const last = i - 1; v.push(i === i0 || a[i0].at > now ? 0 : last < ash ? 5 : last < w.safe[s] ? 4 : i0 < w.read[s] ? 2 : 1) } }
      for (const room of w.rooms) for (let h = h0; h < h0 + wide; h++) t.push(w.told.get(`${room} ${h}`)?.s ?? 0);
      return [
        { kind: 'grid', label: 'The strip of each stair, newest on the right. Dark: burnt. Green: read before the last save. Bright: read, but only in memory', w: W0, v },
        { kind: 'grid', label: `What the crew was told: one line for each room, hours from ${h0}. Red: wrong or late`, w: wide, v: t },
        { kind: 'bars', label: `Values cut in stone at each save (${w.cuts.length} so far)`, v: w.cuts.slice(-40), max: Math.max(50, ...w.cuts.slice(-40)) },
      ];
    },
    hints: ['Three things can go wrong here and each has its own colour on the board. Dark fields in the first panel that were never green: burnt before you were safe. Red in the second panel: a wrong or late number. Win the small wave first, then look which one you have.', 'You know from the hills when an hour can be closed. New tonight: after lightning, which numbers would you need to go on as if nothing had happened? Write them all down, also when you last heard each stair.', 'The places you have read to and the sums you have made belong together. If one of them is saved and the other is not, some slips count twice or never. And between telling an hour and saving that it was told, which order is safe if the same number twice does no harm?', 'old = saved(\'state\')\nif old:\n    ... = old          # everything, from one stone\nelse:\n    ...                # begin with nothing\nwhile is_open():\n    wait()\n    # read each strip from its place and add to the sums\n    # close and tell every hour that is certain\n    # sometimes: save(\'state\', (all of it)). How often?'],
    card: { name: 'Stream processing with checkpoints', plain: 'A log you can read again, a snapshot that holds the position and the result together, and a rule for when a window is complete. After a crash, load the snapshot and read the rest of the log again. The answer is the same as if nothing had happened.', work: 'Flink and Kafka Streams keep their state this way, databases recover with a checkpoint and a write-ahead log, and many game servers do the same. Logs are deleted after a while, so a snapshot must be younger than the oldest line that is left. Simplified here: one stone is cut whole or not at all, a fallen stair never comes back, and one program does all the work.', practise: 'Say it as a design answer in five minutes: count clicks per minute for a million users, survive a crash, and be right. Then build the small version with files', say: 'Why is it enough to deliver the same number twice, and where would it not be enough?', twist: 'One program is no longer fast enough, so four programs share the stairs. How do they take one snapshot that fits together, without stopping?' },
    found: ['By morning the east wing is a wall and some sky. Every book on your list is standing in the wet grass, room by room, and the list is right.', 'Corvin Ash reads the list twice, sits down on the steps, and for the first time takes off the coat they always wear. It still smells of the other fire.', 'At the top of each stair hung a lamp with two flames, so old that the brass is green. Somebody had cleared those stairs years ago. Under the last lamp is one line in small, tidy handwriting: "If it burns again, do not count in your head. I counted in my head once, and said nothing."'],
  },
];
