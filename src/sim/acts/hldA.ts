import { Bound, Cls, Deque, Dict, Fn, Gen, Halt, Host, Inst, List, Native, NOKW, PSet, raise, Tuple, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { NAMES, VILLAGES, shuffle, gap, int, W } from '../kit.ts';

const some = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
/** take() for nights that prepare the item at the moment it is picked up. */
const taking = (r: Run, what: string, ready: (l: Letter) => void = () => { }) => () => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', `no ${what} is waiting. Call wait() first`); l.state = 'hand'; ready(l); return l.h };
const bin = (r: Run, l: Letter, why: string) => { l.state = 'gone'; r.lost++; r.blame(why); r.emit('lost', { road: l.road }) };

// ---------- short-names ----------
type Link = { id: number; owner: 'guest' | 'stranger'; to: string; name: string | null; twin: boolean; born: number };
const LETTERS = 'abcdefghijklmnopqrstuvwxyz', DIGITS = '0123456789';
/** How many of the known things (addresses, notes) the player's variables hold right now. Things inside a @cache count too, and so do other long texts, 45 characters for one: an address written backwards or cut in two still needs room. */
const inMind = (r: Run, known: { has(x: any): boolean }): Set<any> => {
  let extra = 0; const got = new Set<any>(), other = new Set<string>(), seen = new Set<any>(), todo: any[] = [...r.vm.g.values()]; for (const f of r.vm.fr) todo.push(...f.env.v);
  while (todo.length) {
    const x = todo.pop(); if (known.has(x)) { got.add(x); continue } if (typeof x === 'string') { if (x.length > 10 && !other.has(x)) { other.add(x); extra += x.length } continue } if (x === null || typeof x !== 'object' || seen.has(x)) continue; seen.add(x);
    if (x instanceof List || x instanceof Tuple || x instanceof Deque) { for (const y of x.a) todo.push(y) } else if (x instanceof Dict) { for (const [k, v] of x.m.values()) todo.push(k, v) } else if (x instanceof PSet) { for (const v of x.m.values()) todo.push(v) } else if (x instanceof Inst || x instanceof Cls) { for (const v of x.d.values()) todo.push(v) } else if (x instanceof Host) todo.push(x.at.address, x.at.note)
    else if (x instanceof Bound) todo.push(x.self); else if (x instanceof Gen) todo.push(...(x.fr?.env.v ?? []), ...(x.fr?.st ?? []))
    else if (x instanceof Fn) { for (let e = x.env; e; e = e.up) todo.push(...e.v) } else if (x instanceof Native && x.d?.has('cache_info')) { const n = x.d.get('cache_info').fn(r.vm, [], NOKW).a[3]; for (let i = 0; i < n; i++) got.add('@' + i) }
  }
  for (let i = 1; i <= (extra - 200) / 45; i++) got.add('#' + i); return got;
};
/** The stranger knows the names he was given. He changes the last character, or makes up a name of the same shape. */
const guess = (r: Run): string => {
  const mine: string[] = r.world.links.filter((k: Link) => k.owner === 'stranger' && k.name).map((k: Link) => k.name); if (!mine.length) return 'a1';
  const all = mine.join(''), pool = [/[0-9]/.test(all) ? DIGITS : '', /[a-z]/.test(all) ? LETTERS : '', /[A-Z]/.test(all) ? LETTERS.toUpperCase() : ''].join(''), n = mine[Math.floor(r.rnd() ** .5 * mine.length)];
  return r.rnd() < .5 ? n.slice(0, -1) + pool[Math.floor(r.rnd() * pool.length)] : Array.from(n, () => pool[Math.floor(r.rnd() * pool.length)]).join('');
};
const nameArg = (x: Val, call: string): string => { if (typeof x !== 'string') return raise('TypeError', `${call}() needs a short name, which is a text, not ${typeName(x)}`); if (!/^[A-Za-z0-9]{1,7}$/.test(x)) raise('ValueError', `'${x.slice(0, 20)}' does not fit on the signs. A short name has 1 to 7 characters, only a to z, A to Z and 0 to 9`); return x };
const addressArg = (r: Run, x: Val, call: string): string => typeof x === 'string' && r.world.known.has(x) ? x : raise(typeof x === 'string' ? 'ValueError' : 'TypeError', `${call}() needs an address from a request, such as request.address, not ${typeof x === 'string' ? `'${x.slice(0, 30)}'` : typeName(x)}`);

// ---------- morning-paper ----------
type Writer = { id: number; h: Host; fans: Reader[]; notes: Note[]; loud: number };
type Reader = { id: number; h: Host; follows: Writer[]; box: Note[] };
type Note = { id: number; at: number; w: Writer; h: Host; copies: number };
const PAGE = 10, BOX = 20;
const listOf = (x: Val, what: string): Val[] => x instanceof List || x instanceof Tuple || x instanceof Deque ? x.a : x instanceof PSet ? [...x.m.values()] : raise('TypeError', `${what} must be a list, not ${typeName(x)}`);
/** The note goes onto the writer's own page by itself, at the moment it was written. */
const publish = (r: Run) => { const w = r.world; while (w.nextN < w.notes.length && w.notes[w.nextN].at <= r.vm.now) { const n: Note = w.notes[w.nextN++]; n.w.notes.push(n) } while (w.jumps.length && w.jumps[0].at <= r.vm.now) { const { w: x, fans } = w.jumps.shift(); for (const p of fans as Reader[]) if (!p.follows.includes(x)) { p.follows.push(x); x.fans.push(p) } x.h.at.readers = x.fans.length; r.emit('heat', { n: .6 }) } };
/** The newest ten, or what is wrong with them. */
const readPaper = (r: Run, p: Reader, x: Val[], came: number): string => {
  const got: Note[] = [], fresh = came - r.world.fresh; for (const h of x) { const n: Note | undefined = r.world.real.get(h); if (!n || !n.h.at.writer) return `it held ${typeName(h)}, which is not a note`; got.push(n) }
  for (let i = 0; i < got.length; i++) { if (got.indexOf(got[i]) !== i) return `note ${got[i].id} was in it twice`; if (!p.follows.includes(got[i].w)) return `it had a note by ${got[i].w.h.at.name}, and this reader does not follow them`; if (i && got[i].id > got[i - 1].id) return 'the notes were not in order, newest first' }
  if (got.length > PAGE) return `it had ${got.length} notes, and a paper has at most ${PAGE}`; const end = got.length === PAGE ? got[PAGE - 1].id : -1;
  for (const w of p.follows) for (let i = w.notes.length - 1; i >= 0 && w.notes[i].id > end; i--) if (w.notes[i].at <= fresh && !got.includes(w.notes[i])) return `note ${w.notes[i].id} by ${w.h.at.name} was missing`; return '';
};

// ---------- half-a-word ----------
const TOP = 5, KEYS = 4, KEYGAP = 1500, TOOLATE = 1000;
/** Somebody at the machine. They type a letter every 150 ms and stop as soon as they see their name. */
type Typist = { k: number; road: number; done: boolean; keys: number; slow: number; last: string[] };
type Tick = { at: number; p: Typist; what: 'type' | 'leave' | 'pick' };
const plan = (w: any, e: Tick) => { let a = w.nextQ, b = w.q.length; while (a < b) { const m = (a + b) >> 1; if (w.q[m].at <= e.at) a = m + 1; else b = m } w.q.splice(a, 0, e) };
/** Everything the people at the machine did until now. */
const people = (r: Run) => {
  const w = r.world; while (w.nextQ < w.q.length && w.q[w.nextQ].at <= r.vm.now) {
    const { at, p, what }: Tick = w.q[w.nextQ++], name: string = w.all[p.k];
    if (what === 'pick') { w.count[p.k]++; w.asked.set(p.k, (w.asked.get(p.k) ?? 0) + 1); r.tray.push({ h: new Host('item', { kind: 'pick', name }), at, due: at, road: p.road, state: 'tray' }); continue } if (p.done) continue;
    if (what === 'type') { p.keys++; w.keys++; const typed = name.slice(0, p.keys), l: Letter = { h: new Host('item', { kind: 'key', typed, due: at + TOOLATE }), at, due: at + TOOLATE, road: p.road, state: 'tray' }; r.byHost.set(l.h, l); w.who.set(l, p); r.tray.push(l); p.slow++; r.emit('arrive', { at }); plan(w, p.keys < KEYS ? { at: at + KEYGAP, p, what } : { at: at + TOOLATE + 1, p, what: 'leave' }); continue }
    p.done = true; w.ends[KEYS]++; const n = w.asked.get(p.k) ?? 0, why = p.slow ? `${p.slow} of ${KEYS} answers came later than ${TOOLATE / 10} ms, or not at all` : `it was never among the names on the machine${n > 2 ? `. ${n} people have picked it today` : ''}`; w.last = { typed: name.slice(0, KEYS), names: p.last, want: name, why };
    if (p.slow) r.late++; else r.lost++; r.blame(`somebody typed '${name.slice(0, KEYS)}', wanted '${name}' and gave up: ${why}`); r.emit('lost', { road: p.road }); plan(w, { at: at + 10000, p, what: 'pick' });
  }
};

// ---------- nearest-cart ----------
type Cart = { id: number; x: number; y: number; gone: number; sent: number; seen: number };
/** The 26 free carts closest to a rider, for the board. */
const near = (r: Run, p: { x: number; y: number }) => { const got: { d: number; x: number; y: number; id: number }[] = []; for (const c of r.world.carts as Cart[]) { if (c.sent < Infinity || c.seen < 0) continue; const d = far(c, p); if (got.length === 26 && d >= got[25].d) continue; let i = got.length; while (i && got[i - 1].d > d) i--; got.splice(i, 0, { d, x: c.x, y: c.y, id: c.id }); if (got.length > 26) got.pop() } return got };
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export const hldA: Night[] = [
  {
    id: 'short-names', place: 'office', words: ['Answered', 'Late or wrong', 'Waiting'],
    title: 'Short names', job: 'Give every long address a short name', need: [1, .97, .97], sizes: ['60 requests', '900 requests, and a stranger', '6,000 requests, and one famous name'], par: 1808,
    brief: [
      'Isolde Fenn plans a whole country on paper. Before she draws a line, she asks "how many?" Tonight it is addresses. They are too long to paint on a sign, so people bring you an address and want a short name for it. Later, visitors bring the short name and want the address.',
      'A name has 1 to 7 letters and digits. Everybody gets a name of their own, even when two people bring the same address, because an owner may move later. From then on that one name must lead to the new house, and all the others must not.',
      `A stranger asks for names too. He looks at the ones he gets and tries others like them. He must never reach somebody else's address. A name that does not exist gets the answer None.`,
      'Ten ticks are one millisecond. The archive takes 5 ms for each trip and a visitor waits 150 ms at most. The other requests may take 300 ms. Your program may keep addresses in its own memory, but only ROOM of them. Names are short, and you may keep as many of those as you like.'],
    calls: [...W.slice(0, 1), ['wait()', '1 tick', 'Sleep until a request is waiting'], ['take()', '2 ticks', "Pick up the oldest request. .kind is 'new' (with .address), 'open' (with .name) or 'move' (with .name and the new .address)"], ['store(name, address)', '50 ticks', 'Write a name in the archive. False if somebody already has that name, and then nothing is written'], ['look_up(name)', '50 ticks', 'Walk to the archive and read the address for a name. None if there is no such name'], ['change(name, address)', '50 ticks', 'Write a new address for a name that exists'], ['reply(request, answer=None)', '5 ticks', "Finish a request. A 'new' wants its name, an 'open' wants the address or None, a 'move' wants nothing"], ['ROOM', 'free', 'How many addresses your program may hold in its own memory'], ['import random', 'free', 'random.randint(a, b), random.choice(text) and random.random() work here']],
    start: `# Numbers the names 1, 2, 3 and asks the archive every time.
count = 0
while is_open():
    wait()
    request = take()
    if request.kind == 'new':
        count += 1
        name = str(count)
        store(name, request.address)
        reply(request, name)
    elif request.kind == 'open':
        reply(request, look_up(request.name))
    else:
        change(request.name, request.address)
        reply(request)
`,
    setup(r, w) {
      const n = [60, 900, 6000][w], g = [110, 62, 46][w], room = [20, 60, 150][w], links: Link[] = [], known = new Set<string>();
      Object.assign(r.world, { links, known, room, shelf: new Map<string, string>(), used: 0, trips: 0, opened: new Map(), given: [], visits: [], wait: [], walked: false, doubles: 0, peek: 0, of: new Map<Letter, Link>(), odd: new Set<Letter>(), tries: [], oops: '' });
      const address = () => { const a = `${1 + Math.floor(r.rnd() * 900)} ${pick(r, NAMES)} House, by the ${pick(r, ['old mill', 'ferry', 'chapel', 'long wall', 'salt store', 'third bridge'])}, ${pick(r, VILLAGES)}`; known.add(a); return a };
      const hot: Link[] = [], popular = address(); let star: Link | null = null, t = 0, me = 0;
      const ask = (owner: Link['owner'], to: string) => { const k: Link = { id: links.length, owner, to, name: null, twin: false, born: t }; links.push(k); const l = r.letter(t, t + 3000, k.id % 40, { kind: 'new', address: to }, 'request'); r.world.of.set(l, k); hot.push(k); if (hot.length > room * .75) hot.splice(Math.floor(r.rnd() * r.rnd() * hot.length), 1) };
      for (let i = 0; i < n; i++) {
        const old = links.filter((k, j) => j < 400 || t - k.born > 3500).filter(k => t - k.born > 3500 && k.owner === 'guest'), u = r.rnd();
        if (i < [8, 25, 60][w] || u < .1) ask('guest', r.rnd() < .06 ? popular : address());
        else if (w && u < .115 && t - me > 4000) { me = t; ask('stranger', address()); ask('stranger', address()); i++ }
        else if (w && u < .19 && me) r.world.odd.add(r.letter(t, t + 1500, 39, { kind: 'open', name: null }, 'request'));
        else if (u < .215 && old.length) { const k = r.rnd() < .7 && star ? star : pick(r, old), to = address(); r.world.of.set(r.letter(t, t + 3000, k.id % 40, { kind: 'move', name: null, address: to }, 'request'), k) }
        else if (old.length) { if (!star || r.rnd() < 1 / [30, 200, 700][w]) star = old[Math.max(0, old.length - 1 - Math.floor(r.rnd() * 12))]; const warm = hot.filter(k => t - k.born > 3500 && k.owner === 'guest'), v = r.rnd(), k = v < [.3, .3, .42][w] ? star : v < .86 && warm.length ? pick(r, warm) : pick(r, old); r.world.of.set(r.letter(t, t + 1500, k.id % 40, { kind: 'open', name: null }, 'request'), k) }
        else ask('guest', address());
        t += 1 + gap(r, g);
      }
      r.dawn = t * 4 + 60000;
    },
    consts: r => ({ ROOM: r.world.room }),
    api: r => {
      const w = r.world, trip = () => { r.spend(50); w.trips++ };
      return {
        take: taking(r, 'request', l => {
          const a = l.h.at, k: Link | undefined = w.of.get(l); w.walked = false; w.wait.push(r.tray.length); if (w.wait.length > 80) w.wait.shift(); if (w.odd.has(l)) { a.name = guess(r); w.tries.push([a.name, false]); if (w.tries.length > 9) w.tries.shift() } else if (a.kind !== 'new') a.name = k!.name;
          if (++w.peek % 8 === 0) { const got = inMind(r, w.known).size; w.used = got; if (got > w.room + 5) raise('MemoryError', `your program holds ${got} addresses or other long texts, and there is only room for ${w.room}. Let go of some`) }
        }),
        store: (_v, [x, to]) => { const n = nameArg(x, 'store'), a = addressArg(r, to, 'store'); trip(); if (w.shelf.has(n)) return false; w.shelf.set(n, a); return true },
        look_up: (_v, [x]) => { if (typeof x !== 'string') raise('TypeError', x === null ? 'look_up() was given None. This visitor has no name to show, because the owner never got one' : `look_up() needs a short name, not ${typeName(x)}`); trip(); w.walked = true; return w.shelf.get(x) ?? null },
        change: (_v, [x, to]) => { const n = nameArg(x, 'change'), a = addressArg(r, to, 'change'); trip(); if (!w.shelf.has(n)) raise('ValueError', `there is no name '${n}' in the archive`); w.shelf.set(n, a); return null },
        reply: (_v, [h, x]) => {
          const l = r.held(h, 'reply'), a = l.h.at, k: Link = w.of.get(l); x ??= null; r.spend(5);
          if (a.kind === 'new') {
            const n = nameArg(x, 'reply'); if (!w.shelf.has(n)) raise('ValueError', `the name '${n}' is not in the archive. Store it first`);
            const twin = w.links.find((o: Link) => o !== k && o.name === n); k.name = n; w.given.push(k); if (twin) { k.twin = true; w.doubles++; r.blame(`the name '${n}' now belongs to two people`) } r.deliver(l, l.road); r.emit('link', { road: k.id % 40, n: (k.id * 7 + 1) % 40 }); return null;
          }
          if (a.kind === 'move') { k.to = a.address; if (w.shelf.get(k.name) !== a.address) { bin(r, l, `the owner of '${k.name}' moved, but the archive still has the old address`); return null } r.deliver(l, l.road); return null }
          w.visits.push([a.name, w.walked]); if (w.visits.length > 250) w.visits.shift();
          if (w.odd.has(l)) { const v: Link | undefined = x === null ? undefined : w.links.find((o: Link) => o.name === a.name && o.owner === 'guest'); if (v) { const t = w.tries.findLast((t: any) => t[0] === a.name); if (t) t[1] = true; if (!w.opened.has(v.id)) w.opened.set(v.id, a.name); r.blame(`the stranger guessed the name '${a.name}' and read somebody else's address`); r.emit('dark', { road: v.id % 40 }) } r.deliver(l, l.road); return null }
          if (x === k.to) { r.deliver(l, l.road); return null }
          const why = a.name === null ? 'a visitor came for an address that never got a name' : k.twin || w.links.some((o: Link) => o !== k && o.name === a.name) ? `a visitor opened '${a.name}' and came to the wrong house, because two people have that name` : x === null ? `a visitor opened '${a.name}' and was told it does not exist` : `a visitor opened '${a.name}' and was sent to an address the owner has left`; w.oops = `. The last wrong visit: ${why}`; bin(r, l, why); return null;
        },
      };
    },
    judge: r => [r.world.doubles && `${r.world.doubles} names belong to two people`, r.world.opened.size && `the stranger guessed ${r.world.opened.size} private names`].filter(Boolean).join(', '),
    unit: 'trips to the archive', score: r => r.world.trips, bad: r => r.late + r.lost + r.world.opened.size + r.world.doubles,
    view: r => {
      const w = r.world, tries: [string, boolean][] = w.tries, given: Link[] = w.given.slice(tries.length ? -9 : -18), c = new Map<string, [number, boolean]>(); for (const [n, walked] of w.visits) if (n !== null && w.shelf.has(n)) c.set(n, [(c.get(n)?.[0] ?? 0) + 1, walked]);
      const top = [...c].sort((a, b) => b[1][0] - a[1][0]).slice(0, 14), at = (f: (k: Link) => boolean) => given.flatMap((k, i) => f(k) ? [i] : []);
      return [
        { kind: 'cells', label: tries.length ? `The ${given.length} newest names (marked: they belong to the stranger), and then the names he tried. Red: he got in, or two people have it` : 'The newest names you gave out. Red: two people have it', v: [...given.map(k => k.name), '|', ...tries.map(t => t[0])].slice(0, tries.length ? 40 : given.length), mark: at(k => k.owner === 'stranger'), bad: [...at(k => k.twin || w.opened.has(k.id)), ...tries.flatMap((t, i) => t[1] ? [given.length + 1 + i] : [])] },
        { kind: 'bars', label: `The most opened names. Red: the last visit cost a trip. Your memory holds ${w.used} of ${w.room} addresses`, v: top.map(x => x[1][0]), names: top.map(x => x[0]), bad: top.flatMap((x, i) => x[1][1] ? [i] : []) },
        { kind: 'line', label: `Requests waiting${w.oops}`, v: w.wait.slice() },
      ] as Panel[];
    },
    hints: [
      'Look at the marked names on the board, and then at the names the stranger tries. What would you try next, if you were the stranger?',
      'Isolde asks: how many names of 7 letters and digits are there? And how many will you give out tonight? If you choose from all of them without a pattern, how often does a guess hit?',
      'Even a name without a pattern can already be taken, and store() tells you so. Later the trouble is a different one: most visitors want the same few names, and every one of them sends you to the archive. Which addresses should stay with you, and what must happen to them when an owner moves?',
      `near = {}   # name -> address

name = ...            # 7 random characters
while not store(name, request.address):
    name = ...        # taken, so try again

# open: look in near first, then in the archive
# before near is larger than ROOM: which one goes?
# move: change the archive, and then ...`],
    card: {
      name: 'URL shortener: random ids, a write that checks, and a cache',
      plain: 'Pick a random name from a very large space, let the archive refuse a name that is taken, and keep the few popular addresses close, because there are far more reads than writes.',
      work: 'Short links in messages, invite codes, shared documents, order numbers in web addresses. Numbers that count up also tell strangers how much business you do.',
      practise: 'LeetCode 535 Encode and Decode TinyURL, 146 LRU Cache. In real SQL: a unique key and INSERT ... ON CONFLICT DO NOTHING, then look at how many rows were written',
      say: 'With small letters and digits there are 36^7 names of 7 characters, about 78 billion. After roughly 330,000 random ones, two are the same with a chance of one half. Why so early, and why does it not hurt you?',
      twist: 'Tonight one program does one thing at a time, so a slow trip makes everybody wait. In real life there are twenty programs that wait for many trips at once, each with its own memory, and an owner moves. How long may a visitor still see the old house? (In real code take random names from the module secrets, not random. And a name that is hard to guess is still not a lock.)' },
    found: [
      'The signs are up. Every one of them is short enough to read from a moving cart.',
      'On the back of the oldest plan somebody has drawn a lamp with two flames. Isolde says it was there when she took over the room.'],
  },
  {
    id: 'morning-paper', place: 'network', words: ['Read in time', 'Late or wrong', 'Waiting'],
    title: 'The morning paper', job: 'Give every reader their own newest notes', need: [1, .98, .98], sizes: ['20 readers, 8 writers', '300 readers, 60 writers', '4,000 readers, 400 writers, and somebody becomes famous'], par: 544581,
    brief: [
      'In the paper country everybody follows a few writers, and everybody wants one page in the morning: the 10 newest notes by the writers they follow, newest first. Isolde asks: how many write, how many read, and how often?',
      `When a writer finishes a note, it is on the writer's own page at once, and you get an item 'note'. You do not have to do anything with it. Every reader also has a box beside the door. Copies of all earlier notes are already in the boxes. New ones get there only if you put them there. Your program may remember notes too, but no more than ROOM of them from one paper to the next.`,
      `An item 'open' is a reader who wants the paper. It must be there within 300 ms, which is 3,000 ticks. A note younger than FRESH may be missing. An older one may not, and no note may be in the paper twice.`,
      'Some writers have many more readers than others, and that can change in the middle of the night. A reader who has just started to follow somebody has none of the earlier notes in the box.'],
    calls: [...W.slice(0, 2), ['wait()', '1 tick', 'Sleep until something is in the tray'], ['take()', '2 ticks', "Pick up the oldest item. .kind is 'open' (with .reader) or 'note' (with .note and .writer)"], ['follows(reader)', '20 ticks', 'The list of writers this reader follows. writer.readers is how many readers a writer has right now'], ['page(writer)', '50 ticks', "The 10 newest notes on a writer's own page, newest first. Every note has .id and .writer, and a newer note has a higher id"], ['readers_of(writer)', '20 ticks', 'The list of all readers of a writer'], ['put(note, readers)', '20 ticks, and 2 for each reader', 'Put a copy of a note into the box of every reader in a list'], ['box(reader)', '50 ticks', "The 20 newest notes in a reader's box, newest first"], ['reply(item, notes)', '10 ticks', "Finish an 'open': a list of the 10 newest notes, newest first"], ['FRESH', 'free', 'A note younger than this may still be missing from a paper'], ['ROOM', 'free', 'How many notes your program may keep in its variables from one paper to the next']],
    start: `# Reads the page of every writer this reader follows.
while is_open():
    wait()
    item = take()
    if item.kind == 'open':
        notes = []
        for writer in follows(item.reader):
            notes.extend(page(writer))
        notes.sort(key=lambda note: note.id, reverse=True)
        reply(item, notes[:10])
`,
    setup(r, w) {
      const nR = [20, 300, 4000][w], nW = [8, 60, 400][w], opens = [30, 250, 700][w], g = [1400, 1000, 1130][w], each = [3, 10, 14][w], real = new Map<Host, any>();
      const nm = shuffle(NAMES.slice(), r.rnd), writers: Writer[] = Array.from({ length: nW }, (_, id) => ({ id, h: null as any, fans: [], notes: [], loud: 0 })), readers: Reader[] = Array.from({ length: nR }, (_, id) => ({ id, h: null as any, follows: [], box: [] }));
      const stars = writers.slice(0, [0, 1, 2][w]), later = writers.slice(stars.length, stars.length + [0, 0, 3][w]), usual = writers.slice(stars.length);
      for (const p of readers) { const f = new Set<Writer>(); while (f.size < each) f.add(usual[Math.floor(r.rnd() * usual.length)]); for (const x of stars) if (r.rnd() < [0, .9, .5][w]) f.add(x); p.follows = shuffle([...f], r.rnd); for (const x of f) x.fans.push(p) }
      writers.forEach(x => { x.h = new Host('writer', { name: nm[x.id], readers: x.fans.length }); real.set(x.h, x) }); readers.forEach(p => { p.h = new Host('reader', { name: nm[nm.length - 1 - p.id % 1000] + (p.id >= 1000 ? ' ' + (1 + Math.floor(p.id / 1000)) : '') }); real.set(p.h, p) });
      const span = opens * g, notes: Note[] = [], jumps = later.map((x, i) => ({ at: Math.round(span * (.2 + .22 * i)), w: x, fans: readers.filter(() => r.rnd() < .5) })), write = (x: Writer, at: number) => notes.push({ id: 0, at, w: x, h: null as any, copies: 0 });
      for (const x of usual) for (let i = 0; i < 3; i++) write(x, -Math.floor(r.rnd() * 4000000) - 1); for (const x of stars) for (let i = 0; i < 4; i++) write(x, -Math.floor(r.rnd() * 60000) - 1);
      for (let t = 0; t < span; t += 1 + gap(r, [2500, 1800, 1400][w])) write(pick(r, usual), t); for (const x of stars) for (let t = gap(r, 4000); t < span; t += 5000 + gap(r, 5000)) write(x, t); for (const j of jumps) for (let t = j.at % 9000; t < span; t += 6000 + gap(r, 6000)) write(j.w, t);
      notes.sort((a, b) => a.at - b.at); notes.forEach((n, i) => { n.id = i + 1; n.h = new Host('note', { id: n.id, writer: n.w.h }); real.set(n.h, n) });
      Object.assign(r.world, { real, writers, readers, notes, jumps, nextN: 0, fresh: 20000, stars, last: null, wait: [], of: new Map<Letter, Reader>(), trip: 0, trips: 0, room: 100, now: new Set<Val>(), peek: 0, wrong: 0, oops: '' });
      while (r.world.nextN < notes.length && notes[r.world.nextN].at < 0) { const n = notes[r.world.nextN++]; n.w.notes.push(n); for (const p of n.w.fans) p.box.push(n) } for (const p of readers) p.box = p.box.slice(-BOX);
      for (const n of notes) if (n.at >= 0) { const l = r.letter(n.at, n.at, 0, { kind: 'note', note: n.h, writer: n.w.h }, 'item'); delete l.h.at.due }
      for (let i = 0, t = 1500; i < opens; i++) { const p = pick(r, readers); r.world.of.set(r.letter(t, t + 3000, p.id % 40, { kind: 'open', reader: p.h }, 'item'), p); t += Math.round(g * .4) + gap(r, g * .6) }
      r.total = opens; r.dawn = span * 5 + 60000;
    },
    consts: r => ({ FRESH: r.world.fresh, ROOM: r.world.room }),
    api: r => {
      // Notes read for the last paper are still lying around in the player's variables, and that is no memory.
      const w = r.world, hand = (a: Note[]) => new List(a.map(n => (w.now.add(n.h), n.h))), tidy = () => { if (++w.peek % 2 === 0) { let n = 0; for (const x of inMind(r, { has: (x: any) => x instanceof Host && x.kind === 'note' })) if (!w.now.has(x)) n++; if (n > w.room) raise('MemoryError', `your program still holds ${n} notes from earlier papers, and there is only room for ${w.room}. The boxes and the pages are the place for them`) } w.now.clear() };
      const who = (h: Val, call: string, k: 'reader' | 'writer' | 'note'): any => h instanceof Host && h.kind === k ? w.real.get(h) : raise('TypeError', `${call}() needs a ${k}, not ${h === undefined ? 'nothing' : typeName(h)}`);
      return {
        take: taking(r, 'item', l => { publish(r); if (l.h.at.kind === 'note') { l.state = 'gone'; w.now.add(l.h.at.note) } else { tidy(); w.trip = 0; w.wait.push(r.tray.length); if (w.wait.length > 80) w.wait.shift() } }),
        follows: (_v, [h]) => { const p: Reader = who(h, 'follows', 'reader'); w.trip++; r.spend(20); publish(r); return new List(p.follows.map(x => x.h)) },
        readers_of: (_v, [h]) => { const x: Writer = who(h, 'readers_of', 'writer'); r.spend(20); publish(r); return new List(x.fans.map(p => p.h)) },
        page: (_v, [h]) => { const x: Writer = who(h, 'page', 'writer'); w.trip++; r.spend(50); publish(r); return hand(x.notes.slice(-PAGE).reverse()) },
        box: (_v, [h]) => { const p: Reader = who(h, 'box', 'reader'); w.trip++; r.spend(50); publish(r); return hand(p.box.slice().reverse()) },
        put: (_v, [h, x]) => {
          const n: Note = who(h, 'put', 'note'), to: Reader[] = listOf(x, 'the readers').map(q => who(q, 'put', 'reader')); w.last = { n, to: to.length }; n.copies += to.length;
          for (const p of to) if (!p.box.includes(n)) { let i = p.box.length; while (i && p.box[i - 1].id > n.id) i--; p.box.splice(i, 0, n); if (p.box.length > BOX) p.box.shift() }
          r.emit('link', { road: n.w.id % 40, n: (to[0]?.id ?? 0) % 40 }); r.spend(20 + 2 * to.length); publish(r); return null;
        },
        reply: (_v, [h, x]) => {
          const l = r.held(h, 'reply'), p: Reader = w.of.get(l); w.trips = w.trip; r.spend(10); publish(r); const why = readPaper(r, p, listOf(x, 'the paper'), l.at);
          if (why) { w.wrong++; w.oops = `. Wrong papers: ${w.wrong}. In the last one, ${why}`; bin(r, l, `the paper for ${p.h.at.name} was wrong: ${why}`) } else { if (r.vm.now > l.due) r.blame(`${p.h.at.name} waited ${Math.round((r.vm.now - l.at) / 10)} ms for a paper`); r.deliver(l, l.road) } return null;
        },
      };
    },
    view: r => {
      const w = r.world, few: Writer[] = w.writers.slice(0, 10), last: { n: Note; to: number } | null = w.last, own = last && !few.includes(last.n.w) ? [last.n.w] : [], left = [...few, ...own], share = last ? Math.max(1, Math.round(40 * last.to / w.readers.length)) : 0, big = !!last && last.to > 1000;
      return [
        { kind: 'graph', label: last ? `The last copies: a note by ${last.n.w.h.at.name} went into ${last.to} boxes. Each dot on the right is ${Math.max(1, Math.round(w.readers.length / 40))} readers` : 'Writers on the left, readers on the right. Nothing was copied yet', nodes: [...left.map((x, i) => ({ x: .06, y: (i + 1) / (left.length + 1), name: String(x.h.at.name), s: last?.n.w === x ? (big ? 3 : 2) : 0 })), ...Array.from({ length: 40 }, (_, i) => ({ x: .8 + .15 * (i % 4) / 3, y: (1 + Math.floor(i / 4)) / 11, s: i < share ? (big ? 3 : 1) : 0 }))], edges: last ? Array.from({ length: share }, (_, i) => ({ a: left.indexOf(last.n.w), b: left.length + i, s: big ? 3 : 2 })) : [] },
        { kind: 'bars', label: 'How many readers they have right now. Marked: their notes were copied into boxes. Red: more than 1,000 times each', v: few.map(x => x.fans.length), names: few.map(x => String(x.h.at.name)), bad: few.flatMap((x, i) => x.notes.slice(-6).some(n => n.copies > 1000) ? [i] : []), mark: few.flatMap((x, i) => x.notes.slice(-6).some(n => n.copies) ? [i] : []) },
        { kind: 'line', label: `Items waiting in the tray. The last paper took ${w.trips} trip${w.trips === 1 ? '' : 's'}${w.oops}`, v: w.wait.slice() },
      ] as Panel[];
    },
    hints: [
      'Count the trips for one paper: one for every writer the reader follows, and then a long list to sort. How many papers are opened for every note that is written?',
      'What if the work was done when the note is written, so that opening the paper is one trip to one box? Try it. Then look at the red bars: what does one note cost now, and who wrote it?',
      'Both ways are good, for different writers. Copies are cheap for a writer with 100 readers. For a writer with 2,000, let the readers come to the page. Print writer.readers for some writers before you choose the limit, and decide at the moment you need it, because the numbers change. And think about the notes that were copied before somebody became famous.',
      `# note:
#   if the writer has few readers: put it into their boxes
#   otherwise: do nothing
# open:
#   start with the box
#   for every writer the reader follows who has many readers:
#       add the page of that writer
#   the same note can now be there twice
#   sort by note.id and keep 10`],
    card: {
      name: 'News feed: fan-out on write, fan-out on read, and both together',
      plain: 'Copy a note to every reader when it is written, and reading is cheap. Fetch it when somebody reads, and writing is cheap. Most systems copy for ordinary writers and fetch for the few famous ones.',
      work: 'Social feeds, notification lists, activity pages, chat groups with very many members. The limit is a number you measure: readers, how often they write, how often people open. A small service can keep all new posts in the memory of one program and needs no copies. That ends when they no longer fit, and ROOM is why it ended here.',
      practise: 'LeetCode 355 Design Twitter, 23 Merge k Sorted Lists',
      say: 'A writer has a million readers and writes once a day. Another has a million readers and writes every minute. Would you treat them the same way?',
      twist: `A famous writer is forgotten again and falls below your limit. Which notes are now in nobody's box? (In real life other workers do the copying from a queue, so readers do not stand behind a big delivery as they do here. The copies still cost the same, and notes of small writers wait behind them.)` },
    found: [
      'The papers are on the doorsteps before anybody is awake. One reader has written "how did you know" on the envelope.',
      'The kettle in the planning room is always full in the morning. Isolde does not fill it. She lives alone up there, and she drinks only coffee.'],
  },
  {
    id: 'half-a-word', place: 'office', words: ['Found their name', 'Gave up', 'Still to come'],
    title: 'Half a word', job: 'Guess the name before they finish typing it', need: [1, .9, .9], sizes: ['40 people, 100 names', '250 people, 1,500 names', '1,600 people, 6,000 names'], par: 4021,
    brief: [
      'There is one book with all the names in the paper country, and a small machine to look them up. A person types the first letter of a name. The machine shows up to 5 names. If the right one is there, the person picks it and goes. If not, they type the next letter.',
      `Isolde asks: how many letters in a second? Each person types one every 150 ms, and looks at the names only if they come within 100 ms after the key (1,000 ticks). After ${KEYS} letters without the right name they give up and walk to the big book.`,
      `The book counts how often each name was ever picked. During the day you get an item 'pick' for each name that somebody found, on the machine or later in the big book. Some mornings the whole country asks for a name that nobody wanted yesterday.`,
      'The office opens at tick OPENS. Until then you are alone with the book. The fewer letters people have to type, the better.'],
    calls: [...W.slice(0, 2), ['wait()', '1 tick', 'Sleep until something is in the tray'], ['take()', '2 ticks', "Pick up the oldest item. .kind is 'key' (with .typed, the letters so far, and .due) or 'pick' (with .name, the name somebody chose)"], ['book()', '1 tick for each name', 'The whole book as it is now, in no order: a list of (name, picks)'], ['show(key, names)', '10 ticks', "Answer a 'key': a list of up to 5 names from the book that begin with key.typed. You may leave a key without an answer"], ['now()', 'free', 'The tick it is now. After key.due nobody looks at the names'], ['OPENS', 'free', 'The tick of the first key. Before that nobody is waiting']],
    start: `# Reads the whole book for every key.
while is_open():
    wait()
    item = take()
    if item.kind == 'key':
        found = []
        for name, picks in book():
            if name.startswith(item.typed):
                found.append((-picks, name))
        found.sort()
        show(item, [name for _, name in found[:5]])
`,
    setup(r, w) {
      const n = [40, 250, 1600][w], nN = [100, 1500, 6000][w], g = [4000, 2000, 700][w], opens = [15000, 260000, 1300000][w], block = NAMES.length / 60;
      // Only some first letters are in use, so that many names begin in the same way.
      const roots = shuffle(Array.from({ length: 60 }, (_, i) => i).filter(i => NAMES[i * block].length < 7), r.rnd).slice(0, 25), all = [...new Set<string>(shuffle(roots.flatMap((i: number) => NAMES.slice(i * block, (i + 1) * block)).flatMap((n: string) => ['', ' mill', ' ferry', ' lane', ' hill'].map(e => (n + e).toLowerCase())), r.rnd).slice(0, nN))].sort(), order = shuffle(all.map((_, i) => i), r.rnd), count = all.map(() => 0); order.forEach((k, i) => count[k] = Math.floor([160, 400, 1000][w] / (i + 1) ** .7 + r.rnd() * 3));
      const q: Tick[] = []; let t = opens, news = pick(r, order.slice(nN >> 1)); for (let i = 0; i < n; i++) { if (r.rnd() < [.05, .02, .007][w]) news = pick(r, order.slice(nN >> 1)); const u = r.rnd(), k = u < [.2, .35, .35][w] ? news : u < .97 ? order[Math.floor(r.rnd() ** 3 * Math.min(nN, 600))] : pick(r, order); q.push({ at: t, p: { k, road: k % 40, done: false, keys: 0, slow: 0, last: [] }, what: 'type' }); t += 1 + gap(r, g) }
      Object.assign(r.world, { all, at: new Map(all.map((n, i) => [n, i])), count, q, nextQ: 0, who: new Map<Letter, Typist>(), asked: new Map<number, number>(), opens, keys: 0, ends: Array(KEYS + 1).fill(0), wait: [], last: null, began: 0 }); r.total = n; r.dawn = Math.round(t * 1.15) + 20000;
    },
    consts: r => ({ OPENS: r.world.opens }),
    api: r => {
      const w = r.world;
      return {
        now: () => r.vm.now,
        waiting: () => { r.spend(1); people(r); return r.tray.length },
        wait: vm => { r.spend(1); people(r); while (!r.tray.length && w.nextQ < w.q.length && r.left > 0) { const d = Math.min(w.q[w.nextQ].at, r.dawn + 1) - vm.now; r.waited += d; vm.sleep(d); people(r) } return null },
        take: () => { r.spend(2); people(r); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'no item is waiting. Call wait() first'); l.state = 'hand'; w.began ||= r.vm.now; if (l.h.at.kind === 'key') { w.wait.push(r.tray.length); if (w.wait.length > 80) w.wait.shift() } return l.h },
        book: () => { r.spend(w.all.length); people(r); return new List(shuffle(w.all.map((n: string, i: number) => new Tuple([n, w.count[i]])), r.rnd)) },
        show: (_v, [h, x]) => {
          const l = h instanceof Host ? r.byHost.get(h) : undefined; if (!l) return raise('TypeError', `show() needs a 'key' from take(), not ${h instanceof Host && h.at.kind === 'pick' ? "a 'pick'" : typeName(h)}`); if (l.state !== 'hand') raise('ValueError', 'this key already has its names');
          const typed = l.h.at.typed as string, p: Typist = w.who.get(l), names = listOf(x, 'the names').map(t => { const k = typeof t === 'string' ? w.at.get(t) : undefined; if (k === undefined) return raise('ValueError', `${typeof t === 'string' ? `'${t.slice(0, 24)}'` : typeName(t)} is not a name in the book`); if (!(t as string).startsWith(typed)) raise('ValueError', `'${t}' does not begin with '${typed}'`); return t as string }); if (names.length > TOP) raise('ValueError', `the machine has room for ${TOP} names, not ${names.length}`);
          r.spend(10); people(r); l.state = 'gone'; if (r.vm.now > l.due) { if (w.began > w.opens + TOOLATE) r.blame(`the office opened at tick ${w.opens}, but your program was busy until tick ${w.began}, and people were already waiting`); return null } p.slow--; p.last = names; if (p.done || !names.includes(w.all[p.k])) return null;
          p.done = true; r.good++; w.ends[p.keys - 1]++; w.last = { typed, names, want: w.all[p.k], why: '' }; r.emit('send', { road: p.road, late: false }); plan(w, { at: r.vm.now + 500, p, what: 'pick' }); return null;
        },
      };
    },
    unit: 'letters typed', score: r => r.world.keys,
    view: r => {
      const w = r.world, l = w.last, lost = w.ends[KEYS];
      return [
        { kind: 'cells', label: !l ? `Nobody has typed anything yet. The office opens in ${Math.max(0, Math.round((w.opens - r.vm.now) / 10000))} seconds` : l.why ? `Gave up. They wanted '${l.want}', and ${l.why}` : `They typed '${l.typed}' and saw their name`, v: l ? [l.typed, ...l.names, ...(l.why ? [l.want] : [])] : [], mark: l && !l.why ? [l.names.indexOf(l.want) + 1] : [], bad: l?.why ? [l.names.length + 1] : [] },
        { kind: 'bars', label: 'After how many letters people found their name. Red: they gave up', v: w.ends.slice(), names: ['1', '2', '3', '4', 'never'], bad: lost ? [KEYS] : [] },
        { kind: 'line', label: 'Items waiting in the tray', v: w.wait.slice() },
      ] as Panel[];
    },
    hints: [
      'Every key costs you the whole book, and a slow answer costs twice: the person types one more letter, so more keys come. When you try something better, look at how many names begin with one letter, and how many with three.',
      'After one letter there are hundreds of names that fit, and you show only 5. Do the same few letters come back again and again? When could you have found those 5 names?',
      'You have a long quiet time before OPENS. If the names are in order of their picks, the first 5 that begin with "ma" are the answer for "ma". Then a pick arrives. One name went up by one. Which of your prepared answers can that change, and how much work is it really?',
      `top = {}   # letters -> 5 names
for name, n in ...:      # most picked first
    for i in range(1, 5):
        # name belongs to name[:i], if there is still a place

def picked(name):
    # count it
    # for each beginning of name:
    #     is it in the list already? Then it may climb.
    #     if not: does it have more picks than the last one there?

# It works? The book remembers years, but people ask for what is new today.
# How much should a pick from today be worth?`],
    card: {
      name: 'Typeahead with prepared answers',
      plain: 'Work out the best few answers for each beginning before anybody asks. Then a key press is one lookup. A new pick can only change the answers for its own beginnings.',
      work: 'Search boxes, address fields, command palettes, product search. The same trade is made by every summary table: more work when something is written, and much less when it is read. Real teams measure the same thing as tonight: how many letters people type before they click. Old counts are made smaller every day, so that new names can win.',
      practise: 'LeetCode 208 Implement Trie, 1268 Search Suggestions System, 642 Design Search Autocomplete System',
      say: '6,000 names have more than 20,000 different beginnings. Which of them would you prepare, if you had room for only 2,000 lists?',
      twist: 'Now only the picks of the last hour count, so a number can also go down and a name can fall out of a list. Why is it no longer enough to keep only 5 names for each beginning? (In real life the counts are often collected for some minutes, new lists are built beside the old ones, and then they change places. Browsers also wait a moment before they ask, so not every key becomes a question. And here everybody reads all 5 names. Real people look mostly at the first ones, so the order matters too.)' },
    found: [
      'The machine clicks, and people laugh a little, because it knew.',
      'In the book, beside a name that nobody ever picks, somebody has drawn a small lamp with two flames. The name has one pick now. You gave it.'],
  },
  {
    id: 'nearest-cart', place: 'yard', words: ['Picked up', 'Too late', 'Waiting'],
    title: 'The nearest cart', job: 'Send a cart that is really near', need: [1, .97, .97], sizes: ['20 riders, 60 carts', '200 riders, 400 carts', '500 riders, 1,800 carts'], par: 132,
    brief: [
      'The city in the middle of the plan has no trams, only carts. A free cart writes to you where it stands, at least once in EVERY ticks. Ten ticks are one millisecond, so that is every 5 seconds. A rider says where they are and wants a cart.',
      'You have 400 ms to answer. The cart must also be really near. Riders can see the street. They think of the way from the nearest free cart, add a quarter and 50 metres, and if your cart had to come from further than that, they send it away and walk.',
      'A cart that has a rider stops writing until the end of the night. Many drivers go home without a word. Nobody tells you, but they do not write any more, and when you send such a cart you wait 150 ms for an answer that does not come. Then you may try another one.',
      'Isolde asks: how many carts, how many messages in a second, and how many of them do you look at for one rider?'],
    calls: [...W.slice(0, 1), ['wait()', '1 tick', 'Sleep until there is a message'], ['take()', '2 ticks', "Pick up the oldest message. .kind is 'here' (a free cart: .cart is its number, .x and .y in metres, .at the tick it was written) or 'ride' (a rider: .x, .y, .due)"], ['send(ride, cart)', '20 ticks', 'Ask a cart to pick up a rider. True if it goes, or if the rider has already walked away. False if it is busy, or if nobody answers after 1,500 ticks'], ['now()', 'free', 'The tick it is now'], ['CITY', 'free', 'The city is a square. x and y go from 0 to CITY metres'], ['EVERY', 'free', 'A free cart writes at least once in this many ticks']],
    start: `# Measures the way from every cart and sends the nearest.
carts = {}
while is_open():
    wait()
    message = take()
    if message.kind == 'here':
        carts[message.cart] = (message.x, message.y)
    else:
        best = None
        for cart, (x, y) in carts.items():
            way = (x - message.x) ** 2 + (y - message.y) ** 2
            if best is None or way < best_way:
                best = cart
                best_way = way
        del carts[best]
        send(message, best)
`,
    setup(r, w) {
      const nC = [60, 400, 1800][w], nR = [20, 200, 500][w], g = [2500, 1300, 1300][w], S = [3000, 5000, 8000][w], every = 50000, first = every + 3000, end = first + nR * g * 1.1;
      const spot = (share: number) => { for (; ;) { const mid = r.rnd() < share, a = r.rnd() * 6.283, d = Math.sqrt(-2 * Math.log(1 - r.rnd())) * S / 6, x = mid ? S / 2 + d * Math.cos(a) : r.rnd() * S, y = mid ? S / 2 + d * Math.sin(a) : r.rnd() * S; if (x >= 0 && y >= 0 && x <= S && y <= S) return { x: Math.round(x), y: Math.round(y) } } };
      const carts: Cart[] = shuffle(Array.from({ length: nC }, (_, i) => 100 + i), r.rnd).map(id => ({ id, ...spot(.5), gone: r.rnd() < [0, .25, .5][w] ? first * .5 + r.rnd() * (end - first * .5) : Infinity, sent: Infinity, seen: -1 })), by = new Map(carts.map(c => [c.id, c]));
      const says: { at: number; c: Cart; x: number; y: number }[] = []; for (const c of carts) { let { x, y } = c, dir = r.rnd() * 6.283; for (let t = r.rnd() * every * .95; t < end && t < c.gone; t += every * (.9 + .1 * r.rnd())) { says.push({ at: Math.round(t), c, x: Math.round(x), y: Math.round(y) }); dir += r.rnd() - .5; x += 25 * Math.cos(dir); y += 25 * Math.sin(dir); if (x < 0 || x > S || y < 0 || y > S) { dir += 3.14; x = Math.min(S, Math.max(0, x)); y = Math.min(S, Math.max(0, y)) } } }
      says.sort((a, b) => a.at - b.at); let t = first; for (let i = 0; i < nR; i++) { const p = spot(.4); r.letter(t, t + 4000, i % 40, p, 'ride').h.at.kind = 'ride'; t += Math.round(g * .3) + gap(r, g * .7) }
      Object.assign(r.world, { S, every, pace: g, carts, by, says, next: 0, heard: 0, drive: 0, wait: [], last: null, calm: 99, sore: [], took: 0, got: 0, old: 0, walked: new Set<Letter>() }); r.total = nR; r.dawn = t * 5 + 60000;
    },
    consts: r => ({ CITY: r.world.S, EVERY: r.world.every }),
    api: r => {
      const w = r.world, skip = () => { while (w.next < w.says.length && w.says[w.next].c.sent < w.says[w.next].at) w.next++; return w.next < w.says.length ? w.says[w.next].at : Infinity };
      const hear = () => { while (w.heard < w.says.length && w.says[w.heard].at <= r.vm.now) { const s = w.says[w.heard++]; if (s.c.sent > s.at) { s.c.x = s.x; s.c.y = s.y; s.c.seen = s.at } } for (; w.old < r.nextL && r.L[w.old].due + 40000 < r.vm.now; w.old++) { const l = r.L[w.old]; if (l.state === 'gone') continue; l.state = 'gone'; w.walked.add(l); r.late++; r.blame(`rider ${l.h.at.id} gave up and walked`); r.emit('lost', { road: l.road }); } };
      return {
        now: () => r.vm.now,
        wait: vm => { // a rider who walks away can wake us too, but only a message ends the wait
          r.spend(1); hear(); while (r.tray[0]?.state === 'gone') r.tray.shift();
          while (!r.tray.length && skip() > vm.now && r.left > 0) { while (w.old < r.nextL && r.L[w.old].state === 'gone') w.old++; const n = Math.min(skip(), r.nextL < r.L.length ? r.L[r.nextL].at : Infinity, w.old < r.nextL ? r.L[w.old].due + 40001 : Infinity), d = Math.min(n, r.dawn + 1) - vm.now; r.waited += d; vm.sleep(d); r.sync(); hear() } return null;
        },
        take: () => {
          r.spend(2); hear(); const s = skip(), l = r.tray[0]; if (s <= r.vm.now && (!l || s <= l.at)) { const m = w.says[w.next++]; return new Host('message', { kind: 'here', cart: m.c.id, x: m.x, y: m.y, at: m.at }) }
          if (!l) return raise('RuntimeError', 'there is no message. Call wait() first'); r.tray.shift(); if (l.state !== 'gone') l.state = 'hand'; w.got = r.vm.now; w.wait.push(r.tray.length); if (w.wait.length > 80) w.wait.shift(); return l.h;
        },
        send: (vm, [h, x]) => {
          const gone = r.byHost.get(h); if (gone && w.walked.has(gone)) { r.spend(20); return true } const l = r.held(h, 'send'), c: Cart | undefined = w.by.get(int(x, 'the cart')); if (!c) return raise('ValueError', `there is no cart ${x}`); r.spend(20); w.took = r.vm.now - w.got; hear(); if (l.state === 'gone') return true;
          if (c.sent < Infinity) { r.emit('knock'); return false } if (c.gone <= vm.now) { r.spend(1480); w.calm = 0; w.last = { ride: l.h.at, sent: { ...c }, best: null, dead: true, near: near(r, l.h.at as any) }; r.blame(`nobody answered at cart ${c.id}. Its last message was ${Math.round((vm.now - c.seen) / 10000)} seconds old`); return false }
          let b = c; for (const o of w.carts as Cart[]) if (o.sent === Infinity && o.gone > vm.now && o.seen >= 0 && far(o, l.h.at as any) < far(b, l.h.at as any)) b = o; const d = far(c, l.h.at as any), e = far(b, l.h.at as any);
          const angry = d > e * 1.25 + 50; if (angry || ++w.calm > 6) w.last = { ride: l.h.at, sent: { ...c }, best: b === c ? null : { ...b }, dead: false, angry, near: near(r, l.h.at as any) }; if (angry) w.calm = 0; c.sent = vm.now; w.drive += d; r.emit('link', { road: l.road, n: c.id % 40 });
          if (angry) { w.sore.push(l.h.at); if (w.sore.length > 25) w.sore.shift(); bin(r, l, `cart ${c.id} had to drive ${Math.round(d)} metres to rider ${l.h.at.id}, while cart ${b.id} stood free only ${Math.round(e)} metres away. The rider sent it away`) } else r.deliver(l, l.road); return true;
        },
      };
    },
    unit: 'empty metres for each rider', score: r => Math.round(r.world.drive / Math.max(1, r.total)), bad: r => r.late + r.lost,
    view: r => {
      const w = r.world, l = w.last, S: number = w.S, side = 34, map = new Array(side * side).fill(0), cell = (p: { x: number; y: number }) => Math.min(side - 1, Math.floor(p.y * side / S)) * side + Math.min(side - 1, Math.floor(p.x * side / S));
      for (const c of w.carts as Cart[]) if (c.seen >= 0 && c.sent === Infinity) map[cell(c)] = 1; for (const p of w.sore) map[cell(p)] = 3; if (l) map[cell(l.ride)] = 2;
      const pts: any[] = l ? [l.ride, ...l.near.filter((c: any) => c.id !== l.sent.id && c.id !== l.best?.id), l.sent, ...(l.best ? [l.best] : [])] : [], big = Math.max(60, ...pts.map(p => far(p, pts[0]))), i = pts.indexOf(l?.sent), bad = !!l && (l.dead || l.angry);
      return [
        { kind: 'graph', label: !l ? 'No rider has a cart yet' : l.dead ? `Cart ${l.sent.id} did not answer. Its driver went home` : l.angry ? `Red: the cart you sent, ${Math.round(far(l.sent, l.ride))} metres away. Green: the nearest one, ${Math.round(far(l.best, l.ride))} metres` : `The last rider, and the free carts within ${Math.round(big)} metres`, nodes: pts.map((p, k) => ({ x: .5 + .47 * (p.x - pts[0].x) / big, y: .5 + .47 * (p.y - pts[0].y) / big, name: k === 0 ? 'rider' : k >= i ? String(p.id) : '', s: k === 0 ? 2 : k === i ? (bad ? 3 : 4) : k > i ? 4 : 1 })), edges: l ? [{ a: 0, b: i, s: bad ? 3 : 4 }, ...(i < pts.length - 1 ? [{ a: 0, b: i + 1, s: 4 }] : [])] : [] },
        { kind: 'grid', label: 'The city. Filled: free carts wrote from here. Red: a rider was sent a wrong cart', w: side, v: map },
        { kind: 'line', label: `Riders waiting. You looked ${Math.round(w.took / 10)} ms for the last cart, and a new rider comes every ${Math.round(w.pace / 10)} ms`, v: w.wait.slice() },
      ] as Panel[];
    },
    hints: [
      'For one rider you measure the way from every cart in the city, even from those on the other side. Most of them could never win.',
      'Suppose the city plan has squares on it, and you know which carts stand in which square. Which squares do you have to look at? Imagine a rider who stands close to the edge of a square.',
      'A cart just over the line can be nearer than every cart in your own square. So look at the squares around it too, and go further out if you find nothing. The size of a square matters: if too many carts stand in one, you are slow, and if there are too few, you look into empty squares. And one more thing: how old is the message you are looking at?',
      `squares = {}   # (x // SIDE, y // SIDE) -> set of carts
where = {}     # cart -> (x, y, tick of the message)

# here: take the cart out of its old square, put it into the new one
# ride:
#   for each of the 9 squares around the rider:
#       for each cart in it:
#           skip it if now() - its tick is more than ...
#           keep the nearest
#   nothing found? Look further out
#   send() said False? That cart is no use. Next one`],
    card: {
      name: 'Geographic grid with neighbour search',
      plain: 'Cut the map into squares and remember who is in each one. To find what is near, look into your own square and the ones around it. Throw away positions that are too old.',
      work: 'Ride and delivery apps, "shops near me", games, collision checks. Geohash, S2 cells and H3 hexagons are the same idea with a name for every cell, so that a database can index it.',
      practise: 'LeetCode 973 K Closest Points to Origin. With a real tool: GEOADD and GEOSEARCH in Redis, or a spatial index in PostGIS',
      say: 'Suppose the centre of a city has a hundred times more carts than its edge. Which size of square would you choose, and what would you do if no size is good?',
      twist: 'Three programs now answer riders, and two of them pick the same cart in the same moment. Who decides? (Here the way is a straight line. A real service asks for minutes on real roads, because a river can lie between two points that look close.)' },
    found: [
      'A cart stops, a door opens, and the rain stays outside.',
      'On the plan of the city, a small house is drawn where no house was planned. There is a lamp with two flames in the window. Isolde has never found out who lives there.'],
  },
];
