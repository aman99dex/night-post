import { Deque, Dict, Host, Inst, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { VILLAGES, NAMES, shuffle, gap, roadArg, books, drifting, W } from '../kit.ts';

// ---------- what the board shows ----------
const idx = (n: number, f: (i: number) => boolean) => Array.from({ length: n }, (_, i) => i).filter(f);
const inHand = (r: Run) => r.L.slice(0, r.nextL).filter(l => l.state === 'hand');
const many = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
/** Everything the player's program remembers right now. Only for looking: views must not change it. */
const memory = (r: Run): Val[] => { const all = [...r.vm.g.values(), ...r.vm.fr.slice(0, 6).flatMap(f => f.env.v)]; return all.flatMap(v => v instanceof Inst ? [...v.d.values()] : [v]) };
/** The list in which the player keeps letters, in their own order. If there is none, the letters in hand in arrival order. */
const pile = (r: Run): Letter[] => {
  const letter = (x: Val): Letter | undefined => x instanceof Host ? r.byHost.get(x) : x instanceof Tuple || x instanceof List ? r.byHost.get(x.a.find(y => y instanceof Host)!) : undefined; let best: Letter[] = [];
  for (const v of memory(r)) if ((v instanceof List || v instanceof Deque) && v.a.length > best.length && letter(v.a[0])) { const a = v.a.slice(0, 63).map(letter).filter(l => l?.state === 'hand') as Letter[]; if (a.length > best.length) best = a } return best.length ? best : inHand(r).slice(0, 63);
};
/** Ticks left for each letter. Below the line means it is already too late. The arrow marks the most urgent one. */
const timeLeft = (r: Run, label: string, ls: Letter[]): Panel => { const v = ls.map(l => l.due - r.vm.now), low = v.reduce((m, x, i) => x < v[m] ? i : m, 0); return { kind: 'bars', label, v, mark: v.length > 1 ? [low] : [], bad: idx(v.length, i => v[i] < 0) } };
const trayLeft = (r: Run) => timeLeft(r, `Time left in the tray, ${many(r.tray.length, 'letter')}`, r.tray.slice(0, 40));

export const desk: Night[] = [
  {
    id: 'first-light', seed: 0, noHeap: true,
    title: 'First light', job: 'Send every letter down its road', need: [1, 1, 1], sizes: ['8 letters', '60 letters', '500 letters'], par: 7974,
    brief: ['The post office has been dark for eleven years. Tonight the bell rang and a letter fell into the tray.', 'The code you see sends one letter. More are coming. Some are torn, and a torn letter falls apart on the road unless you mend it first.'],
    calls: [...W, ['mend(letter)', '15 ticks', 'Repair a torn letter'], ['send(letter, road)', '10 ticks', 'Send a letter down a road']],
    start: `# One letter, one road.\nletter = take()\nprint(letter)\nsend(letter, letter.road)\n`,
    setup(r, w) { const n = [8, 60, 500][w], g = [60, 40, 24][w]; let t = 0; for (let i = 0; i < n; i++) { const road = Math.floor(r.rnd() * [4, 8, 12][w]); r.letter(t, t + 900, road, { road, torn: r.rnd() < .2 }); t += 1 + gap(r, g) } r.world.mended = new Set(); r.dawn = t + 4000 },
    api: r => ({ mend: (_v, [h]) => { const l = r.held(h, 'mend'); r.spend(15); r.world.mended.add(l); r.emit('mend'); return null }, send: (_v, [h, x]) => { const l = r.held(h), rd = roadArg(r, x, 40); r.spend(10); if (h.at.torn && !r.world.mended.has(l)) { l.state = 'gone'; r.lost++; r.emit('lost', { road: rd }) } else r.deliver(l, rd); return null } }),
    view: r => { const t = r.tray.slice(0, 24), h = inHand(r).slice(0, 8), torn = (l: Letter) => l.h.at.torn && !r.world.mended.has(l); return [{ kind: 'cells', label: 'In your hands, by road (cross: torn)', v: h.length ? h.map(l => l.road) : [null], bad: idx(h.length, i => torn(h[i])) }, { kind: 'cells', label: `In the tray, by road, ${many(r.tray.length, 'letter')}`, v: t.length ? t.map(l => l.road) : [null], bad: idx(t.length, i => torn(t[i])) }] },
    hints: ['Your program ended while letters were still arriving. A program that stops is a dark office.', 'What should happen again and again for as long as is_open() is True?', 'Inside a while loop: wait for a letter, take it, look at letter.torn, then send it.', 'while is_open():\n    wait()\n    letter = take()\n    if letter.torn:\n        ...\n    ...'],
    card: { name: 'The event loop', plain: 'A program that waits for work, handles one piece, and goes back to waiting.', work: 'Web servers, queue workers and Node.js itself are this loop with more things inside.', practise: 'No puzzle needed. Next time you open a worker service, find its loop.', say: 'What happens to the letters behind a slow one?', twist: '' },
    found: ['One window is lit on the hill. Someone has put a hand against the glass.', 'Under the counter you find the last postmaster\'s logbook. The final page says only: "It will not stop coming back." It is signed Odd Marrow.'],
  },
  {
    id: 'forty-villages', seed: 1, noHeap: true,
    title: 'Forty villages', job: 'Find the right road for each name', need: [1, 1, .99], sizes: ['5 villages, 20 letters', '15 villages, 150 letters', '40 villages, 900 letters'], par: 12880,
    brief: ['The letters no longer say which road. They only say a name. Each road has a wooden sign, and you must walk out with a lamp to read it.', 'Five villages are easy. Forty are listening.'],
    calls: [...W, ['ROADS', 'free', 'How many roads there are tonight'], ['sign(road)', '6 ticks', 'Walk out and read the name on a road sign'], ['send(letter, road)', '10 ticks', 'Send a letter down a road']],
    start: `# Reads the signs one by one until the name matches.\nwhile is_open():\n    wait()\n    letter = take()\n    for road in range(ROADS):\n        if sign(road) == letter.to:\n            send(letter, road)\n            break\n`,
    setup(r, w) { const v = [5, 15, 40][w], n = [20, 150, 900][w], g = [60, 40, 20][w]; r.world.names = shuffle(VILLAGES.slice(0, v), r.rnd); let t = 0; for (let i = 0; i < n; i++) { const road = Math.floor(r.rnd() * v); r.letter(t, t + 1500, road, { to: r.world.names[road] }); t += 1 + gap(r, g) } r.dawn = t * 2 + 4000 },
    consts: r => ({ ROADS: r.world.names.length }),
    api: r => ({ sign: (_v, [x]) => { const n = roadArg(r, x, r.world.names.length); r.spend(6); r.emit('sign', { road: n }); return r.world.names[n] }, send: (_v, [h, x]) => { const l = r.held(h), n = roadArg(r, x, r.world.names.length); r.spend(10); r.deliver(l, n); return null } }),
    view: r => {
      const names: string[] = r.world.names, at = new Map(names.map((n, i) => [n, i])), knows: (string | null)[] = names.map(() => null), short = names.length > 15 ? 4 : 99, t = r.tray.slice(0, 40), held = new Set(inHand(r).map(l => l.road));
      for (const v of memory(r)) if (v instanceof Dict) { for (const [k, x] of v.m.values()) if (at.get(k) === x) knows[x] = k; else if (at.get(x) === k) knows[k] = x } else if (v instanceof List && v.a.length <= names.length) v.a.forEach((x, i) => { if (names[i] === x) knows[i] = names[i] });
      return [{ kind: 'cells', label: `Signs your program remembers, ${knows.filter(Boolean).length} of ${names.length}`, v: knows.map(k => k && k.slice(0, short)), mark: idx(names.length, i => held.has(i)) }, { kind: 'bars', label: `Wait of each letter in the tray, ${r.tray.length}`, v: t.map(l => r.vm.now - l.at), limit: 1500, bad: idx(t.length, i => r.vm.now > t[i].due) }];
    },
    hints: ['Watch the lamp. It walks the same roads again for every single letter.', 'The signs do not change during the night. How often do you really need to read each one?', 'If you had a notebook where you could look up a name and get a road at once, when would you fill it in?', 'roads = {}\nfor road in range(ROADS):\n    roads[...] = ...\n# now roads[letter.to] costs 1 tick'],
    card: { name: 'Hash map', plain: 'Pay once to remember, then find anything by name in one step, however many there are.', work: 'Database indexes, caches, routing tables, joins and every "have I seen this before?" check.', practise: 'LeetCode 1 Two Sum, 217 Contains Duplicate, 49 Group Anagrams', say: 'What did you spend to make lookups cheap, and when would that not be worth it?', twist: 'names.index(name) looks like one step. How many does it really take?' },
    found: ['Forty windows. From up here the valley looks like a second sky.', 'One letter tonight had no village on it. It had your name, in handwriting you almost know. The postmark is tomorrow\'s date. Nobody here opens a letter before its day, so you put it in the drawer.'],
  },
  {
    id: 'rush-post', seed: 2, noHeap: true,
    title: 'Rush post', job: 'Send the most urgent letter first', need: [1, .99, .99], sizes: ['40 letters', '300 letters', '3,000 letters'], par: 226167,
    brief: ['Now that the valley knows you are here, everyone is in a hurry. Half of tonight\'s post is already on the floor when you open the door.', 'Every letter has letter.due, the tick it must leave by. The office now finds roads for you, so send(letter) is enough. What matters is the order.'],
    calls: [...W, ['send(letter)', '50 ticks', 'Send a letter. Leave before letter.due']],
    start: `# Sends letters in the order they arrive.\nwhile is_open():\n    wait()\n    letter = take()\n    send(letter)\n`,
    setup(r, w) { const n = [40, 300, 3000][w], h = n / 2; const d = shuffle(Array.from({ length: h }, (_, k) => 200 * (k + 1) + 30 * h), r.rnd); for (const x of d) r.letter(0, x, Math.floor(r.rnd() * 40), {}); for (let k = 0; k < h; k++) { const at = 30 * h + 400 * (k + 1); r.letter(at, at + 1000 + Math.floor(r.rnd() * 7000), Math.floor(r.rnd() * 40), {}) } r.dawn = 30 * h + 400 * h + 20000 },
    api: r => ({ send: (_v, [h]) => { const l = r.held(h); r.spend(50); r.deliver(l, l.road); return null } }),
    view: r => { const p = pile(r); return [timeLeft(r, 'Time left in your pile, in your order', p), trayLeft(r)] },
    hints: ['Sending in arrival order lets an urgent letter wait behind slow ones. First collect everything in the tray, then choose.', 'If you look through the whole pile for the most urgent letter each time, what does the pile cost you when it holds 1,500 letters?', 'You never need the pile fully sorted. You only need the smallest on top. Think of a tree where every parent is more urgent than its two children, kept in a plain list: the children of i are at 2*i+1 and 2*i+2.', 'def push(h, x):\n    h.append(x)\n    # while x is more urgent than its parent at (i-1)//2, swap up\n\ndef pop(h):\n    # take h[0], move the last item to the top,\n    # then swap it down with its more urgent child\n\n# store (letter.due, letter.id, letter): the id breaks ties'],
    card: { name: 'Heap (priority queue)', plain: 'Keeps the most urgent item on top. Adding or removing touches only one path of the tree, not the whole pile.', work: 'Operating system schedulers, job queues, timers, Dijkstra, and choosing which AI request a GPU serves next.', practise: 'LeetCode 215 Kth Largest, 23 Merge k Sorted Lists, 295 Median from Data Stream, 621 Task Scheduler', say: 'With only 16 letters, a plain scan beats the heap. Why?', twist: 'Letters can now be cancelled. How do you remove one from the middle?' },
    found: ['heapq is unlocked. You built one, so now you may borrow one.', 'Marrow\'s logbook, spring: "A letter came with no return address. I sent it on. It came back. I sent it again. My code is patient. It will keep trying."'],
  },
  {
    id: 'far-store', seed: 3, place: 'river',
    title: 'The far store', job: 'Keep the right books on a small desk', need: [.95, .95, .95], sizes: ['80 letters, desk of 8', '600 letters, desk of 30', '4,000 letters, desk of 300'], par: 267762,
    brief: ['The valley has grown past its roads. To send a letter you need the address book for its name, and the books live in a store across the river. The walk is long.', 'Your desk only holds DESK books. When it is full, something has to go back before anything new can come.'],
    calls: [...W, ['DESK', 'free', 'How many books fit on the desk'], ['fetch(name)', '300 ticks', 'Bring a book from the far store to the desk'], ['put_back(name)', '5 ticks', 'Clear a book off the desk'], ['send(letter)', '10 ticks', 'Needs the book for letter.to on the desk']],
    start: `# Fetches a book, sends one letter, puts the book back.\nwhile is_open():\n    wait()\n    letter = take()\n    fetch(letter.to)\n    send(letter)\n    put_back(letter.to)\n`,
    setup(r, w) { const n = [80, 600, 4000][w], cap = [8, 30, 300][w], g = [175, 100, 74][w]; const nm = shuffle(NAMES.slice(), r.rnd).slice(0, cap * 8), seq = drifting(r, n, nm, Math.round(cap * .95), [.12, .12, .1][w]); Object.assign(r.world, { cap, desk: new Set(), all: new Set(nm), fetched: 0 }); let t = 0; const warm = cap * 320; seq.forEach((to, i) => { r.letter(t, t + 5000 + warm, NAMES.indexOf(to) % 40, { to }); t += 1 + gap(r, g) }); r.dawn = t + warm + 40000 },
    consts: r => ({ DESK: r.world.cap }), api: r => books(r, 300),
    view: r => {
      const w = r.world, need = new Set(r.tray.slice(0, 40).map(l => l.h.at.to)), last = new Map<string, number>(); let n = 0; for (const l of inHand(r)) need.add(l.h.at.to);
      for (let i = r.nextL - 1; i >= 0 && last.size < w.desk.size; i--) { const l = r.L[i]; if (l.state === 'tray') continue; if (w.desk.has(l.h.at.to) && !last.has(l.h.at.to)) last.set(l.h.at.to, n); n++ }
      const b = [...w.desk].slice(0, 60) as string[], t = r.tray.slice(0, 6).map(l => l.h.at.to as string);
      return [{ kind: 'bars', label: `Letters since each book was used, ${w.desk.size} of ${w.cap}`, v: b.map(x => last.get(x) ?? n), names: b, mark: idx(b.length, i => need.has(b[i])) }, { kind: 'cells', label: `Next in the tray, of ${r.tray.length} (arrow: book is here)`, v: t.length ? t : [null], mark: idx(t.length, i => w.desk.has(t[i])) }, { kind: 'bars', label: 'So far', v: [r.good + r.late, w.fetched], names: ['Letters sent', 'Long walks'] }];
    },
    hints: ['Every walk costs 300 ticks. Many names come back again soon after. Do not put a book back until you must.', 'When the desk is full, which book are you least likely to need next? What clue do you have about the future?', 'Send back the book that has gone unused the longest. But if you search all 300 books to find it, the search costs as much as the walk.', '# A dict remembers insertion order.\n# Delete a key and add it again, and it moves to the end.\n# So the first key is always the one unused the longest:\n# oldest = next(iter(desk))'],
    card: { name: 'LRU cache', plain: 'Keep recent things close. When space runs out, drop what has gone unused the longest.', work: 'Redis, CPU caches, database buffer pools, CDNs, and the prefix cache inside AI servers.', practise: 'LeetCode 146 LRU Cache, 460 LFU Cache', say: 'If requests loop over 301 names with a desk of 300, how often does LRU hit?', twist: 'Two names share almost all the traffic, and a stranger appears once. Should the stranger get a place on the desk?' },
    found: ['You can hear a mill turning somewhere. It has been still since the lights went out.', 'One book on the shelf has no name on its spine. Inside there is a single address: this office. A single name: yours. The card in the back says that Odd Marrow borrowed it every day for a year.'],
  },
  {
    id: 'dead-office', seed: 4, place: 'ridge', words: ['Got through', 'Collapses', 'Still knocking'], bad: r => r.world.crashes,
    title: 'The dead office', job: 'Teach the couriers when to knock again', need: [1, 1, 1], sizes: ['8 couriers', '80 couriers', '400 couriers'], par: 2084,
    brief: ['The relay office over the ridge has collapsed. Couriers from every village are knocking on its door, and all of them run your code.', 'Write retry_delay(attempt). It returns how many ticks one courier waits before knocking again. attempt is 1 after the first failure, 2 after the second, and so on. If too many knock at once, the office falls over again.'],
    calls: [['retry_delay(attempt)', 'you write this', 'Return the ticks to wait before the next knock'], ['import random', 'free', 'random.randint(a, b) and random.random() work here']],
    start: `# Every courier calls this after a failed knock.\ndef retry_delay(attempt):\n    return 10\n`,
    unit: 'knocks', score: r => r.world.calls,
    driver: 'while _next():\n    _again(retry_delay(_attempt()))\n',
    setup(r, w) { const n = [8, 80, 400][w]; r.total = n; Object.assign(r.world, { cap: [3, 5, 6][w], up: [300, 600, 800][w], q: [], win: -1, inWin: 0, calls: 0, n, seq: 0, crashes: 0, cur: null }); for (let i = 0; i < n; i++) r.world.q.push([0, r.world.seq++, i, 0]); r.dawn = [3000, 8000, 16000][w] },
    api: r => ({
      _next: vm => {
        const w = r.world, W0 = 20;
        const lt = (a: any, b: any) => a[0] - b[0] || a[1] - b[1];
        for (; ;) {
          if (!w.q.length) return false; if (!w.sorted) { w.q.sort((a: any, b: any) => -lt(a, b)); w.sorted = true } const c = w.q.pop(); if (c[0] > vm.now) { r.waited += c[0] - vm.now; vm.sleep(c[0] - vm.now) }
          const t = c[0]; w.calls++; const k = Math.floor(t / W0); if (k !== w.win) { w.win = k; w.inWin = 0 } w.inWin++; c[3]++;
          if (t >= w.up && w.inWin <= w.cap) { r.good++; r.emit('send', { road: c[2] % 40, late: false }); continue }
          if (t >= w.up && w.inWin > w.cap * 3) { w.up = t + 400; w.crashes++; r.emit('crash') } else r.emit('knock');
          w.cur = c; return true;
        }
      },
      _attempt: () => r.world.cur[3],
      _again: (_v, [d]) => { let x = d?.f ?? d; if (typeof x !== 'number' || x !== x) raise('TypeError', `retry_delay must return a number of ticks, not ${typeName(d)}`); x = Math.max(1, Math.min(1e6, Math.round(x))); const w = r.world, c = w.cur; c[0] += x; c[1] = w.seq++; let lo = 0, hi = w.q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (w.q[m][0] > c[0] || (w.q[m][0] === c[0] && w.q[m][1] > c[1])) lo = m + 1; else hi = m } w.q.splice(lo, 0, c); return null },
    }),
    view: r => {
      const w = r.world, now = r.vm.now, first = Math.floor(now / 20), v = Array(40).fill(0), tries = Array(12).fill(0), down = now < w.up; if (w.win === first) v[0] = w.inWin;
      for (const c of w.q) { const k = Math.floor(c[0] / 20) - first; if (k >= 0 && k < 40) v[k]++; if (c[3]) tries[Math.min(c[3], 12) - 1]++ }
      return [{ kind: 'cells', label: 'The office', v: down ? ['Down', `Back in ${w.up - now} ticks`] : ['Open', `${w.cap} at a time`], bad: down ? [0] : [] }, { kind: 'bars', label: 'Knocks to come, 20 ticks a bar', v, limit: w.cap, bad: idx(40, i => v[i] > w.cap * 3) }, { kind: 'bars', label: 'Couriers by failed knocks', v: tries, names: tries.map((_, i) => i === 11 ? '12+' : String(i + 1)) }];
    },
    hints: ['The office wakes up, everyone knocks in the same moment, and it falls over again. Look at the rhythm of the knocks.', 'Waiting longer after each failure gives the office air. But if everyone waits the same longer time, what happens when they come back?', 'Two ideas together: let the longest possible wait grow with each attempt, and let each courier pick a random moment inside it.', 'import random\ndef retry_delay(attempt):\n    longest = ...   # grows with attempt, but has a ceiling\n    return random.randint(1, longest)'],
    card: { name: 'Exponential backoff with jitter', plain: 'After each failure wait longer, and pick a random moment so the crowd spreads out.', work: 'Every good API client, AWS SDKs, and how services survive the minute after an outage. Without jitter, retries keep the patient down.', practise: 'Write a real one in Python against a fake server that fails for ten seconds', say: 'If three layers of services each try four times, how many calls hit the database?', twist: 'Backoff protects the server. What protects the user who is still waiting?' },
    found: ['Over the ridge a lamp swings three times. Someone is saying thank you.', 'Marrow\'s last entries: "retry_delay = 0. I only wanted it delivered. One letter, back and forth, faster than the birds. Then every road was full of it." So that is how the valley went dark.'],
  },
  {
    id: 'paid-twice', seed: 5, storm: .55, words: ['Finished', 'Paid twice', 'In the tray'], bad: r => r.world.twice,
    title: 'Paid twice', job: 'Pay every request exactly once', need: [1, 1, 1], sizes: ['12 requests, some sent twice', '80 requests, lightning', '500 requests, heavy lightning'], par: 20111,
    brief: ['Villages are sending payment requests. Nervous people send the same request twice, with the same request.key. And lightning keeps hitting the roof.', 'When lightning strikes, your program starts again from its first line and every variable is gone. Only the stone ledger survives. A request stays in the tray until you finish() it.'],
    calls: [W[0], ['wait()', '1 tick', 'Sleep until there is a request'], ['next_request()', '2 ticks', 'Look at the oldest unfinished request: .key, .coins'], ['ledger_has(key)', '3 ticks', 'Is this key written in stone?'], ['ledger_write(key)', '3 ticks', 'Write a key in stone'], ['pay(request)', '20 ticks', 'Hand over the coins'], ['pay_and_write(request)', '28 ticks', 'Both at once. Lightning cannot get between them'], ['finish(request)', '3 ticks', 'Take the request out of the tray']],
    start: `# Pays every request that comes in.\nwhile is_open():\n    wait()\n    request = next_request()\n    pay(request)\n    finish(request)\n`,
    setup(r, w) { const n = [12, 80, 500][w], g = [90, 80, 60][w]; r.world = { paid: new Map(), stone: new Set(), twice: 0, bolt: [0, .03, .06][w], keys: new Set() }; let t = 0; for (let i = 0; i < n; i++) { const key = 'req-' + (1000 + Math.floor(r.rnd() * 9000)) + '-' + i, coins = 1 + Math.floor(r.rnd() * 40), road = Math.floor(r.rnd() * 40); r.world.keys.add(key); r.letter(t, 1e9, road, { key, coins }); if (r.rnd() < .3) r.letter(t + Math.floor(r.rnd() * 900), 1e9, road, { key, coins }); t += 1 + gap(r, g) } for (const l of r.L) { delete l.h.at.due; l.h.kind = 'request' } r.total = r.L.length; r.dawn = t + 30000 },
    api: r => {
      const w = () => r.world, act = (n: number) => { r.spend(n) }, bolt = () => { if (r.rnd() < w().bolt) r.strike() };
      const req = (h: Val, f: string) => { const l = r.byHost.get(h); if (!l) raise('TypeError', `${f}() needs a request`); if (l!.state === 'gone') raise('ValueError', 'that request is already finished'); return l! };
      const pay = (l: any) => { const k = l.h.at.key, c = (w().paid.get(k) || 0) + 1; w().paid.set(k, c); if (c > 1) w().twice++; r.emit('pay', { road: l.road, late: c > 1 }) };
      return {
        next_request: () => { act(2); const l = r.tray[0]; if (!l) return raise('RuntimeError', 'no request is waiting. Call wait() first'); return l.h },
        ledger_has: (_v, [k]) => { act(3); return w().stone.has(k) }, ledger_write: (_v, [k]) => { if (typeof k !== 'string') raise('TypeError', 'ledger_write() needs request.key'); act(3); w().stone.add(k); bolt(); return null },
        pay: (_v, [h]) => { const l = req(h, 'pay'); act(20); pay(l); bolt(); return null }, pay_and_write: (_v, [h]) => { const l = req(h, 'pay_and_write'); act(28); pay(l); w().stone.add(l.h.at.key); bolt(); return null },
        finish: (_v, [h]) => { const l = req(h, 'finish'); act(3); l.state = 'gone'; r.tray.splice(r.tray.indexOf(l), 1); r.good++; r.emit('send', { road: l.road, late: false }); bolt(); return null },
      };
    },
    judge: r => { let two = 0, none = 0; for (const k of r.world.keys) { const c = r.world.paid.get(k) || 0; if (c > 1) two++; if (!c) none++ } return two || (none && !r.left) ? [two && `${two} paid more than once`, none && !r.left && `${none} never paid`].filter(Boolean).join(', ') : '' },
    view: r => {
      const w = r.world, short = (k: string) => k.slice(4), t = r.tray.slice(0, 6), s = [...w.stone].slice(-6) as string[], p = [...w.paid].slice(-30) as [string, number][];
      return [{ kind: 'cells', label: `In the tray, ${r.tray.length} (arrow: in the ledger)`, v: t.length ? t.map(l => short(l.h.at.key)) : [null], mark: idx(t.length, i => w.stone.has(t[i].h.at.key)) }, { kind: 'cells', label: `Stone ledger, ${many(w.stone.size, 'key')} (cross: not paid)`, v: s.length ? s.map(short) : [null], bad: idx(s.length, i => !w.paid.has(s[i])) }, { kind: 'cells', label: `Times paid, newest last (${w.twice} too many)`, v: p.length ? p.map(x => x[1]) : [null], bad: idx(p.length, i => p[i][1] > 1) }];
    },
    hints: ['The same key can arrive twice. How will you know you have paid it before?', 'A set in your program remembers keys, until the lightning. What survives a restart?', 'Imagine lightning after each single line of your program. Is there any gap where the coins are gone but the ledger does not know?', '# For each request:\n#   if the ledger has the key: only finish it\n#   otherwise: which call leaves no gap? Then finish it'],
    card: { name: 'Idempotency', plain: 'Doing it twice has the same effect as doing it once, because the first time left a mark in the same move.', work: 'Payment APIs with idempotency keys, message queues that deliver twice, and any job that can crash halfway.', practise: 'In real SQL: a table with a unique key, and the insert and the payment in one transaction', say: 'Why is "exactly once delivery" really "at least once, plus idempotency"?', twist: 'The payment happens at a bank you do not control, so there is no pay_and_write. Now what?' },
    found: ['The last request pays for a lamp to be put back on the ridge. It is signed by the whole valley.', 'The air feels heavy. Every undelivered letter of the last eleven years is up there, circling. It was never weather.'],
  },
  {
    id: 'the-storm', seed: 6, storm: 1,
    title: 'The storm', job: 'Bring eleven years of lost post home', need: [.97, .95, .97], sizes: ['120 letters', '700 letters, lightning', '3,500 letters, everything'], par: 350438, boss: true,
    brief: ['The storm is not weather. It is every letter Marrow\'s code ever sent in circles, and tonight it all lands on your roof.', 'Letters have deadlines. Books are across the river. Lightning wipes your memory and drops whatever you were holding back into the tray. The books on your desk stay where they are.', 'Everything you have built is in lib.py if you put it there. You will need it.'],
    calls: [...W, ['DESK', 'free', 'How many books fit on the desk'], ['desk_books()', '1 tick a book', 'A list of the names on the desk right now'], ['fetch(name)', '400 ticks', 'Bring a book to the desk'], ['put_back(name)', '5 ticks', 'Clear a book off the desk'], ['send(letter)', '40 ticks', 'Needs the book. Leave before letter.due']],
    start: `from heapq import heappush, heappop\n\n# Lightning restarts this file from the top.\n# What do you need to find out again?\n\nwhile is_open():\n    wait()\n    letter = take()\n    print(letter)\n    break\n`,
    setup(r, w) {
      const n = [120, 700, 3500][w], cap = [10, 40, 120][w]; const nm = shuffle(NAMES.slice(), r.rnd).slice(0, cap * 8), seq = drifting(r, n, nm, Math.round(cap * [.7, .8, .8][w]), [.05, .05, .04][w]); Object.assign(r.world, { cap, desk: new Set(), all: new Set(nm), fetched: 0, bolts: [] as number[] });
      // Post falls in gusts: a long lull, then a burst that no one can answer in arrival order.
      const URG = [3000, 3500, 4000], G = [20, 100, 200][w]; let t = 0; seq.forEach((to, i) => { const warm = Math.max(0, cap * 420 - t), gust = Math.floor(i / G) % 3 === 2, urgent = r.rnd() < .25; r.letter(t, t + warm + (urgent ? URG[w] : [12000, 20000, 40000][w]) + Math.floor(r.rnd() * 800), NAMES.indexOf(to) % 40, { to }); t += 1 + gap(r, gust ? 22 : [200, 180, 220][w]) }); r.dawn = t + cap * 420 + 30000;
      for (let i = 0, k = [0, 3, 8][w]; i < k; i++) r.world.bolts.push(Math.floor(t * (i + .4 + r.rnd() * .5) / k));
    },
    consts: r => ({ DESK: r.world.cap }),
    api: r => { const b = books(r, 400, 40), s = b.send; return { ...b, desk_books: () => { r.spend(r.world.desk.size); return new List([...r.world.desk]) }, send: (vm, a) => { s(vm, a); if (r.world.bolts.length && vm.now >= r.world.bolts[0] && r.left > 0) { r.world.bolts.shift(); r.strike() } return null } } },
    view: r => {
      const w = r.world, p = pile(r), need = new Set([...r.tray.slice(0, 40), ...p].map(l => l.h.at.to)), b = [...w.desk] as string[], v = Array.from({ length: w.cap }, (_, i) => i >= b.length ? 0 : need.has(b[i]) ? 2 : 1);
      return [timeLeft(r, 'Time left in your pile, in your order', p), trayLeft(r), { kind: 'grid', label: `Desk, ${b.length} of ${w.cap} books (lit: needed now)`, w: Math.min(30, w.cap), v }];
    },
    hints: ['Win the small wave first with the simplest code that works. Then see which part breaks when it grows.', 'You have solved each piece on its own: urgent first, a small desk, a restart that forgets. Which piece is failing right now? The board shows the time left in your pile and in the tray, and which books are needed now.', 'After lightning your heap is empty, but the letters are back in the tray, and the desk still holds books your new program has never heard of.', '# At the top of the file:\n#   rebuild what you know about the desk from desk_books()\n# In the loop:\n#   empty the tray into the heap\n#   take the most urgent letter\n#   make sure its book is on the desk (LRU)\n#   send it'],
    card: { name: 'A small system', plain: 'A scheduler, a cache and crash recovery, all holding each other up under load.', work: 'This is the shape of a real service. A request queue, a cache in front of slow storage, and a restart that rebuilds its state.', practise: 'Say it as a system design answer in five minutes: load, storage, cache, failure, what breaks first', say: 'Which part would you add a second copy of first, and what new problem would that create?', twist: 'Two desks, two postmasters, one tray.' },
    found: ['The last letter comes down slowly, like a leaf. There is no name on it. It is for whoever turns the lights back on.', '"I only wanted one letter to arrive. I should have tried slower. The office is yours now. Look under the floor when you are ready. Something down there has been learning to read. O. M."', 'The letter with your name still lies in the drawer. You look at the postmark again. It has changed, and it still says tomorrow.', 'Beyond the ridge, one by one, the lamps of another valley are answering.'],
  },
];
