import { Dict, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { shuffle, gap, int, num, Host } from '../kit.ts';

/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const push = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
const between = (r: Run, a: number, b: number) => a + (b - a) * r.rnd();
const whole = (r: Run, a: number, b: number) => Math.floor(between(r, a, b + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];

// ---- near the door: ports far from the house, each with a shelf, and one island on the way ----
const SECOND = 50; // ticks
type Page = { path: string; used: string[]; life: number; ver: number };
/** A copy of a page: what it was made for, when it left the house, and which version it is. */
type Copy = { page: Page; is: Record<string, any>; ver: number; born: number };
type Shelf = { d: Dict; same: Set<string>; last: { t: string; twice: boolean }[] };
const label = (c: Copy) => [c.page.path, ...c.page.used.map(u => c.is[u])].join(' ');
const age = (r: Run, c: Copy) => Math.ceil((r.vm.now - c.born) / SECOND);

// ---- grow in time ----
const FILL = 8, FLYING = 3, TIED = 1;
/** up: flying. fill: minutes when a balloon that is being filled can fly. rise: the same for tied ones on their way up. tied, soon: ready on the rope, and being filled for the rope. */
type Fleet = { t: number; up: number; fill: number[]; rise: number[]; tied: number; soon: number[]; rope: number; coins: number };
const fleet = (up: number): Fleet => ({ t: 0, up, fill: [], rise: [], tied: 0, soon: [], rope: 0, coins: 0 });
const all = (f: Fleet) => f.up + f.fill.length + f.rise.length;
const order = (f: Fleet, n: number, rope: number) => {
  f.rope = rope;
  while (all(f) < n) if (f.tied) { f.tied--; f.rise.push(f.t + 1) } else if (f.soon.length) f.fill.push(f.soon.shift()!); else f.fill.push(f.t + FILL);
  while (all(f) > n) { const room = f.tied + f.soon.length < rope; if (f.fill.length) { const x = f.fill.pop()!; if (room) f.soon.push(x) } else { if (f.rise.length) f.rise.pop(); else f.up--; if (room) f.tied++; else if (f.soon.length) { f.soon.pop(); f.tied++ } } }
  while (f.tied + f.soon.length < rope) f.soon.push(f.t + FILL); while (f.tied + f.soon.length > rope) if (f.soon.length) f.soon.pop(); else f.tied--;
  f.fill.sort((a, b) => a - b); f.soon.sort((a, b) => a - b);
};
/** One minute passes: what was filled is ready, and everything costs its coins. */
const tick = (f: Fleet) => { const t = f.t++; while (f.fill.length && f.fill[0] <= t) { f.fill.shift(); f.up++ } while (f.rise.length && f.rise[0] <= t) { f.rise.shift(); f.up++ } while (f.soon.length && f.soon[0] <= t) { f.soon.shift(); f.tied++ } f.coins += FLYING * (all(f) + f.soon.length) + TIED * f.tied; return t };

// ---- pay for what ----
const WEEK = 168, SIGNED = 50, RENTED = 100, LENT = 25, ASK = 3, HOLDS = 1000, HANDS = 40; // pence an hour, pence for ten asks, asks an hour, balloons that can work on the pile at once

const HOUSES = 'The harbour office,The bakery,The school,The ferry line,The fish market,The theatre,The bank,The hospital,The post boat,The library,The shipyard,The newspaper,The bath house,The lighthouse store'.split(',');

// ---- nothing lost ----
type Msg = { h: Host; id: number; at: number; due: number; sort: string; len: number; ill: '' | 'fail' | 'fall'; cured: number; tries: number; until: number; box: boolean; struck: boolean; worked: number; down: number; vain: number; out: number; gone: boolean };
const FALL = 9000;

export const cloudA: Night[] = [
  {
    id: 'near-the-door', place: 'network', title: 'Near the door', job: 'Answer far away, and cross the sea as little as you can', need: [1, .98, .98], sizes: ['60 asks at 3 ports', '1,500 asks at 6 ports', '8,000 asks at 8 ports'], par: 741, words: ['Right answer', 'Wrong or old', 'Still to come'],
    brief: ['On the roof of a tall house in Lowmere, balloons pull at their ropes. Each one carries a calculating machine in its basket. "Anselm Grey," says the man with the notebook. "You came up forty-one steps. They cost me eleven pence a step to build. I am glad that somebody uses them."',
      'His house makes weather pages for ports across the sea. People ask at the nearest port. A port can answer from its own shelf, or somebody sails to the house and back. Halfway lies an ISLAND with one big shelf that all the ports can use for free. Only sailing to the house costs money, and Anselm has paid for TRIPS trips.',
      'A page says how many seconds it is good for, counted from the moment it left the house. It also says, in page.used, what the house looked at to make it. Some pages are made again before that time is over. Then you get a note, and from that moment the old page is wrong. Your shelves know nothing about that. Give everyone their own right page.'],
    calls: [['is_open()', 'free', 'True while asks are still to come'], ['next_note()', '1 tick', 'Sleep until something happens. note.kind is \'ask\' or \'changed\'. A changed note has only .path'], ['note.port, note.path, note.lang, note.size, note.reader, note.ship', 'part of an ask', 'Where somebody asks, for what, and who they are. note.line is all of it in one text'], ['look(place, key)', '1 tick', 'The page under this key on a shelf, or None. place is a port number or ISLAND'], ['keep(place, key, page, seconds)', '2 ticks', 'Put a page on a shelf. It falls off after that many seconds'], ['wipe(place, path=None)', '2 ticks', 'Throw away every page with this path from a shelf. Without a path: everything'], ['bring(ask)', '1 trip and 20 ticks', 'Sail to the house and fetch the page for this ask'], ['page.path, page.used, page.good_for, page.age', 'part of a page', 'What it is, the names of what the house looked at, the seconds it is good for, and the seconds since it left the house'], ['give(ask, page)', '1 tick', 'Answer the person'], ['PORTS', 'free', 'How many ports there are, numbered from 0'], ['ISLAND', 'free', 'The place halfway, for look(), keep() and wipe()'], ['TRIPS', 'free', 'How many trips are paid for']],
    start: `# Every port keeps what it fetched, for one minute.
while is_open():
    note = next_note()
    if note.kind == 'ask':
        page = look(note.port, note.line)
        if page is None:
            page = bring(note)
            keep(note.port, note.line, page, 60)
        give(note, page)
`,
    setup(r, w) {
      const P = [3, 6, 8][w], N = [60, 1500, 8000][w], langs = ['en', 'fr', 'no', 'pt'], sizes = ['small', 'wide', 'huge'], pages: Page[] = [];
      const add = (n: number, word: string, used: string[], life: () => number) => { for (let i = 1; i <= n; i++) pages.push({ path: `${word}/${i}`, used, life: life(), ver: 1 }) };
      add([2, 8, 16][w], 'map', ['size'], () => 86400); add([2, 6, 12][w], 'story', ['lang'], () => 86400); add([1, 2, 4][w], 'warning', ['lang', 'size'], () => 86400); add([1, 3, 5][w], 'wind', [], () => whole(r, 4, 10) * 60); if (w) add(1, 'letters', ['reader'], () => 0);
      const wind = pages.filter(p => p.path.startsWith('wind')), still = shuffle(pages.filter(p => p.life === 86400), r.rnd), mail = pages.filter(p => !p.life), hot = () => still[Math.floor(r.rnd() ** 1.8 * still.length)];
      const notes: any[] = []; let t = 200; const asks = [70, 55, 45][w];
      for (let i = 0; i < N; i++) { const u = r.rnd(), page = u < .3 ? pick(r, wind) : mail.length && u < .33 ? mail[0] : hot(); notes.push({ t, page, port: Math.floor(r.rnd() * P), lang: pick(r, langs), size: pick(r, sizes), reader: whole(r, 1000, 1000 + N), ship: whole(r, 100, 999) }); t += 1 + gap(r, asks) }
      for (let i = [1, 14, 70][w]; i > 0; i--) notes.push({ t: Math.round(between(r, .1, .97) * t), page: hot(), changed: true });
      notes.sort((a, b) => a.t - b.t);
      // What a tidy program needs: one trip whenever the island has no good copy.
      const best = new Map<string, number>(), ver = new Map<Page, number>(); let trips = 0; for (const n of notes) { if (n.changed) { ver.set(n.page, (ver.get(n.page) ?? 1) + 1); continue } const k = [n.page.path, ver.get(n.page), ...n.page.used.map((x: string) => n[x])].join(), b = best.get(k); if (b === undefined || n.t - b >= n.page.life * SECOND) { trips++; best.set(k, n.t) } }
      r.total = N; r.dawn = t * 3 + 100000; r.world = { P, notes, i: 0, cur: null, asks: new Map(), copies: new Map<Host, Copy>(), shelves: Array.from({ length: P + 1 }, (): Shelf => ({ d: new Dict(), same: new Set(), last: [] })), trips: 0, next: 0, max: w ? Math.ceil(trips * 1.4) + 10 : 60, tail: [] as { t: string; bad: boolean }[], hist: [] as number[], from: '', focus: 0 };
    },
    consts: r => ({ PORTS: r.world.P, ISLAND: 'island', TRIPS: r.world.max }),
    api: r => {
      const w = r.world, place = (x: Val): number => x === 'island' ? w.P : typeof x === 'number' ? int(x, 'the port', 0, w.P - 1) : raise('TypeError', `a place is a port number or ISLAND, not ${typeName(x ?? null)}`);
      const show = (c: Copy) => { const h = new Host('page', { path: c.page.path, used: new Tuple(c.page.used.slice()), good_for: c.page.life, age: age(r, c) }); w.copies.set(h, c); return h };
      const copy = (h: Val, f: string): Copy => w.copies.get(h) ?? raise('TypeError', `${f}() needs a page from look() or bring(), not ${typeName(h ?? null)}`), asked = (h: Val, f: string) => w.asks.get(h) ?? raise('TypeError', `${f}() needs an ask, such as a note with kind 'ask', not ${typeName(h ?? null)}`);
      const miss = (why: string, word: string) => { r.lost++; r.blame(why); push(w.tail, { t: word, bad: true }, 18); r.emit('lost', { road: w.cur.port * 4 }); w.cur = null };
      return {
        next_note: () => {
          r.spend(1); if (w.cur) miss(`somebody asked for ${w.cur.page.path}, and you went on without giving them a page`, 'none'); if (r.left <= 0) return null;
          const n = w.notes[w.i++]; rest(r, n.t); if (n.changed) { n.page.ver++; r.emit('flood', { road: w.i % 40 }); return new Host('note', { kind: 'changed', path: n.page.path }) }
          w.cur = n; w.from = 'port'; const h = new Host('ask', { kind: 'ask', port: n.port, path: n.page.path, lang: n.lang, size: n.size, reader: n.reader, ship: n.ship, line: `${n.page.path}?lang=${n.lang}&size=${n.size}&reader=${n.reader}&ship=${n.ship}` }); w.asks.set(h, n); r.emit('arrive', { id: w.i }); return h;
        },
        look: (vm, [p, k]) => { const i = place(p), d: Dict = w.shelves[i].d; r.spend(1); const kk = vm.key(k ?? null, d.m), e: any = d.m.get(kk); if (!e) return null; if (e[1].until <= vm.now) { d.m.delete(kk); return null } w.from = i === w.P ? 'isle' : 'port'; return show(e[1].c) },
        keep: (vm, [p, k, h, s]) => {
          const i = place(p), c = copy(h, 'keep'), secs = num(s, 'the seconds'), q: Shelf = w.shelves[i], d = q.d; r.spend(2); const kk = vm.key(k ?? null, d.m); if (secs <= 0) { d.m.delete(kk); return null }
          const old: any = d.m.get(kk), id = label(c); if (i < w.P) { push(q.last, { t: id, twice: !old && q.same.has(id + c.ver + '/' + (c.page.life < 86400 ? c.born : 0)) }, 8); q.same.add(id + c.ver + '/' + (c.page.life < 86400 ? c.born : 0)); w.focus = i } d.m.set(kk, [k, { c, until: vm.now + Math.min(secs, 1e7) * SECOND }] as any); return null;
        },
        wipe: (_v, [p, x]) => { const i = place(p), d: Dict = w.shelves[i].d; r.spend(2); if (x == null) d.m.clear(); else { if (typeof x !== 'string') raise('TypeError', `wipe() needs a path, such as note.path, not ${typeName(x)}`); for (const [k, e] of d.m as Map<any, any>) if (e[1].c.page.path === x) d.m.delete(k) } return null },
        bring: (_v, [h]) => { const n = asked(h, 'bring'); r.spend(20); w.trips++; w.from = 'SEA'; if (w.trips > w.max) r.blame(`the money for ${w.max} trips is gone, and you sailed again`); r.emit('fetch', { n: 1 }); return show({ page: n.page, is: n, ver: n.page.ver, born: r.vm.now }) },
        give: (_v, [h, g]) => {
          const n = asked(h, 'give'), c = copy(g, 'give'); if (n !== w.cur) raise('ValueError', 'this ask is over. Give a page before you call next_note() again'); r.spend(1); const who = `reader ${n.reader}`, other = c.page.used.find(u => c.is[u] !== n[u]);
          if (w.i >= w.next) { w.hist.push(w.trips); w.next += w.notes.length / 70 }
          if (c.page !== n.page) miss(`${who} asked for ${n.page.path} and got ${c.page.path}`, 'other'); else if (other) miss(other === 'reader' ? `${who} got the private letters of reader ${c.is.reader}` : `${who} asked for ${n.page.path} with ${other} = ${n[other]} and got ${c.is[other]}`, other === 'reader' ? 'leak' : 'other');
          else if (c.ver !== c.page.ver) miss(`${who} got an old ${c.page.path}. It had been made again since then`, 'old'); else if (age(r, c) > c.page.life + 5) miss(`${who} got a ${c.page.path} that left the house ${age(r, c)} seconds ago. It is good for ${c.page.life}`, 'old');
          else { r.good++; push(w.tail, { t: w.from, bad: false }, 18); r.emit('send', { road: n.port * 4, late: false }); w.cur = null } return null;
        },
      };
    },
    judge: r => r.world.trips > r.world.max ? `you sailed ${r.world.trips} times, and Anselm paid for ${r.world.max}` : '',
    score: r => r.world.trips, unit: 'trips across the sea',
    view: r => {
      const w = r.world, s: Shelf = w.shelves[w.focus];
      return [
        { kind: 'cells', label: 'Where the last answers came from. Marked: a trip over the sea. Red: old, not theirs, or a leak', v: w.tail.map((x: any) => x.t), mark: w.tail.flatMap((x: any, i: number) => x.t === 'SEA' ? [i] : []), bad: w.tail.flatMap((x: any, i: number) => x.bad ? [i] : []) },
        { kind: 'cells', label: `Newest on the shelf of port ${w.focus}. Red: that same page lay there already, under another key`, v: s.last.map(x => x.t), bad: s.last.flatMap((x, i) => x.twice ? [i] : []) },
        { kind: 'line', label: `Trips so far. ${r.good + r.lost} of ${r.total} asks are answered`, v: w.hist.slice(), limit: w.max },
      ];
    },
    hints: ['Look at the shelf on the board. The same page lies there again and again. print(note.line) for a few asks: what is different in them, and does it change the page?',
      'The house tells you what it looked at to make a page. If two people differ only in something the house never looked at, can they share one page? And what must never be shared?',
      'Build the key from the path and from the things named in page.used, and nothing else. You only know those names after the first trip for a path, so remember them. Look at the port first, then on the island, then sail. When a changed note comes, the old page may lie in nine places. And a page that lay on the island for four minutes is four minutes old when it reaches the port.',
      'used = {}      # path -> names, from the first page of that path\n\ndef key_of(ask):\n    ...        # path, then getattr(ask, name) for each name\n\n# for an ask:\n#   look at the port\n#   nothing? look on the island\n#       nothing? bring it, learn its names, keep it on the island\n#       keep it at the port too, but for how many seconds?\n#           page.good_for ...\n# for a changed note:\n#   wipe the path. Where?'],
    card: { name: 'CDN: cache key, TTL, purge and origin shield', plain: 'Keep pages near the reader. The key holds exactly what changes the answer: one thing too many and nothing is ever found, one too few and people get a page that is not theirs.', work: 'Cloudflare, CloudFront and Fastly do this for most of the web. Links with tracking words at the end are a classic way to make every key different, so teams strip them from the key. The other mistake is worse: at Christmas 2015 a wrong cache setting showed people on Steam the account pages of strangers. page.used is the Vary header, good_for is max-age, page.age is the Age header, and the island is an origin shield, also called a tiered cache. A page that came through the shield has already used up part of its time. Real purges reach far places at different moments, so clear the shield before the edge, or the edge fills itself again with the old page. Often it is easier to put a version into the file name and never purge at all. Tonight asks come one at a time. In real life a hundred may miss at the same moment, and the shield then sends only one of them to the house.', practise: 'Run curl -sI twice on a picture from a big website. Find cache-control, age and vary, and a header such as x-cache or cf-cache-status. Explain each one.', say: 'The hit rate of your CDN fell from 95% to 20% on the day marketing started a campaign. The pages did not change. Where do you look first?', twist: 'The house is down for ten minutes, and the pages on your shelves run out one by one. Would you give people a page that is five minutes too old? For which paths never?' },
    found: ['Anselm closes the notebook. "Eight thousand people read the weather tonight, and seven thousand of them never knew that we exist," he says. "That is the best thing anyone can say about us."',
      'From the roof you can see far out over the water. A light there goes on and off, always in the same slow order. "I worked out what it burns in a year," says Anselm. "I never found out who pays."'],
  },
  {
    id: 'grow-in-time', place: 'ridge', title: 'Before the ferry', job: 'Have enough balloons in the air when the crowd comes', need: [.97, .97, .97], sizes: ['90 quiet minutes', '360 minutes, sudden crowds', '900 minutes, more of them'], par: 62683, words: ['Answered', 'Gave up', 'Waiting or to come'],
    brief: ['The balloons of the house also work for the quay below. People come and ask: which boat, which weather, which way? A flying balloon answers EACH asks a minute. The crowd comes all at once and is soon gone again. After two minutes of waiting people give up, and they tell their friends.',
      'An empty balloon must first be filled, and that takes FILL minutes. "You pay for it from the first minute, of course," says Anselm. Every balloon that flies or is being filled costs 3 coins a minute. A full balloon can also wait on its rope. That costs 1 coin a minute, and it is in the air one minute after you ask for it.',
      'Decide after every minute how many should fly, and how many should wait on the rope. You have COINS for the whole night. Anselm wrote down every ask of the last five nights, minute by minute, in five notebooks. He says that nobody ever reads them.'],
    calls: [['is_open()', 'free', 'True while the night goes on'], ['minute()', '5 ticks', 'Sleep until the next minute is over. Returns .number (from 0), .asks, .waiting, .flying, .filling and .tied'], ['fly(n)', '1 tick', 'How many balloons should be in the air, those on their way up included'], ['tie(n)', '1 tick', 'How many full balloons should wait on their ropes. Starts at 0'], ['HISTORY', 'free', 'Five lists, one for each of the last five nights: the asks in every minute'], ['EACH', 'free', 'Asks one flying balloon answers in a minute'], ['FILL', 'free', 'Minutes to fill an empty balloon'], ['MINUTES', 'free', 'How long the night is'], ['COINS', 'free', 'The coins for the whole night']],
    start: `# Looks at the last minute and sends up enough for it.
from math import ceil

while is_open():
    now = minute()
    fly(ceil(now.asks * 1.3 / EACH) + 1)
`,
    setup(r, w) {
      const M = [90, 360, 900][w], F = [0, 5, 13][w], EACH = 10, base = between(r, 24, 34), quiet = (m: number, up = 1) => up * (w ? base + 8 * Math.sin(m / 60) : 15 + m * .35) * between(r, .88, 1.12);
      const ferries: { at: number; top: number; long: number }[] = []; let t = whole(r, 28, 40); for (let i = 0; i < F; i++) { ferries.push({ at: t, top: between(r, 260, 560), long: whole(r, 4, 6) }); t += Math.round((M - 40) / F * between(r, .8, 1.2)) } while (ferries.length && ferries[ferries.length - 1].at > M - 12) ferries.pop();
      const night = (odd: number) => {
        const a = Array.from({ length: M }, (_, m) => quiet(m)), odds: number[] = [];
        for (const f of ferries) { const at = f.at + whole(r, -1, 1), top = f.top * between(r, .88, 1.12); for (let i = 0; i < f.long; i++) a[at + i] += top * between(r, .93, 1.07) }
        for (let i = 0, tries = 0; i < odd && tries < 400; tries++) { const at = whole(r, 20, M - 16); if (ferries.some(f => Math.abs(f.at - at) < 16) || odds.some(x => Math.abs(x - at) < 25)) continue; const top = between(r, 80, 125), long = whole(r, 7, 10); for (let k = 0; k < long; k++) a[at + k] += top * between(r, .93, 1.07); odds.push(at); i++ }
        return { a: a.map(x => Math.round(x)), odds };
      };
      const hist = Array.from({ length: 5 }, () => night([0, 1, 3][w]).a), now = night([0, 2, 8][w]);
      // What a careful keeper spends: the ferries of the last nights, seen FILL minutes early, and a few balloons on the rope.
      const f = fleet(5), usual = Array.from({ length: M }, (_, m) => hist.map(h => h[m]).sort((a, b) => a - b)[2]); for (let m = 0; m < M; m++) { tick(f); const seen = Math.max(...usual.slice(m + 1, m + FILL + 4), now.a[m]); order(f, Math.ceil(seen * 1.2 / EACH), w ? 13 : 0) }
      r.world = { M, EACH, load: now.a, hist, f: fleet(5), q: [] as number[][], qn: 0, max: Math.ceil(f.coins * [3.6, 1.3, 1.3][w]), log: [] as number[][] }; r.total = now.a.reduce((a: number, b: number) => a + b, 0); r.dawn = (M + 10) * 1200;
    },
    consts: r => ({ HISTORY: new List(r.world.hist.map((h: number[]) => new List(h.slice()))), EACH: r.world.EACH, FILL, MINUTES: r.world.M, COINS: r.world.max }),
    api: r => {
      const w = r.world, f: Fleet = w.f, count = (x: Val, what: string) => int(x, what, 0, 400);
      return {
        minute: () => {
          r.spend(5); if (f.t >= w.M && !w.q.length) return raise('RuntimeError', 'the night is over'); rest(r, (f.t + 1) * 1000); const t = tick(f), a = w.load[t] ?? 0; if (a) { w.q.push([t, a]); w.qn += a }
          let cap = f.up * w.EACH, done = 0, left = 0; while (cap > 0 && w.q.length) { const b = w.q[0], k = Math.min(cap, b[1]); b[1] -= k; cap -= k; done += k; if (!b[1]) w.q.shift() }
          while (w.q.length && (w.q[0][0] <= t - 2 || t >= w.M - 1)) left += w.q.shift()[1]; w.qn -= done + left; r.good += done; r.lost += left;
          if (left) { r.blame(`${left} people gave up at minute ${t}: ${a} asks came in that minute, and ${f.up} balloons in the air can answer ${f.up * w.EACH}`); r.emit('lost', { road: t % 40 }) } for (let i = Math.min(5, Math.ceil(done / 80)); i > 0; i--) r.emit('send', { road: (t * 7 + i * 5) % 40, late: false });
          push(w.log, [a, f.up * w.EACH, left], 60); return new Host('report', { number: t, asks: a, waiting: w.qn, flying: f.up, filling: f.fill.length + f.soon.length, tied: f.tied });
        },
        fly: (_v, [x]) => { const n = count(x, 'the number to fly'); r.spend(1); order(f, n, f.rope); return null },
        tie: (_v, [x]) => { const n = count(x, 'the number to tie'); r.spend(1); order(f, all(f), n); return null },
      };
    },
    judge: r => r.world.f.coins > r.world.max ? `the balloons cost ${r.world.f.coins} coins, and you had ${r.world.max}` : '',
    score: r => r.world.f.coins, unit: 'coins for balloons',
    view: r => {
      const w = r.world, f: Fleet = w.f, h: number[][] = w.log, from = Math.max(0, f.t - 40), book = w.hist[4].slice(from, from + 60), n = Math.min(120, all(f) + f.soon.length + f.tied);
      return [
        { kind: 'line', label: 'Asks each minute. Dashed: what the balloons in the air can answer', v: h.map(x => x[0]), v2: h.map(x => x[1]) },
        { kind: 'line', label: 'Asks tonight. Dashed: the same minutes in the last notebook, and the 20 minutes after them', v: [...w.load.slice(from, f.t)], v2: book },
        { kind: 'grid', label: `Coins ${Math.round(100 * f.coins / w.max)}%, night ${Math.round(100 * Math.min(1, f.t / w.M))}%. Blue: ${f.up} fly. Yellow: ${f.fill.length + f.rise.length + f.soon.length} on their way. Grey: ${f.tied} on the rope`, w: 30, v: Array.from({ length: Math.max(60, Math.ceil(n / 30) * 30) }, (_, i) => i < f.up ? 4 : i < all(f) + f.soon.length ? 2 : i < n ? 1 : 0) },
      ];
    },
    hints: ['Look at the two lines on the board. The balloons do come, in the right number. When do they come, and where are the people by then?',
      'How long does a crowd stay, and how long does filling take? No rule that waits for the crowd can win that race. So who could tell you early? Look at the dashed line in the second picture, or print a few minutes of every notebook side by side.',
      'Most crowds come at the same minute every night, give or take one. Take the usual number for each minute, and order for the highest number in the next FILL minutes and a little more. A crowd that is in one notebook only was an accident, so planning for the highest of the five costs coins for nothing. But accidents will happen tonight too. How many balloons would they need, and how could those be ready without paying the full price?',
      'usual = []\nfor m in range(MINUTES):\n    five = sorted(night[m] for night in HISTORY)\n    usual.append(...)\n\ntie(...)            # enough for a crowd that nobody expects\nwhile is_open():\n    now = minute()\n    soon = usual[now.number + 1 : now.number + ...]\n    known = max(soon, default=0)\n    # what is planned, or what is really there: the larger one\n    need = max(known * 1.2, ...)\n    fly(ceil(need / EACH))'],
    card: { name: 'Predictive and scheduled scaling, and warm pools', plain: 'If a machine needs longer to start than the crowd stays, reacting is always too late. Order ahead for what you can know, and keep a few half-ready for what you cannot.', work: 'Cloud providers sell all three parts. Scheduled scaling follows a clock. Predictive scaling learns the daily and weekly shape from past load. A warm pool keeps machines that have already started once and now wait at a lower price. Serverless functions have the same problem under the name cold start, and provisioned concurrency is their rope. A reactive rule still belongs underneath, for the night when the forecast is wrong. Before a known event, such as a ticket sale or a big match, teams simply raise the minimum by hand an hour early. The model is simple: here every balloon needs the same time and a surplus one stops at once. Real machines start at different speeds, and before they stop they must finish what they hold.', practise: 'Take the request counts of any service for the last two weeks, or invent some with a daily peak. Compute the median for each minute of the day, and count how often the real load was more than 20% above it.', say: 'Your service needs six minutes to start a machine, and the daily peak at nine lasts ten minutes. The autoscaler is set perfectly. Why do users still see errors, and what do you change?', twist: 'On Sunday the clocks go back by one hour. What does your plan do on Monday morning?' },
    found: ['The last boat leaves, and the quay is empty in a minute. Three balloons are still in the air with nothing to do. "Nine coins a minute," says Anselm, and looks at them for a while. He does not call them down.',
      'He puts the five notebooks back on the shelf, next to some three thousand others. "So that is what they were for," he says.'],
  },
  {
    id: 'pay-for-what', place: 'yard', title: 'Pay for what', job: 'Serve every house for a month without an empty purse', need: [1, .97, .97], sizes: ['3 days, 3 small houses', '7 days, 7 houses', '28 days, 12 houses'], par: 1887618, words: ['Good hours', 'Bad hours', 'Still to come'],
    brief: ['Anselm runs machines for other houses in Lowmere. Each house sends its own number of asks every hour, and you decide how they are paid for. The purse holds PENCE for the whole month. When it is empty, the balloons come down. "Everyone asks me what a balloon costs," says Anselm. "Nobody asks me when."',
      'There are three prices. A signed balloon costs 50 pence an hour, but you pay for 168 hours in a row, needed or not. A rented one costs 100 pence for one hour. Both hold up to HOLDS asks an hour and work for one house only. Every ask that finds no room in a balloon is sold by the piece, at 3 pence for 10 asks. All asks are always answered. Only the price changes.',
      'Each day begins with a pile of sums, counted in balloon hours. It must be done before the day ends, or the whole day counts as bad. At most HANDS balloons can work on it at once. You can rent them, or borrow other people\'s spare ones for 25 pence. Their owners may call all of them back at any moment, sometimes for most of a day. Then that hour\'s work is gone, and you still pay.'],
    calls: [['is_open()', 'free', 'True while hours are still to come'], ['hour()', '5 ticks', 'Sleep until the next hour begins. Returns .number (from 0), .asks (a list, one number for each house), .pile, .hours_left (of this day), .called_back (did it happen in the last hour) and .purse'], ['forecast(house)', '5 ticks', 'The asks of a house in each hour from now on, for 168 hours or until the month ends. Anselm is never far off'], ['sign(house, balloons)', '5 ticks', 'Add signed balloons for this house, for 168 hours from now'], ['rent(house, balloons)', '2 ticks', 'Rent balloons for this hour only. With PILE as the house, they work on the pile'], ['borrow(balloons)', '2 ticks', 'Borrow balloons for the pile, for this hour only'], ['HOUSES', 'free', 'How many houses there are, numbered from 0'], ['PILE', 'free', 'Stands for the pile in rent()'], ['HANDS', 'free', 'The most balloons that can work on the pile at once'], ['HOLDS', 'free', 'Asks one balloon holds in an hour'], ['PENCE', 'free', 'The money for the whole month']],
    start: `# Every house pays by the piece. The pile goes into rented balloons.
while is_open():
    now = hour()
    if now.pile > 0:
        rent(PILE, min(HANDS, now.pile))
`,
    setup(r, w) {
      const D = [3, 7, 28][w], H = D * 24, names = shuffle(HOUSES.slice(), r.rnd), kinds = [['rare', 'rare', 'rare'], ['rare', 'steady', 'day', 'market', 'rare', 'market', 'day'], ['rare', 'rare', 'rare', 'steady', 'steady', 'day', 'market', 'market', 'fades', 'fades', 'grows', 'grows']][w];
      const houses = shuffle(kinds.slice(), r.rnd).map((kind: string, i: number) => {
        const big = between(r, .8, 1.25), open = whole(r, 6, 11), turn = between(r, .3, .45) * H, noon = whole(r, 9, 17), load = Array.from({ length: H + WEEK }, (_, h) => {
          const at = h % 24, day = at >= open && at < open + 10, x = kind === 'rare' ? (day ? between(r, 30, 170) : r.rnd() < .5 ? 0 : between(r, 5, 40)) : kind === 'steady' ? 5400 : kind === 'day' ? (day ? 7300 : 700) : kind === 'market' ? (at >= noon && at < noon + 3 ? 14000 : 90) : kind === 'fades' ? (h < turn ? 8000 : 160) : h < turn ? 120 : 6500;
          return Math.round(x * big * between(r, .95, 1.05)); });
        return { name: names[i], load, own: [] as number[][], rent: 0, hot: 0, log: [] as number[][] };
      });
      // Storms: the owners call all their balloons back. Some last nearly a whole day.
      const storm = Array(H).fill(false), days = shuffle(Array.from({ length: D }, (_, i) => i), r.rnd), long = [0, 1, 4][w]; if (w) for (let k = 0; k < long + [0, 1, 5][w]; k++) { const at = days[k] * 24 + (k < long ? 0 : whole(r, 2, 14)); for (let h = 0; h < (k < long ? whole(r, 21, 23) : whole(r, 3, 7)); h++) storm[at + h] = true }
      const piles = Array.from({ length: D }, () => w ? whole(r, 270, 360) : whole(r, 10, 20));
      // What a careful keeper pays: for each house and each balloon the cheapest of the three ways, and borrowed balloons for the pile until it gets tight.
      let best = 0; for (const x of houses) for (let wk = 0; wk < H; wk += WEEK) { const a = x.load.slice(wk, Math.min(H, wk + WEEK)); for (let k = 0; ; k++) { const loose = a.reduce((s: number, y: number) => s + Math.min(RENTED, Math.max(0, Math.min(HOLDS, y - k * HOLDS)) * ASK / 10), 0); if (!loose) break; best += Math.min(loose, a.length === WEEK ? WEEK * SIGNED : Infinity) } }
      piles.forEach((p, d) => { for (let h = 0, left = p; h < 24 && left > 0; h++) { const n = Math.min(HANDS, left), safe = left <= (24 - h - 2) * HANDS; best += n * (safe ? LENT : RENTED); if (!safe || !storm[d * 24 + h]) left -= n } });
      r.world = { D, H, houses, storm, piles, h: -1, pile: 0, lent: 0, hands: 0, spent: 0, purse: Math.ceil(best * [3.5, 1.17, 1.17][w]), days: [] as string[], back: false, by: [0, 0, 0, 0], idle: 0 }; r.total = H; r.dawn = H * 3000;
    },
    consts: r => ({ HOUSES: r.world.houses.length, PILE: -1, HANDS, HOLDS, PENCE: r.world.purse }),
    api: r => {
      const w = r.world, house = (x: Val, pile = false) => int(x, 'the house', pile ? -1 : 0, w.houses.length - 1), many = (x: Val) => int(x, 'the number of balloons', 0, 1000);
      const pay = (p: number, way: number) => { w.spent += p; w.by[way] += p };
      const settle = () => { // the hour that ends now
        const h = w.h; for (const x of w.houses) {
          x.own = x.own.filter((o: number[]) => o[1] > h); const own = x.own.reduce((s: number, o: number[]) => s + o[0], 0), cap = own + x.rent, by = Math.max(0, x.load[h] - cap * HOLDS) * ASK / 10, idle = cap ? (own * SIGNED + x.rent * RENTED) * Math.max(0, 1 - x.load[h] / (cap * HOLDS)) : 0;
          pay(own * SIGNED, 0); pay(x.rent * RENTED, 1); pay(by, 2); w.idle += idle; x.hot = x.hot * .95 + idle + by; push(x.log, [x.load[h], cap * HOLDS], 60); x.rent = 0;
        }
        const storm = w.storm[h], work = w.hands + (storm ? 0 : w.lent); w.back = storm && w.lent > 0; pay(w.hands * RENTED, 1); pay(w.lent * LENT, 3); w.idle += storm ? w.lent * LENT : Math.max(0, w.hands + w.lent - Math.min(HANDS, w.pile)) * (w.lent ? LENT : RENTED); w.pile = Math.max(0, w.pile - Math.min(HANDS, work)); w.hands = w.lent = 0;
        const last = h % 24 === 23, miss = last && w.pile > 0; if (w.spent > w.purse) { const p = (x: number) => Math.round(100 * x / w.spent); r.blame(`the purse was empty after hour ${h} of ${w.H}. Asks sold by the piece took ${p(w.by[2])}% of the money, and balloons with nothing to do ${p(w.idle)}%`); r.lost += r.left; for (let i = 0; i < 40; i++) r.emit('dark', { road: i }) }
        else if (miss) { r.lost += 24; r.good -= 23; r.blame(`day ${(h - 23) / 24 + 1} ended, and ${w.pile} balloon hours of its pile were not done`); r.emit('lost', { road: h % 40 }) } else { r.good++; r.emit('send', { road: h % 40, late: false }) }
        if (last) push(w.days, miss ? 'late' : 'done', 14);
      };
      return {
        hour: () => { r.spend(5); if (w.h >= 0) settle(); if (r.left <= 0) return null; rest(r, (w.h + 2) * 1000); w.h++; if (w.h % 24 === 0) w.pile = w.piles[w.h / 24]; return new Host('hour', { number: w.h, asks: new List(w.houses.map((x: any) => x.load[w.h])), pile: w.pile, hours_left: 24 - w.h % 24, called_back: w.back, purse: Math.max(0, Math.floor(w.purse - w.spent)) }) },
        forecast: (_v, [x]) => { const q = w.houses[house(x)]; r.spend(5); const h = Math.max(0, w.h); return new List(q.load.slice(h, Math.min(w.H, h + WEEK)).map((y: number) => Math.round(y / 10) * 10)) },
        sign: (_v, [x, n]) => { const q = w.houses[house(x)], k = many(n); r.spend(5); if (w.h < 0) raise('RuntimeError', 'the month has not begun. Call hour() first'); if (k) q.own.push([k, w.h + WEEK]); return null },
        rent: (_v, [x, n]) => { const i = house(x, true), k = many(n); r.spend(2); if (i < 0) w.hands = k; else w.houses[i].rent = k; return null },
        borrow: (_v, [n]) => { const k = many(n); r.spend(2); w.lent = k; return null },
      };
    },
    score: r => Math.round(r.world.spent), unit: 'pence',
    view: r => {
      const w = r.world, x = w.houses.reduce((a: any, b: any) => b.hot > a.hot ? b : a), k = (p: number) => Math.round(p / 100) / 10;
      return [
        { kind: 'line', label: `${x.name}, now the dearest mistake: asks each hour. Dashed: what its balloons hold`, v: x.log.map((q: number[]) => q[0]), v2: x.log.map((q: number[]) => q[1]) },
        { kind: 'bars', label: `Thousand pence spent. Red: for nothing. Purse ${Math.min(100, Math.round(100 * w.spent / w.purse))}% used, month ${Math.round(100 * Math.max(0, w.h) / w.H)}% gone`, v: [...w.by, w.idle].map(k), names: ['signed', 'rented', 'by the piece', 'lent', 'empty'], bad: [4] },
        { kind: 'cells', label: `The piles of the last days, and of today. Red: not done in time.${w.back ? ' The borrowed balloons are gone' : ''}`, v: [...w.days, w.pile], mark: [w.days.length], bad: w.days.flatMap((d: string, i: number) => d === 'late' ? [i] : []) },
      ];
    },
    hints: ['Look at the bars. One way of paying takes nearly all the money. For which houses is it still the right way? Print forecast(h) for a few houses and look at their shapes.',
      'Think about one balloon at a time, not about one house. The first balloon of a house may be full all week, and its eighth one only for three hours a day. Must both be paid for in the same way?',
      'For one hour: a rented balloon costs 100 pence, and the same money buys 333 asks by the piece. So how full must it be? For one week: a signed balloon costs 8,400 pence. Add up what this balloon would cost you hour by hour without the contract, and compare. Do it again every week, because some houses change. For the pile, borrowed balloons are far cheaper, but keep enough hours to finish it with rented ones.',
      'def contracts(week):\n    n = 0\n    while True:\n        # what balloon number n would save in this week\n        saved = 0\n        for asks in week:\n            share = ...       # its part of the asks, 0 to HOLDS\n            saved += min(100, share * 0.3)\n        if saved <= ...:\n            return n\n        n += 1\n\n# every hour:      rent for what is left over,\n#                  but only for a balloon that is a third full\n# every 168 hours: sign again\n# the pile:        borrow, while pile <= (hours_left - 2) * HANDS'],
    card: { name: 'Cloud pricing: serverless, on-demand, reserved and spot', plain: 'Price each machine by how many hours it is really busy. Sign for the part that is always there, rent the part that comes and goes, pay by the piece for crumbs, and use spare machines for work that can start again.', work: 'The names at AWS are Lambda (by the piece), on-demand, Savings Plans or Reserved Instances (signed), and Spot. The other big clouds sell the same four. Real contracts run for one or three years, so people sign for the quiet level and let the rest float. Spot can be up to 90% cheaper, and AWS gives a warning of two minutes before it takes a machine back. That is fine for a batch job that saves its progress, and bad for a shop. Many teams start serverless, because at a few asks an hour nothing is cheaper, and get a surprise when they grow. The numbers here are invented, but the shape is real. The simulation leaves out what often decides: the work of people who must look after machines, and the price of moving data. Real contracts also cover a whole account and not one house, so a gap in one house can be filled by another.', practise: 'Open the price page of one cloud. For a small machine and for functions with 512 MB that run 100 ms, compute at how many requests a second the machine becomes cheaper.', say: 'Your function bill grew from 40 to 9,000 dollars a month. The traffic is now the same at every hour of the day. What do you suggest, and what do you ask before you sign for three years?', twist: 'All your borrowed balloons were called back in the same hour. How would you borrow so that this is less likely? Think of different sizes and different places.' },
    found: ['Anselm adds up the month three times and finds the same number three times. He shows it to you as other people show a photograph.',
      '"The library always pays by the piece," he says. "Eleven asks last night. I once offered them a balloon for nothing, and they said they would not know where to put it."'],
  },
  {
    id: 'nothing-lost', place: 'ridge', storm: .35, title: 'Nothing lost', job: 'Get every report onto the chart, and lose none', need: [1, .97, .98], sizes: ['12 reports, 3 crews', '300 reports, 6 crews', '1,500 reports, 12 crews'], par: 1664, words: ['Safe', 'Late or lost', 'Still open'],
    brief: ['Ships send reports about the weather, and every report hangs on a long line, the oldest in front. A crew takes one up in its basket, the machine reads it, and it goes onto the big chart. Most take about 1,500 ticks, a few up to 9,000. Drawing one twice does no harm. It only takes a crew.',
      'receive(hide) gives you the oldest report and hides it for that many ticks. If you have not struck it off by then, it hangs on the line again. When a machine breaks, you hear nothing at all from that crew until it is repaired, 9,000 ticks later. Sometimes that was only the wind. But some reports break every machine that reads them, and others always come back as failed. When the menders find the reason, a note says which sort can be read from now on. There is also a box for reports that you want off the line. Nothing leaves it by itself.',
      'A sound report must be on the chart by report.due. A report that could not be read has until closing time. If its sort was repaired, it must be on the chart by then. If not, it must lie in the box, where Anselm can find it in the morning. "The chart room closes sometimes," he adds. "They never tell me either."'],
    calls: [['is_open()', 'free', 'True until closing time, or until every report is settled'], ['listen()', '1 tick', 'Sleep until the next note: .kind is \'new\' (a report came), \'done\', \'failed\' (not on the chart), \'free\' (a crew is ready), \'repaired\' (see .sort) or \'clock\' (every 2,000 ticks). .crew is the crew that is free now, or None. .report is the report of done and failed'], ['receive(hide)', '2 ticks', 'The oldest report on the line, or None. It is hidden for that many ticks'], ['report.id, report.sort, report.tries, report.due', 'part of a report', 'Its number, its sort, how often it was received, and the last tick for a sound one'], ['work(crew, report)', '2 ticks', 'Send a free crew up with it. The answer comes as a note'], ['strike_off(report)', '1 tick', 'Take it off the line for good'], ['hide(report, ticks)', '1 tick', 'Hide a report for this many ticks from now, instead of the old number'], ['park(report)', '1 tick', 'Put it into the box'], ['put_back(report)', '1 tick', 'Take it out of the box and hang it on the line. Its .tries starts again at 0'], ['clock()', 'free', 'The tick it is now'], ['CREWS', 'free', 'How many crews there are']],
    start: `# Every free crew takes the oldest report.
free = []
while is_open():
    note = listen()
    if note.kind == 'done':
        strike_off(note.report)
    if note.crew is not None:
        free.append(note.crew)
    while free:
        report = receive(3000)
        if report is None:
            break
        work(free.pop(), report)
`,
    setup(r, w) {
      const N = [12, 300, 1500][w], C = [3, 6, 12][w], g = [1000, 560, 340][w], sorts = shuffle(['ice', 'tide', 'wind', 'fog', 'swell'], r.rnd), msgs: Msg[] = [], q: any[] = []; let t = 300;
      const end = N * g, cure = new Map([[sorts[0], w ? .5 * end : 0], [sorts[1], w === 2 ? .72 * end : 0]]), sick = w ? [9, 48][w - 1] : 0, ill = new Set<number>(); while (ill.size < sick) ill.add(whole(r, Math.floor(N * .06), Math.floor(N * .9)));
      const marks = [...ill].sort((a, b) => a - b); // each of these reports breaks whatever tries to read it
      for (let i = 0; i < N; i++) {
        const k = marks.indexOf(i), len = r.rnd() < (w ? .1 : .25) ? whole(r, 6000, 9000) : whole(r, 900, 1700); let sort = pick(r, sorts); if (k >= 0) sort = sorts[k % 3]; const c = cure.get(sort) || Infinity;
        const m: Msg = { h: null as any, id: i + 1, at: Math.round(t), due: Math.round(t) + 70000, sort, len, ill: k < 0 ? '' : k % 6 > 3 ? 'fail' : 'fall', cured: k < 0 ? 0 : c, tries: 0, until: 0, box: false, struck: false, worked: 0, down: 0, vain: 0, out: 0, gone: false }; m.h = new Host('report', { id: m.id, sort, tries: 0, sent: m.at, due: m.due }); msgs.push(m); q.push({ t: m.at, k: 'report', m }); t += 1 + gap(r, g - 1);
      }
      for (const [sort, at] of cure) if (at) q.push({ t: Math.round(at), k: 'repaired', sort });
      const shut = w ? [.24 * end, .24 * end + [0, 30000, 34000][w]] : [0, 0], close = Math.round(t + [30000, 60000, 70000][w]);
      for (let i = 0; i < C; i++) q.push({ t: 1, k: 'free', crew: i }); for (let c = 2000; c < close; c += 2000) q.push({ t: c, k: 'clock' }); q.push({ t: close, k: 'close' }); q.sort((a, b) => a.t - b.t);
      r.total = N; r.dawn = close * 2 + 50000; r.world = { N, C, msgs, by: new Map(msgs.map(m => [m.h, m])), q, vis: [] as Msg[], hid: [] as Msg[], box: [] as Msg[], crews: Array.from({ length: C }, () => ({ s: 'off', m: null as any })), shut, close, runs: 0, falls: 0, fails: 0, tail: [] as string[], over: false };
    },
    consts: r => ({ CREWS: r.world.C }),
    api: r => {
      const w = r.world, add = (e: any) => { const q = w.q; let a = 0, b = q.length; while (a < b) { const m = (a + b) >> 1; if (q[m].t <= e.t) a = m + 1; else b = m } q.splice(a, 0, e) };
      const show = (m: Msg) => { let a = 0, b = w.vis.length; while (a < b) { const k = (a + b) >> 1; if (w.vis[k].id < m.id) a = k + 1; else b = k } w.vis.splice(a, 0, m) }, drop = (a: Msg[], m: Msg) => { const i = a.indexOf(m); if (i >= 0) a.splice(i, 1); return i >= 0 };
      const wake = () => { for (let i = 0; i < w.hid.length; i++) if (w.hid[i].until <= r.vm.now) show(w.hid.splice(i--, 1)[0]) };
      const gone = (m: Msg, how: 'good' | 'late' | 'lost', why = '') => { if (m.gone) return; m.gone = true; r[how]++; if (why) r.blame(why); r.emit(how === 'lost' ? 'lost' : 'send', { road: m.id % 40, late: how === 'late' }) };
      const settle = (m: Msg) => { if (!m.struck || m.gone) return; if (m.worked) gone(m, m.ill || m.worked <= m.due ? 'good' : 'late', m.ill || m.worked <= m.due ? '' : `report ${m.id} reached the chart ${m.worked - m.due} ticks too late. By then ${m.down} trips had ended with a broken machine and ${m.vain} had failed`); else if (!m.out) gone(m, 'lost', `report ${m.id} was struck off the line before it was on the chart, and now it is nowhere`) };
      /** Reports that nobody can ever read are safe in the box, once nothing else is open. */
      const shutUp = (force: boolean) => { const open = w.msgs.filter((m: Msg) => !m.gone); if (!force && open.some((m: Msg) => !m.box || m.cured < Infinity)) return; for (const m of open as Msg[]) if (m.box && m.cured === Infinity) gone(m, 'good'); else gone(m, 'lost', m.box ? m.ill ? `report ${m.id} lay in the box at closing time, long after ${m.sort} reports were repaired` : `report ${m.id} lay in the box at closing time, and nothing was ever wrong with it` : `at closing time report ${m.id} was still on the line. It had been handed out ${m.tries} times`) };
      const mine = (h: Val, f: string): Msg => w.by.get(h) ?? raise('TypeError', `${f}() needs a report, not ${typeName(h ?? null)}`), after = () => { if (r.left > 0 && r.left <= w.box.length) shutUp(false) };
      const note = (kind: string, x: any = {}) => new Host('note', { kind, crew: x.crew ?? null, report: x.m?.h ?? null, sort: x.sort ?? null });
      return {
        clock: () => r.vm.now,
        listen: () => {
          r.spend(1);
          for (; ;) {
            const e = w.q.shift(); if (!e) return raise('RuntimeError', 'it is after closing time'); rest(r, e.t); wake(); const c = w.crews[e.crew];
            if (e.k === 'close') { shutUp(true); return note('closed') } if (e.k === 'clock') return note('clock'); if (e.k === 'report') { show(e.m); r.emit('arrive', { id: e.m.id }); return note('new') } if (e.k === 'repaired') { r.emit('light', { road: 1 }); return note('repaired', e) }
            if (e.k === 'free') { c.s = 'here'; c.m = null; return note('free', e) } const m: Msg = e.m; m.out--;
            if (e.k === 'fall') { c.s = 'fell'; w.falls++; push(w.tail, 'fell', 20); r.emit('crash'); add({ t: r.vm.now + FALL, k: 'free', crew: e.crew }); settle(m); after(); continue }
            c.s = 'here'; c.m = null; if (e.k === 'done') { if (!m.worked) { m.worked = r.vm.now; m.down = w.falls; m.vain = w.fails } } else w.fails++; push(w.tail, e.k === 'done' ? 'ok' : 'fail', 20); settle(m); after(); return note(e.k, e);
          }
        },
        receive: (_v, [x]) => { const d = num(x, 'the ticks to hide it'); if (d < 0) raise('ValueError', 'a report cannot be hidden for less than 0 ticks'); r.spend(2); wake(); const m: Msg = w.vis.shift(); if (!m) return null; m.tries++; m.h.at.tries = m.tries; m.until = r.vm.now + Math.min(d, 1e8); w.hid.push(m); return m.h },
        work: (_v, [x, h]) => {
          const i = int(x, 'the crew', 0, w.C - 1), m = mine(h, 'work'), c = w.crews[i]; if (c.s !== 'here') raise('ValueError', `crew ${i} is not free. Wait for a note with .crew = ${i}`); if (m.box) raise('ValueError', `report ${m.id} is in the box. Put it back first`); r.spend(2); w.runs++; c.s = 'busy'; c.m = m; m.out++;
          const now = r.vm.now, shut = now >= w.shut[0] && now < w.shut[1], bad = m.ill && now < m.cured, gust = !m.ill && w.C > 3 && r.rnd() < .015; add(shut ? { t: now + 300, k: 'failed', m, crew: i } : bad ? { t: now + Math.round(m.len * .4), k: m.ill === 'fall' ? 'fall' : 'failed', m, crew: i } : gust ? { t: now + Math.round(m.len * .5), k: 'fall', m, crew: i } : { t: now + m.len, k: 'done', m, crew: i }); return null;
        },
        strike_off: (_v, [h]) => { const m = mine(h, 'strike_off'); r.spend(1); if (m.struck) return null; m.struck = true; drop(w.vis, m); drop(w.hid, m); if (drop(w.box, m)) m.box = false; settle(m); after(); return null },
        hide: (_v, [h, x]) => { const m = mine(h, 'hide'), d = num(x, 'the ticks'); if (d < 0) raise('ValueError', 'a report cannot be hidden for less than 0 ticks'); r.spend(1); if (m.struck || m.box) return null; if (drop(w.vis, m)) w.hid.push(m); m.until = r.vm.now + Math.min(d, 1e8); wake(); return null },
        park: (_v, [h]) => { const m = mine(h, 'park'); r.spend(1); if (m.struck || m.box) return null; drop(w.vis, m); drop(w.hid, m); m.box = true; w.box.push(m); after(); return null },
        put_back: (_v, [h]) => { const m = mine(h, 'put_back'); r.spend(1); if (!drop(w.box, m)) raise('ValueError', `report ${m.id} is not in the box`); m.box = false; m.tries = 0; m.h.at.tries = 0; show(m); return null },
      };
    },
    score: r => r.world.runs, unit: 'times a crew went up',
    view: r => {
      const w = r.world, now = r.vm.now, worst: Msg | null = [...w.vis, ...w.hid].reduce((a: any, b: Msg) => !a || b.tries > a.tries ? b : a, null), box: Msg[] = w.box.slice(-20), fine = (m: Msg) => now >= m.cured;
      return [
        { kind: 'cells', label: `The report in each basket. Red: broken, and silent. ${w.vis.length} reports hang on the line`, v: w.crews.map((c: any) => c.m ? c.m.id : null), bad: w.crews.flatMap((c: any, i: number) => c.s === 'fell' ? [i] : []) },
        { kind: 'cells', label: `The last crews that went up.${worst && worst.tries > 1 ? ` Report ${worst.id} has been received ${worst.tries} times` : ''}`, v: w.tail.slice(), bad: w.tail.flatMap((x: string, i: number) => x === 'ok' ? [] : [i]) },
        { kind: 'cells', label: `The box: ${w.box.length} reports, the newest here. Red: nothing is wrong with it, or not any more`, v: box.length ? box.map(m => m.id) : [null], bad: box.flatMap((m, i) => fine(m) ? [i] : []) },
      ];
    },
    hints: ['Look at the baskets when the line gets long. Most of them are red. Which reports were in them, and how often have those been up before?',
      'The oldest report always goes first. If it breaks the machine, it hangs in front again a little later. When would you stop giving it to crews, and where would you put it so that it is not lost?',
      'After a few tries, park it. When a sort is repaired, put those reports back. Then look at the time when every crew comes back with failed. Are all those reports bad? If everything fails, the fault is somewhere else, and nobody should end up in the box for it. Wait longer after every failure, or stop and test with one report now and then. And hide a report for longer than the slowest crew needs, or two crews will do it.',
      'box = []\n# note \'done\':      strike_off(...)\n# note \'failed\':    hide(note.report, ...)   longer each time\n# note \'repaired\':  for the reports in the box with note.sort:\n#                       ...\n# while a crew is free:\n#     report = receive(...)       more than 9,000. Why?\n#     if report.tries > ...:\n#         park it, and remember it\n#     else:\n#         work(...)\n#\n# The chart room can be shut for more than 30,000 ticks.\n# Does a sound report survive that with your numbers?'],
    card: { name: 'Visibility timeout, retries with backoff, dead-letter queue and redrive', plain: 'Take a message off the queue only when its work is done. Try again a few times, more slowly each time, then put it aside where a person can find it, and bring it back when the cause is repaired.', work: 'This is Amazon SQS almost word for word: receive with a visibility timeout (30 seconds if you say nothing), delete when done, a receive count, a dead-letter queue after too many receives, and a redrive to bring the messages back. RabbitMQ, Azure Service Bus and Google Pub/Sub have the same parts. A message that kills every worker is called a poison message, or a poison pill. In a queue with strict order it is worse than tonight, because everything behind it in its group must wait. A message can always arrive twice, so the work must be safe to repeat. When a database is down, every message fails, and a small retry limit moves the whole healthy queue into the dead letters. Growing pauses, or a circuit breaker, prevent that. Real pauses also get a little chance added, so that not everyone comes back in the same second. And put an alarm on the dead-letter queue, because messages in it are thrown away after some days.', practise: 'Write a small queue in SQLite with the columns body, tries, visible_at and dead. Start two workers, and give them one message that raises an error every time.', say: 'On Monday you find 40,000 messages in the dead-letter queue. The database was down for ten minutes on Sunday. What do you check before you press redrive, and how fast do you send them back?', twist: 'The reports about one ship must be drawn in order, and the third one is poisoned. Do you wait, or go on with the fourth? Who should decide that?' },
    found: ['In the morning the chart covers the whole wall. Anselm opens the box and reads every report in it, slowly, one after the other. "Unreadable," he says about the last one. "But here. That is the difference."',
      'He writes its number into a new notebook, and next to it, in the column for the price, a small zero. It is the first zero you have seen in his hand.'],
  },
];
