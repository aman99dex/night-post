import { Cls, Deque, Dict, Fn, Bound, Gen, Inst, Iter, List, Native, NOKW, Prop, PSet, Static, ClassM, DONE, Tuple, raise, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { answer, Flt, gap, Host, int, js, question, shuffle, W } from '../kit.ts';

/** How many things the player's program remembers right now: one for each item in a list, dict, set or deque and for each object. A tuple of 4 or more counts one for every two values, and a text one more for every 16 letters, so packing many things into one gives nothing. Stops counting just above `max`. */
const held = (vm: VM, max: number): number => {
  const seen = new Set<any>(), todo: any[] = []; let n = 0;
  const env = (e: any) => { for (; e && !seen.has(e); e = e.up) { seen.add(e); for (const x of e.v) look(x) } };
  // Numbers and pairs of numbers are most of what a program holds, so they are counted here and never queued. That keeps remembered() quick.
  const look = (x: any) => {
    if (typeof x === 'string') { if (x.length > 16) n += Math.ceil(x.length / 16) }
    else if (typeof x !== 'object' || x === null || x instanceof Host || x instanceof Flt) return;
    else if (x instanceof Tuple) { if (x.a.length > 3) n += x.a.length > 8 ? x.a.length : (x.a.length >> 1) - 1; for (const y of x.a) if (typeof y === 'object' && y !== null || typeof y === 'string') { todo.push(x); return } }
    else todo.push(x);
  };
  for (const x of vm.g.values()) look(x); for (const f of vm.fr) env(f.env);
  for (const k of Object.keys(vm.src)) for (const x of vm.mods.get(k)?.g.values() ?? []) look(x);
  while (todo.length && n <= max) {
    const x = todo.pop(); if (seen.has(x)) continue; seen.add(x);
    if (x instanceof List || x instanceof Deque) { for (const y of x.a) { if (!(y instanceof Host && y.kind === 'pile')) n++; if (n > max) break; look(y) } }
    else if (x instanceof Tuple) { for (const y of x.a) { if (y instanceof Tuple) n++; look(y) } }
    else if (x instanceof Dict) { n += x.m.size; if (n <= max) for (const [k, y] of x.m.values()) { look(k); look(y) } }
    else if (x instanceof PSet) { n += x.m.size; if (n <= max) for (const y of x.m.values()) look(y) }
    else if (x instanceof Inst) { n++; for (const y of x.d.values()) look(y) }
    else if (x instanceof Fn) { env(x.env); for (const y of x.defs) look(y); for (const y of x.d?.values() ?? []) look(y) }
    else if (x instanceof Cls) { if (!x.sys) for (const y of x.d.values()) look(y) }
    else if (x instanceof Bound) look(x.self); else if (x instanceof Gen) env(x.fr.env); else if (x instanceof Iter) look(x.g);
    else if (x instanceof Native) { const c = x.d?.get('cache_info'); if (c instanceof Native) n += (c.fn(vm, [], NOKW) as Tuple).a[3] as number; for (const y of x.d?.values() ?? []) if (!(y instanceof Native)) look(y) } // @cache keeps answers too
    else if (x instanceof Static || x instanceof ClassM) look(x.f); else if (x instanceof Prop) look(x.get);
  }
  return n;
};
/** Looks at the memory on every `each`-th call of the world, so that the check stays cheap and falls on the same tick every time. */
const remember = (r: Run, each = 1) => { const w = r.world; if (w.calls = (w.calls ?? 0) + 1, w.calls % each) return; w.mem = held(r.vm, w.head); (w.mems ??= []).push(w.mem); if (w.mems.length > 60) w.mems.shift(); if (w.mem > w.head) raise('MemoryError', `your program remembers more than ${w.head} things at once. ${w.full}`) };
const push = (a: any[], x: any, n = 60) => { a.push(x); if (a.length > n) a.shift() };

export const storeA: Night[] = [
  {
    id: 'write-first', title: 'When the lamp goes out', job: 'Keep every promise you make tonight', need: [1, 1, .99], sizes: ['6 rooms, 20 letters', '20 rooms, 260 letters, 6 dark moments', '60 rooms, 3,000 letters, 12 dark moments'], par: 710, place: 'river', words: ['Kept', 'Late or wrong', 'In the tray'],
    brief: [
      'The stone library keeps things so that fire cannot take them. The librarian, Corvin Ash, has a number carved in stone for every room: how many books are inside. Letters ask you to move books between two rooms (letter.a loses letter.books, letter.b gains them), or ask how many books are in letter.room. Answer as things stand after every move that came before the question.',
      'The lamp here is old and goes out at bad moments. Then your program starts again from its first line and forgets every variable. The stone stays. Letters you have not confirmed or answered fall back into the tray, with the same letter.id. Once you confirm a move, it must never be lost, and it must never be done twice.',
      'There is also a paper strip. Writing a line on it is quick, but the ink stays wet until you call dry(). When the lamp goes out, some or all of the wet lines are lost, the newest first. Dry lines stay, and whatever is still on the strip afterwards is dry. In the morning Corvin asks for every room. One wrong number and the night is lost.',
    ],
    calls: [
      ...W,
      ['STRIP', 'free', 'How many lines fit on the strip'],
      ['read_stone(room)', '30 ticks', 'The number in the stone for this room'],
      ['carve(room, books)', '30 ticks', 'Put a new number in the stone. One room at a time'],
      ['note(line)', '3 ticks', 'Write one line at the end of the strip: a number, a short text, or a tuple with up to 8 values in all. The ink is wet'],
      ['dry()', '60 ticks', 'Dry all wet lines at once'],
      ['read_strip()', '10 ticks + 1 a line', 'A list of the lines on the strip, oldest first'],
      ['cut()', '20 ticks', 'Throw away every line and start an empty strip'],
      ['confirm(letter)', '3 ticks', 'Promise that this move is safe for ever'],
      ['answer(letter, books)', '3 ticks', 'Answer a question about a room'],
    ],
    start: `# Changes both numbers in the stone, then confirms.
while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        a, b, n = letter.a, letter.b, letter.books
        carve(a, read_stone(a) - n)
        carve(b, read_stone(b) + n)
        confirm(letter)
    else:
        answer(letter, read_stone(letter.room))
`,
    setup(r, w) {
      const rooms = [6, 20, 60][w], n = [20, 260, 3000][w], g = [320, 190, 44][w], due = [3000, 5000, 9000][w], strip = [40, 100, 400][w], bolts = [0, 6, 12][w];
      const stone = Array.from({ length: rooms }, () => 2000 + Math.floor(r.rnd() * 6000)), then = stone.slice(); let t = 0;
      const ask = (room: number) => question(r, t, t + due, room % 40, { what: 'count', room }, then[room]);
      for (let i = 0; i < n; i++) {
        if (r.rnd() < .12) ask(Math.floor(r.rnd() * rooms));
        else { const a = Math.floor(r.rnd() * rooms), b = (a + 1 + Math.floor(r.rnd() * (rooms - 1))) % rooms, books = 1 + Math.floor(r.rnd() * 9); then[a] -= books; then[b] += books; r.letter(t, t + due, b % 40, { what: 'move', a, b, books }) }
        t += 1 + gap(r, g);
      }
      const end = t; t += 400; for (let i = 0; i < rooms; i++) { ask(i); t += 40 }
      const on = ['carve', 'confirm', 'note', 'carve', 'confirm', 'cut'], times = Array.from({ length: bolts }, (_, i) => ({ at: Math.floor(end * (i + .3 + r.rnd() * .5) / bolts), on: on[i % 6], skip: Math.floor(r.rnd() * 3) }));
      Object.assign(r.world, { stone, strip: [] as Val[], wet: 0, cap: strip, times, truth: stone.slice(), wrong: [] as number[], waits: [] as number[], due, last: -1, gone: 0, dark: 0, op: '', sum: 0, n: 0 }); r.dawn = t + 30000;
    },
    consts: r => ({ STRIP: r.world.cap }),
    api: r => {
      const w = r.world, room = (x: Val) => int(x, 'the room', 0, w.stone.length - 1), waited = (t: number) => { push(w.waits, t); w.sum += t; w.n++ };
      const bolt = (op: string) => { const b = w.times[0]; if (!b || r.vm.now < b.at || r.left <= 0) return; if (r.vm.now < b.at + 6000 && (b.on !== op || b.skip-- > 0)) return; w.times.shift(); const keep = Math.floor(r.rnd() * (w.wet + 1)); w.gone = w.wet - keep; w.strip.length -= w.gone; w.wet = 0; w.dark++; w.op = op; r.strike() };
      const line = (x: Val, d = 0): number => x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt || (typeof x === 'string' && x.length <= 64) ? 1 : x instanceof Tuple && d < 8 ? x.a.reduce((n: number, y: Val) => n + line(y, d + 1), 0) : raise('TypeError', `a line holds numbers, short texts and tuples of them, not ${typeof x === 'string' ? 'such a long text' : typeName(x)}`);
      return {
        read_stone: (_v, [x]) => { const n = room(x); r.spend(30); w.last = n; return w.stone[n] },
        carve: (_v, [x, b]) => { const n = room(x), k = int(b, 'the number of books', 0, 1e9); r.spend(30); w.stone[n] = k; w.last = n; bolt('carve'); return null },
        note: (_v, [x]) => { const n = line(x === undefined ? raise('TypeError', 'note() needs a line to write') : x); if (n > 8) raise('ValueError', `${n} values do not fit on one line. There is room for 8`); if (w.strip.length >= w.cap) raise('RuntimeError', `the strip is full (${w.cap} lines). Make room with cut(), but only when you no longer need its lines`); r.spend(3); w.strip.push(x); w.wet++; bolt('note'); return null },
        dry: () => { r.spend(60); w.wet = 0; bolt('dry'); return null },
        read_strip: () => { r.spend(10 + w.strip.length); return new List(w.strip.slice()) },
        cut: () => { r.spend(20); w.strip = []; w.wet = 0; bolt('cut'); return null },
        confirm: (_v, [h]) => { const l = r.held(h, 'confirm'); if (l.h.at.what !== 'move') raise('ValueError', 'this letter asks for a number. Use answer(letter, books)'); r.spend(3); waited(r.vm.now - l.at); w.truth[l.h.at.a] -= l.h.at.books; w.truth[l.h.at.b] += l.h.at.books; r.deliver(l, l.road); bolt('confirm'); return null },
        answer: (vm, [h, x]) => { const l = r.held(h, 'answer'); if (l.h.at.what !== 'count') raise('ValueError', 'this letter is a move. Use confirm(letter)'); waited(vm.now - l.at); const want = r.world.want.get(l), n = l.h.at.room; r.spend(3); if (vm.eq(x === undefined ? null : x, want)) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; if (!w.wrong.includes(n)) w.wrong.push(n); r.blame(`room ${n} should hold ${want} books, but your answer was ${vm.repr(x === undefined ? null : x).slice(0, 20)}. A move was lost, or done twice`); r.emit('lost', { road: l.road }) } return null },
      };
    },
    // Batches grow to fill the time, so ticks of work are nearly the same for every good program. How long a letter waits is what good ones differ in.
    unit: 'ticks each letter waited, on average', score: r => Math.round(r.world.sum / (r.world.n || 1)),
    judge: r => r.world.wrong.length ? `${r.world.wrong.length} room${r.world.wrong.length === 1 ? '' : 's'} had the wrong number` : '',
    view: r => {
      const w = r.world, from = Math.max(0, w.strip.length - 40), t = w.strip.slice(from), dim = w.stone.flatMap((x: number, i: number) => x !== w.truth[i] ? [i] : []);
      return [
        { kind: 'cells', label: `Numbers in the stone. Dim: ${dim.length} not yet the same as what you promised${w.wrong.length ? `. Red: ${w.wrong.length} answered wrong` : ''}`, v: w.stone.slice(), dim, bad: w.wrong.slice(), mark: w.last < 0 ? [] : [w.last] },
        { kind: 'cells', label: `The strip: ${w.strip.length} of ${w.cap} lines, ${w.wet} still wet${w.dark ? `. The lamp last went out after ${w.op}() and took ${w.gone} wet line${w.gone === 1 ? '' : 's'}` : ''}`, v: t.map((x: Val) => { const y = js(x); return String(Array.isArray(y) ? y[0] : y).slice(0, 8) }), mark: t.flatMap((_: Val, i: number) => from + i >= w.strip.length - w.wet ? [i] : []) },
        { kind: 'line', label: 'How long each letter waited, in ticks', v: w.waits.slice(), limit: w.due },
      ];
    },
    hints: [
      'A move changes two rooms, but you can only carve one at a time. Look at the first wrong room. What had your program done just before the lamp went out, and what had it not done yet?',
      'After a restart, your new program must be able to tell which moves were promised. Where could it read that? And when is it safe to say confirm()?',
      'Write the move on the strip, dry it, confirm it, and carve the stone much later, many rooms at once. One dry() is enough for many lines. After a restart, read the strip first. Write the new numbers on it ("room 4 now holds 412"), not the change ("3 more"), because then reading a line twice does no harm. A letter that comes back may already be on the strip: letter.id tells you. So cut the strip only when the stone has every number and every letter on it is confirmed.',
      'now, known = {}, set()\nfor number, a, books_a, b, books_b in read_strip():\n    ...                      # what do these lines tell you?\nwhile is_open():\n    wait()\n    written = []\n    while waiting() and len(written) < STRIP // 4:\n        letter = take()\n        ...                  # answer a question from now, or the stone\n        ...                  # note a move, unless its id is known\n        written.append(letter)\n    ...                      # which comes first: dry or confirm?\n    if ...:                  # the strip is getting full\n        ...                  # which comes first: carve or cut?',
    ],
    card: {
      name: 'Write-ahead log',
      plain: 'First write down what the result will be, and make that note safe. Only then promise it. After a crash, read the notes again.',
      work: 'PostgreSQL calls it the WAL, InnoDB in MySQL calls it the redo log. One flush to disk (fsync) can cover many transactions: that is group commit. Copying the results to the data files, so that old log can go, is a checkpoint. Simplified here: a line on the strip is whole or missing, the newest lines are lost first, a number in the stone is never half carved, and one clerk does everything. A real disk promises none of this without extra care.',
      practise: 'Build a tiny key-value store in Python: append each change to a file, flush, os.fsync, then answer. Kill the process in the middle of its work, start it again, and check every key',
      say: 'Every change is written twice, once to the log and once to the data. Why is that still faster than writing the data directly?',
      twist: 'In real life the last line can be half written. How would your program notice? Look up what a checksum on each record is for.',
    },
    found: [
      'In the morning Corvin Ash walks through all the rooms with a lantern. Every number is right.',
      '"I have seen one fire," Corvin says. "The walls stood. What we lost was the knowledge of what had been inside them. So now I write first."',
      'The drying lever was broken for years, until one morning it was not. Under it somebody has scratched a small mark: a lamp with two flames.',
    ],
  },
  {
    id: 'shelves-that-split', title: 'A long way down', job: 'Find one card among thousands in a few walks', need: [1, .99, .98], sizes: ['40 letters, shelves of 8', '500 letters, shelves of 16', '5,000 letters, shelves of 32'], par: 1978925, place: 'river', words: ['Answered', 'Late or wrong', 'In the tray'],
    brief: [
      'New books come to the library in boxes, and every book has a number. For each book a card must say in which hall it stands. The cards lie on stone shelves far below, and every walk to a shelf takes 100 ticks, whether you carry one card or a full shelf.',
      'A letter brings a new book (letter.book, letter.hall), or asks for one (find: answer its hall, or None if there is no such book), or asks for a stretch (between: answer a list of the halls of all books from letter.low to letter.high, both included, in order of book number). No book comes twice.',
      'You decide what a card says and where it lies. A shelf holds up to WIDTH cards. But your program can only remember MEMORY things, so the shelves must do most of the remembering.',
    ],
    calls: [
      ...W,
      ['WIDTH', 'free', 'How many cards fit on one shelf'],
      ['MEMORY', 'free', 'How many things your program may remember. More than that raises MemoryError'],
      ['remembered()', 'free', 'How many things it remembers now: every item in a list, dict, set, deque or @cache, and every object you make. A tuple of 4 or more counts one for every two values'],
      ['new_shelf()', '5 ticks', 'Get an empty shelf. Returns its number: 0, 1, 2...'],
      ['read_shelf(shelf)', '100 ticks', 'A list of all cards on this shelf'],
      ['fill_shelf(shelf, cards)', '100 ticks', 'Replace everything on this shelf. A card is a number, a short text or a tuple of up to 4 of them'],
      ['done(letter)', '5 ticks', 'The new book has its card'],
      ['answer(letter, value)', '5 ticks', 'A hall, None, or a list of halls'],
    ],
    start: `# One card on each shelf: (book, hall, shelf for lower numbers, shelf for higher ones)
first = new_shelf()

def add(book, hall):
    shelf = first
    cards = read_shelf(shelf)
    while cards:
        number, _, lower, higher = cards[0]
        shelf = lower if book < number else higher
        cards = read_shelf(shelf)
    fill_shelf(shelf, [(book, hall, new_shelf(), new_shelf())])

def find(book):
    cards = read_shelf(first)
    while cards:
        number, hall, lower, higher = cards[0]
        if number == book:
            return hall
        cards = read_shelf(lower if book < number else higher)
    return None

def between(low, high, shelf, halls):
    cards = read_shelf(shelf)
    if cards:
        number, hall, lower, higher = cards.pop()
        if low < number:
            between(low, high, lower, halls)
        if low <= number <= high:
            halls.append(hall)
        if number < high:
            between(low, high, higher, halls)
    return halls

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        add(letter.book, letter.hall)
        done(letter)
    elif letter.what == 'find':
        answer(letter, find(letter.book))
    else:
        answer(letter, between(letter.low, letter.high, first, []))
`,
    setup(r, w) {
      const n = [40, 500, 5000][w], width = [8, 16, 32][w], g = [1500, 1800, 560][w], due = [15000, 30000, 30000][w]; let t = 0, box = 0, at = 0; const all: number[] = [], hall = new Map<number, number>(), used = new Set<number>();
      const place = (x: number) => { let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m] < x) lo = m + 1; else hi = m } return lo };
      for (let i = 0; i < n; i++) {
        const u = r.rnd(), road = Math.floor(r.rnd() * 40);
        if (u < .62 || all.length < 4) {
          if (!box) { box = 1 + Math.floor(r.rnd() * [4, 6, 40][w]); at = 1000 + Math.floor(r.rnd() * 900000) } box--; do at += 1 + Math.floor(r.rnd() * 60); while (used.has(at)); used.add(at);
          const x = 1 + Math.floor(r.rnd() * 90); hall.set(at, x); all.splice(place(at), 0, at); r.letter(t, t + due, road, { what: 'add', book: at, hall: x });
        } else if (u < .88) { const miss = r.rnd() < .15, b = miss ? 1000 + Math.floor(r.rnd() * 900000) : all[Math.floor(r.rnd() * all.length)]; question(r, t, t + due, road, { what: 'find', book: b }, hall.get(b) ?? null) }
        else { const i = Math.floor(r.rnd() * all.length), k = Math.min(all.length, i + 1 + Math.floor(r.rnd() * [4, 20, 40][w])), a = all.slice(i, k); question(r, t, t + due, road, { what: 'between', low: a[0], high: a[a.length - 1] }, a.map(b => hall.get(b)!)) }
        t += 1 + gap(r, g);
      }
      Object.assign(r.world, { shelves: [] as Val[][], width, head: [60, 150, 150][w], full: 'Put what you learn on the shelves, and read it again when you need it', trip: [] as number[], steps: 0, trips: [] as number[], path: [] as number[] }); r.dawn = t + 40000;
    },
    consts: r => ({ WIDTH: r.world.width, MEMORY: r.world.head }),
    api: r => {
      const w = r.world, shelf = (x: Val) => { const n = int(x, 'the shelf number', 0); if (n >= w.shelves.length) raise('ValueError', `there is no shelf ${n} yet. new_shelf() gives you one`); return n };
      const card = (x: Val, d = 0): void => { if (x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof Flt || (typeof x === 'string' && x.length <= 16)) return; if (x instanceof Tuple && x.a.length <= 4 && !d) { x.a.forEach(y => card(y, 1)); return } raise('TypeError', `a card holds a number, a short text, or a tuple of up to 4 of them, not ${x instanceof Tuple ? 'a tuple like this one' : typeof x === 'string' ? 'such a long text' : typeName(x)}`) };
      const walk = (n: number) => { remember(r, 4); r.spend(100); w.steps++; push(w.trip, n, 40); r.emit('fetch', { n }) }, end = () => { push(w.trips, w.steps); w.path = w.trip; w.trip = []; w.steps = 0 };
      return {
        remembered: vm => held(vm, 1e6),
        new_shelf: () => { r.spend(5); w.shelves.push([]); return w.shelves.length - 1 },
        read_shelf: (_v, [x]) => { const n = shelf(x); walk(n); return new List(w.shelves[n].slice()) },
        fill_shelf: (vm, [x, c]) => { const n = shelf(x); if (!(c instanceof List || c instanceof Tuple)) raise('TypeError', `fill_shelf() needs a list of cards, not ${typeName(c)}`); if (c.a.length > w.width) raise('ValueError', `${c.a.length} cards do not fit. A shelf holds ${w.width}`); c.a.forEach((y: Val) => card(y)); walk(n); w.shelves[n] = c.a.slice(); return null },
        done: (_v, [h]) => { const l = r.held(h, 'done'); if (l.h.at.what !== 'add') raise('ValueError', 'this letter asks something. Use answer(letter, value)'); r.spend(5); end(); r.deliver(l, l.road); return null },
        answer: (vm, [h, x]) => { const l = r.held(h, 'answer'); if (l.h.at.what === 'add') raise('ValueError', 'this letter brings a book. Use done(letter)'); end(); return answer(r, 5)(vm, [h, x]) },
      };
    },
    judge: r => r.lost ? `${r.lost} answer${r.lost === 1 ? ' was' : 's were'} wrong` : '',
    view: r => {
      const w = r.world, path = w.trip.length ? w.trip : w.path, from = Math.max(0, w.shelves.length - 60), fill = w.shelves.slice(from).map((x: Val[]) => x.length);
      return [
        { kind: 'cells', label: `Shelves you walked to for ${w.trip.length ? 'this' : 'the last'} letter`, v: path.slice(), mark: path.length ? [path.length - 1] : [] },
        { kind: 'line', label: 'Walks for each letter', v: w.trips.slice() },
        { kind: 'bars', label: `Cards on ${from ? 'the newest 60' : 'your'} shelves. ${w.width} fit on one`, v: fill, max: w.width, mark: [...new Set<number>(path)].filter(x => x >= from).map(x => x - from) },
      ];
    },
    hints: [
      'Watch the walks for each letter. Some letters need more than fifty. Now look at how full your shelves are.',
      'You pay for the walk, not for the cards. What if one shelf told you not "lower or higher", but which of 30 stretches the book is in?',
      'Keep the cards in order on well filled shelves. When a shelf is too full, move half of its cards to a new one. Then you need a list that says which shelf starts at which number. That list grows too, and one day it does not fit in your memory. But it is only a row of cards in order. Where have you just learned to keep those?',
      'def insert(shelf, level, card):\n    # returns a card for the level above if this shelf had to split\n    cards = read_shelf(shelf)\n    if level:                      # these cards are (lowest book, shelf)\n        new = insert(..., level - 1, card)\n        if new is None:\n            return None\n        card = new\n    # put the card in its place, in order\n    ...\n    if len(cards) <= WIDTH:\n        fill_shelf(shelf, cards)\n        return None\n    ...                            # half stays, half goes to a new shelf\n    return (..., other)\n\n# When the top shelf itself splits, who points at the two halves?',
    ],
    card: {
      name: 'B-tree (this one is a B+ tree)',
      plain: 'A tree with very wide nodes. Every node is one page, a full page splits in two, and the tree grows from the top, so every card is equally few walks away.',
      work: 'The normal index in PostgreSQL, MySQL and SQLite, and the directories of many file systems. Simplified here: every change walks to the shelf at once, while a database changes the page in memory, writes it to its log, and takes the page to disk later. A page is 8 KB in PostgreSQL and 16 KB in InnoDB. The upper levels usually stay in memory, so one lookup is often a single read from disk. A hash index can beat it for one exact key, but it cannot answer "from here to there".',
      practise: 'In SQLite: make a table with 100,000 rows, compare EXPLAIN QUERY PLAN for a range query before and after CREATE INDEX',
      say: 'If one page holds 300 keys, how many levels do you need for a billion rows?',
      twist: 'If every new book has a higher number than all others, each split leaves a half empty shelf behind that never fills again. How would you split at the right edge?',
    },
    found: [
      'The stairs are quiet now. Three walks, and any card in the library is in your hand.',
      'Corvin says that the old hall had one shelf for every card, and a clerk with very strong legs.',
      'There is a small room down here with a chair and a kettle. The kettle is full. Corvin has kept this library for years and did not know that there was a room.',
    ],
  },
  {
    id: 'pile-then-sort', title: 'Cards on a string', job: 'Write fast now, and still find everything later', need: [1, .99, .98], sizes: ['40 letters', '600 letters', '9,000 letters'], par: 544899, place: 'river', words: ['Answered', 'Late or wrong', 'In the tray'],
    brief: [
      'The sorter upstairs moves books all night, and every move is a new card: this book is now in this hall. Cards are bound into piles with string. A bound pile cannot be changed, only merged with another one. In a merge, when both piles have the same book, the card from the newer pile stays.',
      'write letters bring a card (letter.book, letter.hall). Often it is a book that already has an older card: the newest card is the true one. find letters ask for a hall. Answer None if the book never had a card. People ask for many books that were never here.',
      'Every pile stands in its own corner, and looking for a book in it is a walk. Around each pile is a paper band with 8 places for every card in it. You can punch holes in the band, and you can see the holes from the door, without the walk. What the holes mean is up to you.',
    ],
    calls: [
      ...W,
      ['MEMORY', 'free', 'How many things your program may remember. More than that raises MemoryError'],
      ['remembered()', 'free', 'How many things it remembers now: every item in a list, dict, set, deque or @cache, and every object you make. A tuple of 4 or more counts one for every two values. Piles are free'],
      ['bind(cards)', '40 ticks + 1 a card', 'Make a pile from a list of (book, hall), in order of book number, no book twice. Returns the pile: .number, .cards, .places'],
      ['look(pile, book)', '120 ticks', 'Walk to a pile. Returns the hall, or None if the book is not in it'],
      ['merge(newer, older)', '40 ticks + 2 a card', 'Turn two piles into one new pile, with an empty band'],
      ['books_in(pile)', '1 tick a book', 'Go through the book numbers in a pile: for book in books_in(pile)'],
      ['punch(pile, place)', '1 tick', 'Make a hole in the band. Places go from 0 to pile.places - 1. Whole numbers in this game end at 9,007,199,254,740,991, so use % early'],
      ['punched(pile, place)', '1 tick', 'True if there is a hole at this place'],
      ['done(letter)', '3 ticks', 'The card is kept'],
      ['answer(letter, hall)', '3 ticks', 'The hall, or None'],
    ],
    start: `# Every new card becomes a pile of its own. The newest pile comes first.
piles = []

def write(book, hall):
    piles.insert(0, bind([(book, hall)]))

def find(book):
    for pile in piles:
        hall = look(pile, book)
        if hall is not None:
            return hall
    return None

while is_open():
    wait()
    letter = take()
    if letter.what == 'write':
        write(letter.book, letter.hall)
        done(letter)
    else:
        answer(letter, find(letter.book))
`,
    setup(r, w) {
      const n = [40, 600, 9000][w], g = [1100, 380, 76][w], due = [15000, 20000, 60000][w], head = [20, 40, 100][w]; let t = 0; const all: number[] = [], hall = new Map<number, number>();
      for (let i = 0; i < n; i++) {
        const road = Math.floor(r.rnd() * 40), fresh = () => 10000 + Math.floor(r.rnd() * 9000000);
        if (r.rnd() < .6 || all.length < 3) { const old = all.length > 3 && r.rnd() < .25, b = old ? all[Math.floor(r.rnd() * all.length)] : fresh(), x = 1 + Math.floor(r.rnd() * 90); if (!hall.has(b)) all.push(b); hall.set(b, x); r.letter(t, t + due, road, { what: 'write', book: b, hall: x }) }
        else { const b = r.rnd() < .5 ? fresh() : all[Math.floor(r.rnd() * all.length)]; question(r, t, t + due, road, { what: 'find', book: b }, hall.get(b) ?? null) }
        t += 1 + gap(r, g);
      }
      Object.assign(r.world, { head, full: 'bind() what you have into a pile and forget it', piles: [] as any[], made: 0, near: [] as any[], seen: [] as any[], cost: [0, 0, 0, 0] }); r.dawn = t + due + 5000;
    },
    consts: r => ({ MEMORY: r.world.head }),
    api: r => {
      const w = r.world, on = new Map<Val, any>();
      const pile = (x: Val, f: string) => on.get(x) ?? raise(x instanceof Host && x.kind === 'pile' ? 'ValueError' : 'TypeError', x instanceof Host && x.kind === 'pile' ? `pile ${x.at.number} is gone. merge() turned it into a new pile` : `${f}() needs a pile, not ${typeName(x)}`);
      const make = (m: Map<number, Val>) => { const h = new Host('pile', { number: ++w.made, cards: m.size, places: m.size * 8 }), p = { h, m, holes: new Set<number>() }; on.set(h, p); w.piles.unshift(p); return h };
      const spot = (p: any, x: Val) => { const n = int(x, 'the place', 0); if (n >= p.h.at.places) raise('ValueError', `place ${n} is past the end of the band. Pile ${p.h.at.number} has places 0 to ${p.h.at.places - 1}`); return n };
      const end = () => { w.seen = w.near; w.near = [] };
      // What the time went on: walks, walks for nothing, copying in bind and merge, the paper bands.
      const pay = (k: number, n: number) => { w.cost[k] += n; r.spend(n) };
      return {
        remembered: vm => held(vm, 1e6),
        bind: (_v, [c]) => {
          if (!(c instanceof List || c instanceof Tuple)) raise('TypeError', `bind() needs a list of (book, hall) cards, not ${typeName(c)}`); if (!c.a.length) raise('ValueError', 'bind() needs at least one card'); remember(r); const m = new Map<number, Val>(); let last = -1;
          for (const x of c.a) { if (!(x instanceof Tuple) || x.a.length !== 2) raise('TypeError', `every card is a pair (book, hall), not ${typeName(x)}`); const b = int(x.a[0], 'the book', 0), h = int(x.a[1], 'the hall', 0); if (b <= last) raise('ValueError', b === last ? `book ${b} is on two cards. Keep only the newest one` : `the cards must be in order of book number, but ${b} comes after ${last}`); m.set(b, h); last = b }
          pay(2, 40 + m.size); return make(m);
        },
        look: (_v, [p, b]) => { const q = pile(p, 'look'), n = int(b, 'the book'); const x = q.m.get(n) ?? null; pay(x === null ? 1 : 0, 120); push(w.near, { h: q.h, x }); r.emit('fetch', { n: q.h.at.number }); return x },
        merge: (_v, [a, b]) => {
          const p = pile(a, 'merge'), q = pile(b, 'merge'); if (p === q) raise('ValueError', 'merge() needs two different piles'); pay(2, 40 + 2 * (p.m.size + q.m.size)); r.emit('back');
          const h = make(new Map<number, Val>([...new Map<number, Val>([...q.m, ...p.m])].sort((x: any, y: any) => x[0] - y[0]))); const made = w.piles.shift(); w.piles.splice(w.piles.indexOf(q), 1, made); w.piles.splice(w.piles.indexOf(p), 1); on.delete(a); on.delete(b); return h;
        },
        books_in: (vm, [p]) => { const it = pile(p, 'books_in').m.keys(); return new Iter(() => { const x = it.next(); if (x.done) return DONE; w.cost[3]++; vm.charge(1); return x.value }) },
        punch: (_v, [p, x]) => { const q = pile(p, 'punch'), n = spot(q, x); pay(3, 1); q.holes.add(n); return null },
        punched: (_v, [p, x]) => { const q = pile(p, 'punched'), n = spot(q, x); pay(3, 1); return q.holes.has(n) },
        done: (_v, [h]) => { const l = r.held(h, 'done'); if (l.h.at.what !== 'write') raise('ValueError', 'this letter asks for a book. Use answer(letter, hall)'); remember(r); r.spend(3); r.deliver(l, l.road); return null },
        answer: (vm, [h, x]) => { const l = r.held(h, 'answer'); if (l.h.at.what === 'write') raise('ValueError', 'this letter brings a card. Use done(letter)'); remember(r); end(); return answer(r, 3)(vm, [h, x]) },
      };
    },
    judge: r => r.lost ? `${r.lost} answer${r.lost === 1 ? ' was' : 's were'} wrong` : '',
    view: r => {
      const w = r.world, p = w.piles.slice(0, 60), near = w.near.length ? w.near : w.seen, empty = near.filter((x: any) => x.x === null).length, at = (none: boolean) => p.flatMap((x: any, i: number) => near.some((y: any) => y.h === x.h && (y.x === null) === none) ? [i] : []);
      return [
        { kind: 'bars', label: `Cards in each pile, newest on the left. ${w.piles.length} pile${w.piles.length === 1 ? '' : 's'}. The last question took ${near.length} walk${near.length === 1 ? '' : 's'}, ${empty} for nothing. Red: the book was not there`, v: p.map((x: any) => x.m.size), names: p.map((x: any) => String(x.h.at.number)), mark: at(false), bad: at(true) },
        { kind: 'bars', label: 'Where the ticks of this night went', v: w.cost.slice(), names: ['walks that found it', 'walks for nothing', 'copying cards', 'paper bands'], mark: [w.cost.indexOf(Math.max(...w.cost))] },
        { kind: 'line', label: `Things your program remembers. The limit is ${w.head}`, v: (w.mems ?? []).slice(), limit: w.head },
      ];
    },
    hints: [
      'Look at the second panel: what costs you the most? Then count the piles. For a book that was never here, your program walks to every one of them.',
      'Do you have to bind a pile for every single card? And when there are many piles, which two would you merge first, a big one with a tiny one, or two of about the same size?',
      'Three ideas. Collect cards in a dict and bind many at once. Merge the new pile with the one behind it only while that one is not much bigger, so a card is copied few times. And use the band: for each book in the pile, punch a hole at a place that you work out from its number. No hole means the book is surely not there. A hole means maybe.',
      'def store():\n    cards = sorted(recent.items())\n    recent.clear()\n    new = bind(cards)\n    while piles and ...:           # is the next pile small enough?\n        new = merge(new, piles.pop(0))\n    for book in books_in(new):\n        punch(new, ...)            # which place belongs to this book?\n    piles.insert(0, new)\n\ndef find(book):\n    if book in recent:\n        return recent[book]\n    for pile in piles:             # newest first. Why?\n        if ...:                    # worth the walk?',
    ],
    card: {
      name: 'LSM tree, with Bloom filters',
      plain: 'Collect changes in memory, write them out as sorted piles, and merge piles of similar size. A small filter for each pile says "surely not here" or "maybe here".',
      work: 'RocksDB, Cassandra, HBase and ScyllaDB store data this way, because they write a lot. The dict is called the memtable, a pile is an SSTable, and merging is compaction. Simplified here: your merge stops all other work, while real systems do it in the background, and a real memtable is protected by a write-ahead log.',
      practise: 'LeetCode 88 Merge Sorted Array, 23 Merge k Sorted Lists. Then write a Bloom filter in Python and measure how often it says maybe for a key it never saw',
      say: 'Merging more often makes one thing cheaper and another more expensive. Which ones, and how would you choose for a system that mostly writes?',
      twist: 'A book is thrown away. The piles cannot be changed, so what do you write, and when may you forget that you wrote it?',
    },
    found: [
      'Upstairs the sorter runs on, and not one card is waiting on the floor.',
      'At the bottom of the oldest pile lies a card for a book that never came back. It was lent to a post office in a dark valley, eleven years ago. The title is "On Patience".',
      'The bands were already on the piles when you came. Corvin always thought they were decoration.',
    ],
  },
  {
    id: 'two-readers', title: 'Two readers', job: 'Let people count while others move the books', need: [1, .99, .98], sizes: ['12 rooms, one reader at a time', '80 rooms, 900 letters', '800 rooms, 11,000 letters'], par: 178988, place: 'river', words: ['Answered', 'Late or wrong', 'In the tray'],
    brief: [
      'Every night Corvin counts the whole library, room by room. It takes hours, and meanwhile the porters keep moving books. A pile that moves from a room Corvin has not reached to a room already counted is never seen. For years the total has been wrong, and nobody has made a mistake.',
      'Four kinds of letters come. A move sets new numbers: letter.now holds two pairs (room, books), and both change at the same moment. open means that letter.reader begins to count. read means that this reader asks for the number of letter.room. close means that the reader leaves.',
      'Answer every read with the number the room had when that reader opened, whatever has moved since. Several readers are here at once, and each has their own moment. Nobody likes to wait: not the readers, and not the porters. And your program can only remember MEMORY things.',
    ],
    calls: [
      ...W,
      ['ROOMS', 'free', 'How many rooms there are, numbered from 0'],
      ['MEMORY', 'free', 'How many things your program may remember. More than that raises MemoryError'],
      ['remembered()', 'free', 'How many things it remembers now: every item in a list, dict, set, deque or @cache, and every object you make. A tuple of 4 or more counts one for every two values'],
      ['first_count(room)', '1 tick', 'The number in this room before the first move of the night'],
      ['done(letter)', '3 ticks', 'Finish a move, an open or a close'],
      ['answer(letter, books)', '3 ticks', 'Answer a read'],
    ],
    start: `# One number for every room, always the newest.
books = {}
for room in range(ROOMS):
    books[room] = first_count(room)

while is_open():
    wait()
    letter = take()
    if letter.what == 'move':
        for room, number in letter.now:
            books[room] = number
        done(letter)
    elif letter.what == 'open':
        done(letter)
    elif letter.what == 'read':
        answer(letter, books[letter.room])
    else:
        done(letter)
`,
    setup(r, w) {
      const rooms = [12, 80, 800][w], n = [60, 900, 11000][w], g = [160, 60, 34][w], due = [4000, 6000, 12000][w], longs = [1, 2, 2][w], live = [1, 2, 6][w];
      const first = Array.from({ length: rooms }, () => 200 + Math.floor(r.rnd() * 800)), now = first.slice(), hot = shuffle(Array.from({ length: rooms }, (_, i) => i), r.rnd).slice(0, Math.ceil(rooms / 4)); let t = 0, id = 0;
      type Reader = { id: number; long: boolean; seen: number[]; todo: number[] }; const open: Reader[] = []; let started = 0; const pick = () => r.rnd() < .5 ? hot[Math.floor(r.rnd() * hot.length)] : Math.floor(r.rnd() * rooms);
      const put = (a: Record<string, Val>) => { r.letter(t, t + due, Math.floor(r.rnd() * 40), a); t += 1 + gap(r, g) };
      for (let i = 0; i < n || open.length; i++) {
        const long = i < n && started < longs && i >= n * (started + .08) / longs;
        if (long || (i < n && open.length < live && r.rnd() < .12)) { if (long) started++; const o: Reader = { id: ++id, long, seen: now.slice(), todo: long ? Array.from({ length: rooms }, (_, k) => k) : Array.from({ length: 3 + Math.floor(r.rnd() * 8) }, pick) }; open.push(o); put({ what: 'open', reader: o.id }); continue }
        if (open.length ? w && r.rnd() < .45 : true) { const a = pick(); let b = pick(); if (a === b) b = (a + 1) % rooms; const k = 1 + Math.floor(r.rnd() * Math.min(9, now[a])); now[a] -= k; now[b] += k; put({ what: 'move', now: new Tuple([new Tuple([a, now[a]]), new Tuple([b, now[b]])]) }); continue }
        const slow = open.find(x => x.long), o = slow && r.rnd() < .5 ? slow : open[Math.floor(r.rnd() * open.length)]; if (!o.todo.length) { open.splice(open.indexOf(o), 1); put({ what: 'close', reader: o.id }); continue }
        const room = o.todo.shift()!; question(r, t, t + due, room % 40, { what: 'read', reader: o.id, room }, o.seen[room]); t += 1 + gap(r, g);
      }
      Object.assign(r.world, { rooms, first, head: [100, 700, 9000][w], full: 'Forget the numbers that no open reader can ask for any more', now: first.slice(), moved: new Array(rooms).fill(0), moves: 0, open: new Map<number, number>(), at: 0, wrong: [] as number[], since: 0, cost: new Map(['move', 'open', 'read', 'close'].map(k => [k, [] as number[]])) }); r.dawn = t + 20000;
    },
    consts: r => ({ ROOMS: r.world.rooms, MEMORY: r.world.head }),
    api: r => {
      const w = r.world, cost = (kind: string) => { push(w.cost.get(kind), r.vm.now - r.waited - w.since, 20); w.since = r.vm.now - r.waited };
      return {
        remembered: vm => held(vm, 1e6),
        first_count: (_v, [x]) => { const n = int(x, 'the room', 0, w.rooms - 1); r.spend(1); return w.first[n] },
        done: (_v, [h]) => { const l = r.held(h, 'done'); if (l.h.at.what === 'read') raise('ValueError', 'this letter asks for a number. Use answer(letter, books)'); remember(r, 40); r.spend(3); const x = l.h.at; if (x.what === 'move') { w.moves++; for (const p of x.now.a) { w.now[p.a[0]] = p.a[1]; w.moved[p.a[0]] = w.moves } } else if (x.what === 'open') w.open.set(x.reader, w.moves); else w.open.delete(x.reader); cost(x.what); r.deliver(l, l.road); return null },
        answer: (vm, [h, x]) => { const l = r.held(h, 'answer'); if (l.h.at.what !== 'read') raise('ValueError', 'this letter asks nothing. Use done(letter)'); remember(r, 40); const { reader, room } = l.h.at, want = w.want.get(l); if (reader === w.open.keys().next().value) w.at = room; if (!vm.eq(x === undefined ? null : x, want)) { push(w.wrong, room, 200); r.blame(`reader ${reader} asked for room ${room}. It held ${want} books when they opened, but your answer was ${vm.repr(x === undefined ? null : x).slice(0, 20)}`) } cost('read'); return answer(r, 3)(vm, [h, x]) },
      };
    },
    judge: r => r.lost ? `${r.lost} answer${r.lost === 1 ? ' was' : 's were'} wrong` : '',
    view: r => {
      const w = r.world, from = Math.floor(w.at / 60) * 60, v = w.now.slice(from, from + 60), first = w.open.entries().next().value as [number, number] | undefined, work = [...w.cost.values()].map((a: number[]) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
      return [
        { kind: 'cells', label: `Rooms ${from} to ${from + v.length - 1} now${first ? `. Readers here: ${w.open.size}. Reader ${first[0]} came first, ${w.moves - first[1]} moves ago. Marked: changed since then` : ''}`, v, mark: first ? v.flatMap((_: number, i: number) => w.moved[from + i] > first[1] ? [i] : []) : [], bad: w.wrong.slice(-8).flatMap((x: number) => x >= from && x < from + 60 ? [x - from] : []) },
        { kind: 'bars', label: 'Ticks your program needed for a letter of each kind, on average for the last 20', v: work, names: [...w.cost.keys()] },
        { kind: 'line', label: `Things your program remembers. The limit is ${w.head}`, v: (w.mems ?? []).slice(), limit: w.head },
      ];
    },
    hints: [
      'Look at the marked rooms. They have changed since the oldest reader came in. That reader still has to be told the old number.',
      'If you copy all rooms for every reader, you copy hundreds of numbers to save the few that will change. If the porters wait, they wait for hours. What is the smallest thing you could keep when one number changes?',
      'Never write over a number. Count the moves, and put each new number behind the old one together with the count at that time. A reader only remembers the count at which they opened, and takes the newest number that is not younger than that. Then ask: which old numbers can nobody ask for any more?',
      'moment = 0\nhistory = {}     # room -> [(moment, books), ...], oldest first\nopened = {}      # reader -> moment\n\ndef read(room, when):\n    for since, books in reversed(history[room]):\n        if ...:\n            return books\n\ndef forget():\n    # Only the oldest open reader matters. A number may go when\n    # even that reader came after ...\n    # Do not search every room. Remember what was replaced, and when,\n    # in the order in which it happened.\n    ...',
    ],
    card: {
      name: 'Snapshots with many versions (MVCC)',
      plain: 'Writers add a new version and never change an old one. A reader sees the versions from the moment they began. So readers never block writers, and writers never block readers.',
      work: 'PostgreSQL keeps old row versions in the table and VACUUM removes them. InnoDB in MySQL keeps them in the undo log and purges them. In both, one transaction that stays open for hours stops the cleaning, and old versions pile up. Oracle cleans anyway after a while, and a reader that is too slow gets the error "snapshot too old". Simplified here: every move is finished in one step, so no reader ever meets a half done or cancelled one.',
      practise: 'LeetCode 1146 Snapshot Array, 981 Time Based Key-Value Store. Then open two psql windows, use BEGIN ISOLATION LEVEL REPEATABLE READ in one and change rows in the other',
      say: 'Somebody left a transaction open on Friday. On Monday the busy tables are very large and slow. Why?',
      twist: 'Two porters each look at a snapshot, and each changes a different room because of what they saw. No room was changed twice. What can still go wrong?',
    },
    found: [
      'Corvin counts to the last room, adds it up, and sits down. For the first time in years the total is right.',
      'In the old count book somebody has put a small tick beside every wrong total. The sums were right all along. The books were walking. Under the last tick is a little lamp with two flames.',
      '"Not my tick," says Corvin. "But that was the week the kettle began to be full."',
    ],
  },
];
