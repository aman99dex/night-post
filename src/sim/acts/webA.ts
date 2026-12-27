import { Deque, Dict, List, PSet, raise, strHash, Tuple, typeName, type Val } from '../../lang/vm.ts';
import { an, type Letter, type Night, type Panel, type Run } from '../run.ts';
import { gap, Host, int, js, NAMES, num, py, shuffle, VILLAGES } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const some = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const kind = (x: Val) => typeName(x ?? null);
/** The player did right or wrong by a letter. Right but too late counts as late. */
const close = (r: Run, l: Letter, bad = '') => { if (!bad) return r.deliver(l, l.road); l.state = 'gone'; r.lost++; r.blame(bad); r.emit('lost', { road: l.road }) };

// ---- have you got ----
/** One sheet from the printing room. `when` holds the ticks at which its text changes. */
type Sheet = { name: string; lines: number; good: number; grace: number; differs: string[]; own: boolean; when: number[]; hot: number };
/** What a paper really is: which sheet, for which kind of reader, which printing of it, and when it was last known to be true. */
type Copy = { s: Sheet; key: string; ver: number; at: number; same: boolean; h: Host };
type Hand = { name: string; bad: boolean; ticks: number; age: number; climbed: boolean };
const stamp = (s: Sheet, key: string, ver: number) => { let h = strHash(`${s.name}|${key}|${ver}`), o = ''; for (let i = 0; i < 6; i++) { o += String.fromCharCode(97 + h % 26); h = Math.floor(h / 26) } return o };
const verAt = (s: Sheet, t: number) => { let lo = 0, hi = s.when.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s.when[m] <= t) lo = m + 1; else hi = m } return lo };
const keyOf = (s: Sheet, h: Host) => s.differs.map(f => h.at[f]).join(' ') + (s.own ? h.at.who : '');

// ---- page by page ----
type Note = { h: Host; day: number; no: number; kind: string; born: number; died: number };
type Reader = { id: number; kind: string | null; size: number; from: number; stop: number; ticket: Val; at: number; last: Note | null; seen: Note[]; empty: number; page: Note[]; bad: Note[]; end: number; road: number };
const KINDS = ['for sale', 'wanted', 'work', 'thanks', 'lost', 'found'], PATIENCE = 3500, LOOK = 1000;
/** The board, newest first. A note of a later day comes first, and inside a day the higher number. */
const above = (a: { day: number; no: number }, b: { day: number; no: number }) => b.day === a.day ? b.no - a.no : b.day - a.day;
/** How many notes hang above this place, or at it. */
const under = (a: Note[], day: number, no: number, self: boolean) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1, c = above(a[m], { day, no }); if (c < 0 || (c === 0 && self)) lo = m + 1; else hi = m } return lo };

// ---- old friends ----
/** One change of the parcel form. add: `field` is new, older parcels have `value`. drop: `field` is gone, whoever still asks for it gets `value`. rename: `field` is called `becomes`. units: the new number is the old one times `times`. */
type Change = { number: number; what: 'add' | 'drop' | 'rename' | 'units'; field: string; becomes?: string; times?: number; value?: Val };
type Rec = Map<string, Val>;
type Machine = { name: string; form: number; mood: number; notes: number; every: number; next: number; seen: boolean };
type Visit = { m: Machine | null; change: Change | null; write: boolean; parcel: number; need: Rec };
const older = (rec: Rec, all: Change[], to: number): Rec => { const o = new Map(rec); for (let i = all.length - 1; i >= 0 && all[i].number > to; i--) { const c = all[i]; if (c.what === 'add') o.delete(c.field); else if (c.what === 'drop') o.set(c.field, c.value!); else if (c.what === 'rename') { o.set(c.field, o.get(c.becomes!)!); o.delete(c.becomes!) } else o.set(c.field, Math.floor(o.get(c.field) as number / c.times!)) } return o };
/** Where a field of an old form lives today, or null if nobody keeps it any more. */
const today = (f: string, v: Val, all: Change[], from: number): [string, Val] | null => { for (const c of all) if (c.number > from && c.field === f) { if (c.what === 'drop') return null; if (c.what === 'rename') f = c.becomes!; else if (c.what === 'units') v = (v as number) * c.times! } return [f, v] };
const MACHINES = 'lighthouse,fish crane,old ferry,tram clock,ice house,harbour bell,bakery scale,coal lift,post mill,night bus,rope works,school gong,salt barge,customs gate,pilot boat,paper mill,town pump,sugar crane,toll bridge,net loft,organ,dry dock,grain silo,weather mast,cable car,fire watch,cinema,signal box,tea shed,wool press'.split(',');

// ---- ask once ----
type Thing = { h: Host; id: string; name: string; to: Record<string, Thing[]> };
type Part = { field: string; first: number | null; asks: Part[]; h: Host };
/** Where each field leads, and whether it is a list. */
const LEADS: Record<string, Record<string, [string, boolean]>> = { village: { people: ['person', true], mayor: ['person', false] }, person: { letters: ['letter', true], friends: ['person', true], village: ['village', false] }, letter: { writer: ['person', false], reader: ['person', false] } };
const worth = (a: Part[]): number => a.reduce((n, p) => n + (p.first ?? 1) * (1 + worth(p.asks)), 0);
const deep = (a: Part[]): number => a.reduce((n, p) => Math.max(n, 1 + deep(p.asks)), 0);
/** The right answer, as the world is now. */
const tell = (t: Thing, asks: Part[]): Dict => { const d = new Dict(); d.m.set('name', ['name', t.name]); for (const p of asks) { const l = t.to[p.field], v: Val = p.first === null ? l.length ? tell(l[0], p.asks) : null : new List(l.slice(0, p.first).map(x => tell(x, p.asks))); d.m.set(p.field, [p.field, v]) } return d };
/** The first place where two answers differ, in words, or ''. */
const differ = (a: Val, b: Val, at: string): string => {
  const say = (x: Val) => x === undefined || x === null ? 'None' : x instanceof Dict ? `a dict${x.m.has('name') ? ` for ${String(js(x.m.get('name')![1])).slice(0, 20)}` : ''}` : x instanceof List ? `a list of ${x.a.length}` : typeof x === 'object' ? kind(x) : String(x).slice(0, 20);
  if (a instanceof Dict) { if (!(b instanceof Dict)) return `${at} should be ${say(a)}, but is ${say(b)}`; for (const [k, [, v]] of a.m) { const o = b.m.get(k); if (!o) return `${at} has no '${k}'`; const d = differ(v, o[1], k === 'name' ? `the name in ${at}` : `${at} > ${k}`); if (d) return d } return b.m.size > a.m.size ? `${at} has something in it that nobody asked for` : '' }
  if (a instanceof List) { if (!(b instanceof List || b instanceof Tuple)) return `${at} should be ${say(a)}, but is ${say(b)}`; if (b.a.length !== a.a.length) return `${at} should be ${say(a)}, but has ${b.a.length}`; for (let i = 0; i < a.a.length; i++) { const d = differ(a.a[i], b.a[i], `${at} ${i}`); if (d) return d } return '' }
  return a === b ? '' : `${at} should be ${say(a)}, but is ${say(b)}`;
};

export const webA: Night[] = [
  {
    id: 'have-you-got', place: 'office', words: ['Served', 'Wrong, old or late', 'In the queue'], bad: r => r.late + r.lost,
    title: 'Have you got', job: 'Give everybody the right sheet before the queue walks out', need: [1, .97, .97], sizes: ['30 customers, 4 sheets', '400 customers, 12 sheets', '2,400 customers, 24 sheets'], par: 281983,
    brief: [
      'Lowmere has one front counter for the whole city. The city went quiet, the queue did not. "Lotte Finch," says the woman behind the glass. "I have been asked for everything. Once for a horse. Tonight it is only paper." Customers want a sheet: the tides, the menu, the harbour rules. The sheets come from the printing room, four floors up.',
      'The stairs are long and the sheets are heavy, but nothing forbids you to keep copies under the counter. Every sheet says in small print what it is: .stamp changes when the text changes, .good_for is how many ticks you may trust it without asking, .grace is how much longer you may still hand it out while a boy is asking. .differs names what about a reader changes the text. A sheet with .own is about one person and for nobody else.',
      'Many customers already have a copy at home. request.has is the stamp on it. If that text is still right, a nod is enough. Serve each customer before request.due. Up to 3 in 100 may be late, but nobody may go away with the paper of another person, or with a text that is too old.',
    ],
    calls: [['is_open()', 'free', 'True while customers are still coming or waiting'], ['wait()', '1 tick', 'Sleep until somebody stands at the counter'],
      ['take()', '2 ticks', 'The next request: .sheet is the name, .has is a stamp or None. And the reader: .who, .tongue, .print (small or large), .coat'],
      ['waiting()', '1 tick', 'How many customers are in the queue'],
      ['clock()', 'free', 'The tick it is now'],
      ['climb(request, stamp=None)', '160 ticks + 1 a line', 'Go up yourself and bring the sheet for this reader. If you name a stamp and it is still right, you get a sheet without lines: .same is True, and .at and .good_for are new'],
      ['send_boy(request, stamp=None)', '4 ticks', 'A boy goes instead, while you go on. False if all three are out. He is back after 200 ticks + 4 a line'],
      ['boys_back()', '1 tick', 'A list of the sheets that boys have brought since you last looked. sheet.request is the request they went for'],
      ['hand(request, sheet)', '5 ticks + 1 a line', 'Give a sheet to the customer. You can hand out the same sheet many times. sheet.at is the tick when the printing room gave it out'],
      ['nod(request)', '5 ticks', 'Tell the customer that the copy at home is still right']],
    start: `# Every customer gets a fresh sheet from the printing room.
while is_open():
    wait()
    request = take()
    sheet = climb(request)
    hand(request, sheet)
`,
    setup(r, w) {
      const n = [30, 400, 2400][w], g = [700, 205, 180][w], end = n * g * 1.3 + 9000, S: Sheet[] = [];
      const add = (name: string, hot: number, lines: number, good: number, grace: number, every: number, differs: string[] = [], own = false) => { const when: number[] = []; every *= 5; good *= 2; grace *= 2; for (let t = r.rnd() * every; t < end; t += every * (.4 + r.rnd() * 1.2)) when.push(Math.floor(t)); S.push({ name, hot, lines: lines * 3, good, grace, differs, own, when }) };
      const T = ['tongue'], P = ['print'], TP = ['tongue', 'print'];
      add('tides', 9, 30, 1500, 3000, 2600); add('menu', 5, 20, 8000, 8000, 12000, w ? T : []); add('harbour rules', 5, 110, 30000, 20000, 50000, w ? TP : []); add('prices', 6, 45, 3000, 4000, 6000);
      if (w) { add('news', 11, 35, 700, 4000, 1500, T); add('ferries', 1.5, 70, 0, 0, 3000); add('your account', 1.5, 15, 2500, 2500, 5000, [], true); add('theatre', 4, 40, 6000, 6000, 9000, T); add('street map', 4, 90, 40000, 40000, 90000, P); add('songs', 3, 50, 12000, 12000, 30000, T); add('weather', 7, 25, 1200, 3000, 2600); add('lost and found', 3, 60, 2500, 4000, 5000) }
      if (w > 1) { add('your letters', 1, 20, 2500, 2500, 4000, [], true); add('work', 3, 45, 5000, 6000, 9000, T); add('rooms to let', 3, 55, 4000, 6000, 7000); add('ship list', 3, 60, 2000, 4000, 4000); add('school', 2, 40, 20000, 20000, 40000, TP); add('doctors', 2, 30, 20000, 20000, 60000, T); add('fish prices', 4, 15, 1000, 3000, 2200); add('concerts', 2, 35, 8000, 8000, 12000); add('timber', 1, 40, 6000, 6000, 11000); add('repairs', 1, 45, 9000, 9000, 15000, T); add('stamps', 1, 25, 50000, 50000, 90000); add('courts', 1, 80, 15000, 15000, 30000, P) }
      const sum = S.reduce((a, s) => a + s.hot, 0), people = shuffle(NAMES.slice(), r.rnd).slice(0, [10, 60, 160][w]).map(who => ({ who, tongue: pick(r, ['Harbour', 'Harbour', 'Island', 'River']), print: r.rnd() < .2 ? 'large' : 'small' })); let t = 60;
      const sheetFor = () => { let u = r.rnd() * sum; return S.find(s => (u -= s.hot) < 0) ?? S[0] };
      for (let i = 0; i < n; i++) {
        const s = sheetFor(), p = pick(r, people), l = r.letter(t, t + 2600, i % 40, { sheet: s.name, who: p.who, tongue: p.tongue, print: p.print, coat: pick(r, ['wet', 'dry', 'blue', 'grey']), has: null }, 'request');
        // Some still hold a copy from an earlier visit. It may be old by now, and a few took it when they still read another tongue.
        if (r.rnd() < [.3, .8, .85][w]) { const back = w && r.rnd() < .5 ? r.rnd() * 90000 : r.rnd() ** 2 * 6000; l.h.at.has = stamp(s, r.rnd() < .06 && s.differs.includes('tongue') ? keyOf(s, new Host('request', { ...l.h.at, tongue: pick(r, ['Harbour', 'Island', 'River']) })) : keyOf(s, l.h), verAt(s, Math.max(0, t - back))) }
        t += 1 + gap(r, w && i < 90 ? g * (2.2 - i / 75) : g); // the counter fills slowly, while the shelf is still empty
      }
      r.world = { S: new Map(S.map(s => [s.name, s])), g, real: new Map<Val, Copy>(), boys: [] as { at: number; c: Copy }[], hands: [] as Hand[], spent: 0, climbed: false, leaks: 0, old: 0, heard: new Map<string, number>() }; r.dawn = t + 20000;
    },
    api: r => {
      const w = () => r.world, req = (h: Val, f: string) => { if (!r.byHost.get(h)) raise('TypeError', `${f}() needs a request from take(), not ${kind(h)}`); return h as Host };
      const work = (n: number) => { w().spent += n; r.spend(n) };
      const print = (h: Host, tag: Val, at: number): Copy => { const s: Sheet = w().S.get(h.at.sheet), key = keyOf(s, h), ver = verAt(s, at), now = stamp(s, key, ver), same = tag === now; const c: Copy = { s, key, ver, at, same, h: new Host('sheet', { name: s.name, same, stamp: now, lines: same ? 0 : s.lines, at, good_for: s.good, grace: s.grace, differs: new Tuple(s.differs), own: s.own, request: h }) }; w().real.set(c.h, c); w().heard.set(now, at); return c };
      const tagArg = (x: Val) => x === undefined || x === null || typeof x === 'string' ? x : raise('TypeError', `a stamp is a text such as sheet.stamp, not ${kind(x)}`);
      const stale = (s: Sheet, ver: number) => ver < s.when.length ? r.vm.now - s.when[ver] - s.good - s.grace - 400 : 0;
      const since = (s: Sheet, tag: string) => Math.max(0, r.vm.now - (w().heard.get(tag) ?? r.vm.now)) / (s.good + s.grace || 1000);
      const wrong = (h: Host, s: Sheet, key: string, ver: number): string => {
        const mine: Sheet = w().S.get(h.at.sheet); if (s !== mine) return `${h.at.who} asked for ${mine.name} and got ${s.name}`;
        if (key !== keyOf(s, h)) { if (s.own) { w().leaks++; return `${h.at.who} was given '${s.name}' of ${key}. That sheet belongs to one person` } return `${h.at.who} needs '${s.name}' in ${s.differs.map(f => `${h.at[f]} ${f}`).join(', ')}, but got the one for ${key.replace(' ', ', ')}` }
        const old = stale(s, ver); if (old > 0) w().old++; return old > 0 ? `${h.at.who} went away with '${s.name}' from before the last change. It was ${some(old, 'tick')} older than its paper allows` : '';
      };
      const done = (h: Host, bad: string, name: string, age: number) => { const l = r.held(h), late = r.vm.now > l.due; close(r, l, bad); w().hands.push({ name, bad: !!bad || late, ticks: w().spent, age, climbed: w().climbed }); w().spent = 0; w().climbed = false };
      return {
        clock: vm => vm.now,
        climb: (vm, [h, tag]) => { const q = req(h, 'climb'), t = tagArg(tag); work(80); const c = print(q, t, vm.now); work(80 + c.h.at.lines); w().climbed = true; r.emit('fetch', { n: 1 }); return c.h },
        send_boy: (vm, [h, tag]) => { const q = req(h, 'send_boy'), t = tagArg(tag); work(4); if (w().boys.length >= 3) return false; const c = print(q, t, vm.now + 100); w().boys.push({ at: vm.now + 200 + 4 * c.h.at.lines, c }); r.emit('fetch', { n: 1 }); return true },
        boys_back: vm => { work(1); const a = w().boys.filter((b: any) => b.at <= vm.now); w().boys = w().boys.filter((b: any) => b.at > vm.now); return new List(a.map((b: any) => b.c.h)) },
        hand: (_v, [h, x]) => { r.held(h, 'hand'); const c: Copy = w().real.get(x) ?? raise('TypeError', `hand() needs a sheet from climb() or boys_back(), not ${kind(x)}`); if (c.same) raise('ValueError', `this sheet is empty. The printing room only says that stamp ${c.h.at.stamp} is still right. Hand out the copy that has this stamp`); const bad = wrong(h as Host, c.s, c.key, c.ver), age = since(c.s, stamp(c.s, c.key, c.ver)); work(5 + c.s.lines); done(h as Host, bad, c.s.name, age); return null },
        nod: (_v, [h]) => {
          r.held(h, 'nod'); const q = h as Host, s: Sheet = w().S.get(q.at.sheet); work(5); if (q.at.has === null) { done(q, `${q.at.who} has no copy of '${s.name}', and you only nodded`, s.name, 0); return null }
          const key = keyOf(s, q), top = verAt(s, r.vm.now); let ver = -1; for (let v = top; v >= 0 && v > top - 40; v--) if (stamp(s, key, v) === q.at.has) { ver = v; break }
          if (ver >= 0 && stale(s, ver) > 0) w().old++; done(q, ver < 0 ? `${q.at.who} holds a copy of '${s.name}' for another reader, and you only nodded` : stale(s, ver) > 0 ? `${q.at.who} holds an old copy of '${s.name}', and you nodded` : '', s.name, since(s, q.at.has as string)); return null;
        },
      };
    },
    judge: r => [r.world.leaks && `${some(r.world.leaks, 'person', 'people')} saw a sheet that belongs to somebody else`, r.world.old && `${some(r.world.old, 'customer')} went away with a text that was too old`].filter(Boolean).join(', '),
    view: r => {
      const w = r.world, a: Hand[] = w.hands.slice(-24), reds = a.flatMap((x, i) => x.bad ? [i] : []);
      return [
        { kind: 'cells', label: `The last 8 customers and their sheets. Red: wrong, old or late. In the queue: ${r.tray.length}`, v: a.slice(-8).map(x => x.name.slice(0, 11)), bad: a.slice(-8).flatMap((x, i) => x.bad ? [i] : []) },
        { kind: 'bars', label: 'Ticks of work for the last 24. Bright: you climbed. The line: when the next customer comes', v: a.map(x => x.ticks), max: 500, limit: w.g, mark: a.flatMap((x, i) => x.climbed ? [i] : []) },
        { kind: 'bars', label: 'How long nobody had checked their sheets upstairs, in % of good_for + grace. Red as above', v: a.map(x => Math.round(Math.min(3, x.age) * 100)), max: 200, limit: 100, bad: reds },
      ];
    },
    hints: [
      'Look at the bright bars. Each time you climb, more customers arrive than you can serve. And how often do you carry down a text that you have carried before?',
      'Two things cost time: the stairs, and the lines. good_for saves you the stairs. What does a stamp save, and in which two places can you use it? Then think of two people who both ask for the menu. When is one copy right for both?',
      'Keep the newest sheet for each kind of reader, and nothing more: the name, plus only those fields that the sheet lists in .differs. The coat never matters. You learn .differs from the first sheet, so remember it by name. When a copy is past good_for but inside the grace, hand it out now and let a boy ask upstairs with the stamp.',
      'def key_of(request):\n    fields = differs[request.sheet]\n    return (request.sheet,) + tuple(getattr(request, f) for f in fields)\n\nage = clock() - checked[key]\nif age <= copy.good_for:\n    ...                    # just use it\nelif age <= copy.good_for + copy.grace:\n    ...                    # use it, and send one boy, not five\nelse:\n    news = climb(request, copy.stamp)\n    # news.same: the text is the old one, but what is new?\n# last question before you hand it out: request.has?',
    ],
    card: { name: 'HTTP caching: max-age, ETag, stale-while-revalidate, Vary',
      plain: 'Two different savings. Cache-Control: max-age saves the whole trip while a copy is fresh. An ETag saves the body: the client asks with If-None-Match, and the server answers 304 Not Modified. Vary says which request headers belong to the key.',
      work: 'Browsers, CDNs, Varnish and nginx follow these rules (RFC 9111, and RFC 5861 for stale-while-revalidate). On the board: good_for is max-age, stamp is the ETag, a nod is 304, differs is Vary, own is private. good_for 0 is no-cache: keep it, but ask every time. no-store means do not keep it at all. A real Vary on User-Agent is like a copy for every coat: correct, and nearly useless. Simplified here: an old copy only counts as wrong if its text had really changed.',
      practise: 'curl -I a page you know, read ETag, Cache-Control and Vary, then ask again with -H \'If-None-Match: "..."\' and look for 304. LeetCode 981 Time Based Key-Value Store, 146 LRU Cache',
      say: 'A user logs in and sees the account page of a stranger. Your code has no bug. Which response header was missing, and where was the wrong copy kept?',
      twist: 'The office finds a printing mistake in the harbour rules, and your copies are good for two more weeks. How do web pages solve this for scripts and pictures, without waiting and without calling anybody back?' },
    found: ['The queue is gone by midnight. Lotte Finch looks at the empty floor in front of the glass. "I forgot that it has a pattern," she says.', 'In the lowest drawer lies one copy that nobody asked for tonight. The small print says it is good for one day. The day was many years ago, and the stamp is still right.'],
  },
  {
    id: 'page-by-page', place: 'office', words: ['Read to the end', 'Skipped, repeated or left', 'Still reading'], bad: r => r.late + r.lost,
    title: 'Page by page', job: 'Show everybody the whole board, one tray at a time', need: [1, .97, .97], sizes: ['8 readers, 80 notes, nothing moves', '80 readers, 800 notes, a busy board', '200 readers, 3,000 notes, a very busy board'], par: 533491,
    brief: [
      'Beside the counter hangs the city board: for sale, wanted, lost, found, and once, thanks for the soup. The newest day hangs on top, and inside a day the higher number comes first. The board is behind glass, so people read it at the counter, one tray after another.',
      'Write page(request). Return two things: a list of notes for the tray, and a ticket. The reader brings that ticket back for the next page, with exactly what you wrote on it. No ticket means that this was the end. If request.kind is not None, the reader wants only notes of that kind. Never put more on a tray than request.size, and never more than TRAY. Some people ask for a million. A page may be short, or even empty, as long as there is a ticket.',
      '"One thing," says Lotte. "The board does not stand still because somebody is reading it." Notes are hung up and taken down all night, and some come with yesterday\'s date. A reader must see every note that hung there the whole time, once, in order. Whoever waits more than 3,500 ticks for a page goes home.',
    ],
    calls: [
      ['page(request)', 'you write this', 'Return (notes, ticket). request has .reader, .kind, .size and .ticket. The first ticket is None. A ticket is a number, a short text, or a tuple of up to 8 of them'],
      ['TRAY', 'free', 'The most notes that fit on one tray'],
      ['skip_read(skip, count)', '10 ticks + 1 for each note passed or read', 'Count from the top of the board, pass over the first notes, and read the next ones. Each note has .day, .number and .kind. At most 1,000 in one go'],
      ['read_after(place, count)', '20 ticks + 1 for each note read', 'Read the notes that come after a place. (day,) is the place below the last note of that day. (day, number) is the place below that one note, even if it was taken down. None is the top'],
    ],
    driver: 'while _open():\n    _give(page(_next()))\n',
    start: `# The ticket is the number of notes that were already read.
def page(request):
    skip = request.ticket or 0
    notes = skip_read(skip, min(request.size, TRAY))
    found = [n for n in notes if request.kind in (None, n.kind)]
    if not notes:
        return found, None
    return found, skip + len(notes)
`,
    setup(r, w) {
      const n = [80, 800, 3000][w], R = [8, 80, 200][w], g = [2500, 3800, 6400][w], days = [16, 40, 60][w], end = R * g, board: Note[] = [], news: { t: number; x: Note; add: boolean }[] = [], nos = shuffle(Array.from({ length: n + 4000 }, (_, i) => 100 + i), r.rnd); let no = 0;
      const note = (day: number, born: number): Note => { const u = r.rnd(), k = u < .4 ? 0 : u < .65 ? 1 : u < .82 ? 2 : u < .976 ? 3 : u < .988 ? 4 : 5, x: Note = { day, no: nos[no++], kind: KINDS[k], born, died: Infinity, h: null as any }; x.h = new Host('note', { day, number: x.no, kind: x.kind }); return x };
      for (let i = 0; i < n; i++) { const u = r.rnd(); board.push(note(1 + Math.floor(u * u * .3 * days + u * .7 * days), -1)) } board.sort(above);
      if (w) for (let t = 500; t < end * 1.3 && news.length < 3500; t += r.rnd() * [0, 700, 500][w]) { if (r.rnd() < .55) { const x = note(Math.max(1, days + Math.floor(t / 90000) - (r.rnd() < .2 ? Math.floor(r.rnd() * 6) : 0)), t); news.push({ t, x, add: true }) } else { const x = board[Math.floor(r.rnd() ** 4 * board.length)]; if (x.died === Infinity) { x.died = t; news.push({ t, x, add: false }) } } }
      const readers: Reader[] = []; let t = 100;
      for (let i = 0; i < R; i++) { const u = i > R * .8 ? .46 + r.rnd() * .54 : r.rnd(), rare = w > 0 && u < .1, some = !rare && u < .4, all = !rare && !some && u < .46; readers.push({ id: i + 1, kind: rare ? pick(r, ['lost', 'found']) : some ? pick(r, KINDS.slice(0, 4)) : null, size: w && r.rnd() < .15 ? 1000000 : pick(r, [10, 20, 20, 25]), from: t, stop: rare || all || !w ? Infinity : 25 + Math.floor(r.rnd() * (some ? 40 : 120)), ticket: null, at: t, last: null, seen: [], empty: 0, page: [], bad: [], end: 0, road: i % 40 }); t += 1 + gap(r, g) }
      r.world = { w, board, news, readers, line: readers.slice(), all: new Map<Val, Note>([...board, ...news.map(x => x.x)].map(x => [x.h, x])), cur: null as Reader | null, show: null as Reader | null, began: 0, cost: [] as { n: number; bad: boolean }[], days }; r.total = R; r.dawn = t + 150000;
    },
    consts: () => ({ TRAY: 50 }),
    api: r => {
      const w = () => r.world, hang = () => { const o = w(); while (o.news.length && o.news[0].t <= r.vm.now) { const { x, add } = o.news.shift(), i = under(o.board, x.day, x.no, false); if (add) o.board.splice(i, 0, x); else if (o.board[i] === x) o.board.splice(i, 1) } };
      const count = (x: Val) => int(x, 'count', 0, LOOK);
      const quit = (q: Reader, k: 'good' | 'late' | 'lost', why = '', bad: Note[] = []) => { r[k]++; q.end = r.vm.now; q.bad = bad; if (why) r.blame(why); r.emit(k === 'lost' ? 'lost' : 'send', { road: q.road, late: k === 'late' }); w().cost[w().cost.length - 1].bad = k !== 'good'; const s: Reader | null = w().show; if (k === 'lost' && (!s?.bad.length || r.vm.now > s.end + 9000)) w().show = q };
      /** Notes that hung there all the time, are of the right kind, and were never shown to this reader. */
      const missed = (q: Reader, to: Note | null) => { const b: Note[] = w().board, out: Note[] = []; for (let i = q.last ? under(b, q.last.day, q.last.no, true) : 0, e = to ? under(b, to.day, to.no, false) : b.length; i < e; i++) if (b[i].born < q.from && (q.kind === null || b[i].kind === q.kind)) out.push(b[i]); return out };
      const name = (x: Note) => `note ${x.no} of day ${x.day}`;
      return {
        _open: () => r.left > 0,
        _next: vm => { const q: Reader = w().line.shift(); if (q.at > vm.now) { r.waited += q.at - vm.now; vm.sleep(q.at - vm.now) } hang(); r.spend(2); w().cur = q; w().began = vm.now; const s: Reader | null = w().show; if (!s || (s.end && vm.now > s.end + (s.bad.length ? 9000 : 2500))) w().show = q; return new Host('request', { reader: q.id, kind: q.kind, size: q.size, ticket: q.ticket }) },
        _give: (vm, [x]) => {
          const q: Reader = w().cur, p = x instanceof Tuple || x instanceof List ? x.a : []; if (p.length !== 2) raise('TypeError', `page() must return two things: a list of notes, and the ticket for the next page or None. It returned ${x === null || x === undefined ? 'nothing' : kind(x)}`);
          if (!(p[0] instanceof List || p[0] instanceof Tuple)) raise('TypeError', `the first thing page() returns must be a list of notes, not ${kind(p[0])}`); const tk = p[1], flat = (v: Val) => v === null || typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 64); if (!flat(tk) && !(tk instanceof Tuple && tk.a.length <= 8 && tk.a.every(flat))) raise('TypeError', 'a ticket is small: a number, a text of up to 64 letters, or a tuple of up to 8 of them');
          const page: Note[] = (p[0] as List).a.map((h: Val) => w().all.get(h) ?? raise('TypeError', `a page holds notes from skip_read() or read_after(), not ${kind(h)}`)); r.spend(5); hang(); w().cost.push({ n: vm.now - w().began, bad: false }); if (w().cost.length > 60) w().cost.splice(0, 30); q.page = page;
          if (page.length > Math.min(q.size, 50)) return quit(q, 'lost', `reader ${q.id} asked for ${some(q.size, 'note')} and got ${page.length}. The tray holds 50, and nobody wants more than they asked for`), null;
          for (const n of page) {
            if (q.kind !== null && n.kind !== q.kind) return quit(q, 'lost', `reader ${q.id} wanted only '${q.kind}' and got ${name(n)}, which is '${n.kind}'`, [n]), null;
            if (n.died < vm.now - 2000) return quit(q, 'lost', `reader ${q.id} was shown ${name(n)}, which was taken down long ago`, [n]), null;
            if (q.last && above(q.last, n) >= 0) return quit(q, 'lost', q.seen.includes(n) ? `reader ${q.id} got ${name(n)} a second time` : `reader ${q.id} got ${name(n)} after ${name(q.last)}. That is the wrong order`, [n]), null;
            const m = missed(q, n); if (m.length) return quit(q, 'lost', `reader ${q.id} was never shown ${name(m[0])}${m.length > 1 ? ` and ${m.length - 1} more` : ''}. It hung there the whole time`, m), null; q.last = n; q.seen.push(n);
          }
          if (vm.now > q.at + PATIENCE) return quit(q, 'late', `reader ${q.id} waited ${some(vm.now - q.at, 'tick')} for one page and went home`), null;
          if (tk === null) { const m = missed(q, null); return quit(q, m.length ? 'lost' : 'good', m.length ? `reader ${q.id} was told that this is the end, but ${some(m.length, 'more note')} hung there` : '', m), null }
          if (q.seen.length >= q.stop) return quit(q, 'good'), null; q.empty = page.length ? 0 : q.empty + 1; if (q.empty > 150) return quit(q, 'lost', `reader ${q.id} turned 150 pages in a row without one note on them`), null;
          q.ticket = tk; q.at = vm.now + (q.stop === Infinity ? 60 : 250) + Math.floor(r.rnd() * (q.stop === Infinity ? 200 : 500)); const l: Reader[] = w().line; let i = l.length; while (i && l[i - 1].at > q.at) i--; l.splice(i, 0, q); return null;
        },
        skip_read: (_v, [s, c]) => { const k = int(s, 'skip', 0), m = count(c), b: Note[] = w().board; r.spend(10 + Math.min(k + m, b.length)); hang(); return new List(b.slice(k, k + m).map(x => x.h)) },
        read_after: (_v, [p, c]) => {
          const m = count(c), b: Note[] = w().board; let day = Infinity, no = Infinity; if (p !== null) { const a = p instanceof Tuple || p instanceof List ? p.a : raise('TypeError', `a place is a tuple such as (day,) or (day, number), or None for the top. This is ${kind(p)}`); if (a.length < 1 || a.length > 2) raise('ValueError', 'a place is (day,) or (day, number)'); day = num(a[0], 'the day'); no = a.length === 2 ? num(a[1], 'the number') : -Infinity }
          r.spend(20 + Math.min(m, b.length - under(b, day, no, true))); hang(); const i = under(b, day, no, true); return new List(b.slice(i, i + m).map(x => x.h));
        },
      };
    },
    view: r => {
      const w = r.world, q: Reader | null = w.show; if (!q) return []; const b: Note[] = w.board, seen = new Set(q.seen), now = new Set(q.page), bad = new Set(q.bad), mid = q.page[0] ?? q.last, at = mid ? under(b, mid.day, mid.no, false) : 0, from = Math.max(0, Math.min(b.length - 400, Math.floor(at / 40) * 40 - 200)), tag = (n: Note) => `${n.day}/${n.no}`;
      const before = q.seen.slice(0, q.seen.length - q.page.filter(n => seen.has(n) && !bad.has(n)).length).slice(-4), row = [...before, ...q.page.slice(0, 4)], c = w.cost.slice(-30);
      return [
        { kind: 'grid', label: `Board for reader ${q.id}. Green: read. Bright: this page. Red: skipped, repeated. Dark: not theirs`, w: 40, v: b.slice(from, from + 400).map(n => bad.has(n) ? 3 : now.has(n) ? 2 : seen.has(n) ? 4 : n.born >= q.from ? 0 : q.kind === null || n.kind === q.kind ? 1 : 0) },
        { kind: 'cells', label: 'Day/number of the last notes before this page, then (bright) the first notes on it', v: row.map(tag), mark: q.page.slice(0, 4).map((_, i) => before.length + i), bad: row.flatMap((n, i) => i >= before.length && bad.has(n) ? [i] : []) },
        { kind: 'bars', label: 'Ticks of work for each of the last 30 pages, for all readers. Red: that reader went home', v: c.map((x: any) => x.n), max: 400, bad: c.flatMap((x: any, i: number) => x.bad ? [i] : []) },
      ];
    },
    hints: [
      'Look at the second panel when a reader goes home. The last note before the page and the first note on it are often the same. What was hung up in between, and where?',
      'Your ticket says "I have passed 40 notes". Is that still the same place after somebody pins a new note on top? What could you write on the ticket that stays true, whatever happens above it?',
      'Write down the place itself: the note where you stopped. A day alone is not a place, because many notes share a day. Then the people who look for something rare: if you go on until their tray is full, everybody behind them waits. Look at a fixed number of notes, give what you found, and let the ticket say how far you looked. That is not always the last note you gave.',
      'def page(request):\n    size = min(request.size, TRAY)\n    notes = read_after(request.ticket, ...)\n    if not notes:\n        return [], None\n    found = ...              # only the right kind, at most size\n    last = ...               # the last note you LOOKED at\n    return found, (last.day, last.number)',
    ],
    card: { name: 'Cursor (keyset) pagination',
      plain: 'Do not count from the top, because the top moves. Remember the sort key of the last row you looked at and ask for the rows after it. The key must be unique, so add the id to break ties.',
      work: 'WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 50, with an index on both columns. OFFSET 100000 reads and throws away 100,000 rows. Stripe, Slack and GitHub give cursors in their APIs. DynamoDB stops after 1 MB, so a filtered page can be empty and still have a next key. At work the ticket is an opaque text, often signed, so that clients do not build their own.',
      practise: 'With SQLite: 200,000 rows, page 4,000 with OFFSET and then with the key. Look at both with EXPLAIN QUERY PLAN. LeetCode 1146 Snapshot Array trains the idea behind the twist',
      say: 'The design shows numbered pages, 1 to 800, and the product owner loves them. What do you say about page 700?',
      twist: 'Now the board is sorted by the time of the last change, and a note that is changed jumps to the top. A reader is on page 5, and a note from page 9 jumps to page 1. Which promise can your ticket no longer keep, and what would you offer instead?' },
    found: ['The last reader folds his glasses. He has read all of it, down to the oldest note, and he wants to know if the horse is still for sale. Lotte looks at the ceiling.', 'One note in the bottom corner has no kind and no number, so it never came onto a tray. "Back soon. Please leave the light on." Under it, in many different hands, people have written: "Yes."'],
  },
  {
    id: 'old-friends', place: 'yard', words: ['Understood', 'Broken or late', 'Waiting'], bad: r => r.late + r.lost,
    title: 'Old friends', job: 'Change the parcel form without breaking a single old machine', need: [1, .97, .97], sizes: ['40 visits, 4 old machines, 2 new forms', '500 visits, 14 machines, 9 new forms', '2,400 visits, 30 machines, 24 new forms'], par: 446913,
    brief: [
      'In the yard behind the counter the machines of Lowmere come to ask about parcels: the fish crane, the bakery scale, the lighthouse. Each was built for one form of the parcel sheet, visit.form, and reads exactly those fields. A field it does not know it ignores. If a field that it knows is missing, or suddenly means something else, it stops.',
      'The office upstairs loves new forms. All night they add a field, drop one, rename one, or count something in smaller units. Every visitor must still get the fields of its own form, with true values. A machine that writes sends back its whole form, with one thing changed, and you give it the result. Up to 3 in 100 may be late. Nobody may read something wrong.',
      '"They are not stupid," says Lotte. "They are old. Be nice to them." Each form that you still keep is tested every hour, and that takes you more and more time. You may retire a form when no machine needs it. Name a newer form in move_to, and most owners rebuild their machine after a few of these notes. Some never will.',
    ],
    calls: [['is_open()', 'free', 'True while visits are still coming or waiting'], ['wait()', '1 tick', 'Sleep until somebody is there'],
      ['take()', '2 ticks', 'The next visit. .kind is read or write, with .machine, .form, .parcel, and .fields if it writes. Or .kind is change'],
      ['visit.what', 'part of take()', 'From now on .form is the newest form. add: .field is new, and older parcels have .value. drop: .field is gone, and machines that still ask get .value. rename: .field is now called .becomes. units: .field = old number * .times'],
      ['load(parcel)', '10 ticks', 'What you last saved for this parcel, as a dict. At the start all parcels lie there as form 1'],
      ['save(parcel, fields)', '10 ticks', 'Put a dict on the shelf in place of the old one. It may hold up to 80 names and what you like under them'],
      ['give(visit, fields, move_to=None)', '10 ticks', 'Answer a read or a write with a dict. For units, an old machine expects whole numbers, rounded down'],
      ['retire(form)', '5 ticks', 'Stop keeping a form, for good. A machine that comes with it afterwards gets nothing'],
      ['clock()', 'free', 'The tick it is now'], ['HOUR', 'free', 'How many ticks an hour has'], ['PARCELS', 'free', 'How many parcels there are, from 0'],
      ['RARELY', 'free', 'No machine stays away longer than this many ticks']],
    start: `# Keeps what the machines write, and shows it to everybody.
while is_open():
    wait()
    visit = take()
    if visit.kind == 'change':
        print('form', visit.form, ':', visit.what, visit.field)
        continue
    if visit.kind == 'write':
        save(visit.parcel, visit.fields)
    give(visit, load(visit.parcel))
`,
    setup(r, w) {
      const n = [40, 500, 2400][w], C = [2, 9, 24][w], M = [4, 14, 30][w], g = [500, 340, 340][w], P = [8, 60, 260][w], end = n * g, HOUR = 2000, RARELY = Math.round(end * [1, .16, .075][w]);
      // The changes. A name that became free may come back with another meaning, as it does at work.
      const words = shuffle('fragile,stamps,sender,insured,floor,colour,knots,smell,door,string,seal,height,cloth,hour,shelf,basket'.split(','), r.rnd), names = shuffle('place,receiver,town,person,load,price,since,label,street,owner,mass,fee,date,goods'.split(','), r.rnd), fields = new Map<string, 'text' | 'num' | 'big'>([['to', 'text'], ['village', 'text'], ['weight', 'num'], ['coins', 'num'], ['day', 'num'], ['note', 'text']]), all: Change[] = [], free: string[] = [];
      const plan = w ? ['add', 'rename', 'units', 'add', 'drop', 'rename', 'add', 'units'] : ['add', 'add'];
      for (let i = 0; i < C; i++) {
        let what = plan[i % plan.length] as Change['what'], c: Change; const has = [...fields.keys()], nums = has.filter(f => fields.get(f) === 'num'); if (what === 'units' && !nums.length) what = 'add';
        if (what === 'add') { const back = free.length && r.rnd() < .6, f = back ? free.shift()! : words.pop() ?? `extra ${i}`; const isNum = r.rnd() < .5; c = { number: i + 2, what, field: f, value: isNum ? 0 : 'none' }; fields.set(f, isNum ? 'num' : 'text') }
        else if (what === 'rename') { const f = pick(r, has), b = names.pop() ?? `name ${i}`; c = { number: i + 2, what, field: f, becomes: b }; fields.set(b, fields.get(f)!); fields.delete(f); free.push(f) }
        else if (what === 'units') { const f = pick(r, nums); c = { number: i + 2, what, field: f, times: pick(r, [10, 12, 100]) }; fields.set(f, 'big') }
        else { const f = pick(r, has.filter(x => fields.get(x) !== 'big')); c = { number: i + 2, what, field: f, value: fields.get(f) === 'text' ? 'none' : 0 }; fields.delete(f) } all.push(c);
      }
      const recs: Rec[] = Array.from({ length: P }, () => new Map<string, Val>([['to', pick(r, NAMES)], ['village', pick(r, VILLAGES)], ['weight', 1 + Math.floor(r.rnd() * 60)], ['coins', 1 + Math.floor(r.rnd() * 90)], ['day', 1 + Math.floor(r.rnd() * 30)], ['note', pick(r, ['none', 'wet', 'handle softly', 'ring twice'])]]));
      const ms: Machine[] = shuffle(MACHINES.slice(1), r.rnd).slice(0, M - 1).concat('lighthouse').map((name, i) => { const old = i >= M * .5 || !w, rare = w > 0 && (name === 'lighthouse' || i % 7 === 5); return { name, form: old ? 1 : 0, mood: !w || name === 'lighthouse' || i % 8 === 6 ? 999 : [2, 3, 5, 8, 12, 16][i % 6], notes: 0, every: rare ? RARELY * .9 : 0, next: old ? 0 : end * .75 * (i + .3) / (M * .5), seen: false } });
      // Each visit gets its machine at once, so that a rare one is never away for longer than RARELY.
      const at = [...ms], visits: { t: number; v: Visit }[] = []; let t = 100; for (const m of at) if (m.every) m.next = r.rnd() * m.every * .8;
      const by = new Map(at.map(m => [m, m.every ? m.next : m.next + (m.form ? r.rnd() * RARELY * .7 : 0)]));
      for (let i = 0; i < n; i++) { const can = at.filter(x => !x.every && x.next <= t), m = at.find(x => by.get(x)! <= t) ?? pick(r, can.length ? can : at); by.set(m, t + (m.every ? m.every * (.75 + r.rnd() * .2) : RARELY * .8)); visits.push({ t, v: { m, change: null, write: false, parcel: Math.floor(r.rnd() * (r.rnd() < .7 ? Math.min(P, 25) : P)), need: new Map() } }); t += 1 + gap(r, g) }
      all.forEach((c, i) => visits.push({ t: Math.floor(end * (w ? .02 + .9 * i / C : .3 + .3 * i)), v: { m: null, change: c, write: false, parcel: 0, need: new Map() } }));
      const of = new Map<Letter, Visit>(); for (const { t, v } of visits) of.set(r.letter(t, t + 5000, v.m ? ms.indexOf(v.m) : 0, v.m ? { kind: 'read', machine: v.m.name, form: v.m.form, parcel: v.parcel, fields: null } : { kind: 'change', what: v.change!.what, form: v.change!.number, field: v.change!.field, becomes: v.change!.becomes ?? null, times: v.change!.times ?? null, value: v.change!.value ?? null }, 'visit'), v);
      r.world = { w, all, now: [] as Change[], recs, kept: recs.map(x => new Map(x)), last: recs.map(() => ''), ms, of, HOUR, RARELY, TAX: [60, 80, 60][w], hour: 0, tests: [0], dead: new Set<number>(), show: null, shown: -1e9, writes: w ? .5 : .25 }; r.total = n; r.dawn = t + 60000;
    },
    consts: r => ({ HOUR: r.world.HOUR, RARELY: r.world.RARELY, PARCELS: r.world.recs.length }),
    api: r => {
      const w = () => r.world, parcel = (x: Val) => int(x, 'the parcel', 0, w().recs.length - 1), top = () => w().now.length + 1;
      const visitArg = (h: Val): Letter => { const l = r.byHost.get(h); if (l && w().of.get(l).change) raise('ValueError', 'nobody waits for an answer to a change of the form. Learn it and go on'); return r.held(h, 'give') };
      const plain = (x: Val, f: string): Rec => { if (!(x instanceof Dict)) raise('TypeError', `${f}() needs a dict with the fields of a parcel, not ${kind(x)}`); if (x.m.size > 80) raise('ValueError', `${x.m.size} fields do not fit on a form. 80 is the most`); const o: Rec = new Map(); for (const [k, v] of x.m.values()) { if (typeof k !== 'string') raise('TypeError', `the name of a field is a text, not ${kind(k)}`); if (f === 'give' && v !== null && typeof v === 'object' && !(v instanceof Tuple && v.a.length <= 8)) raise('TypeError', `a field holds a number or a text, not ${kind(v)}`); o.set(k, v) } return o };
      const show = (x: Val) => x === undefined ? 'nothing' : typeof x === 'string' ? `'${x.slice(0, 20)}'` : String(js(x));
      return {
        clock: vm => vm.now,
        take: vm => {
          const o = w(); r.spend(2); const h = Math.floor(vm.now / o.HOUR); if (h > o.hour) { const live = top() - o.dead.size, k = Math.min(h - o.hour, 40); r.spend(k * live * o.TAX); for (let i = 0; i < k; i++) o.tests.push(live * o.TAX); if (o.tests.length > 80) o.tests.splice(0, 40); o.hour = h }
          const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? 'nobody is here. Call wait() first' : 'nobody is here, and nobody will come any more tonight'); l.state = 'hand'; const v: Visit = o.of.get(l), at = l.h.at;
          if (v.change) { const c = v.change; for (const x of o.recs as Rec[]) { if (c.what === 'add') x.set(c.field, c.value!); else if (c.what === 'drop') x.delete(c.field); else if (c.what === 'rename') { x.set(c.becomes!, x.get(c.field)!); x.delete(c.field) } else x.set(c.field, (x.get(c.field) as number) * c.times!) } o.now.push(c); r.emit('sign', { road: c.number }); l.state = 'gone'; return l.h }
          const m = v.m!; if (!m.form) m.form = top(); m.seen = true; at.form = m.form; const rec: Rec = o.recs[v.parcel], see = older(rec, o.now, m.form);
          if (r.rnd() < o.writes) { const fresh = [...see.keys()].filter(k => (o.now as Change[]).some(c => c.number <= m.form && c.field === k && c.what !== 'drop')), f = pick(r, fresh.length && r.rnd() < .65 ? fresh : [...see.keys()]), old = see.get(f)!, nv: Val = typeof old === 'number' ? old + 1 + Math.floor(r.rnd() * 20) : pick(r, f === 'to' ? NAMES : VILLAGES); see.set(f, nv); at.kind = 'write'; at.fields = py(see); const to = today(f, nv, o.now, m.form); if (to) rec.set(...to); else see.set(f, older(rec, o.now, m.form).get(f)!); v.write = true; o.last[v.parcel] = `the ${m.name} (form ${m.form})` } v.need = see; return l.h;
        },
        load: (_v, [p]) => { const k = parcel(p); r.spend(10); return py(new Map(w().kept[k])) },
        save: (_v, [p, x]) => { const k = parcel(p), o = plain(x, 'save'); r.spend(10); w().kept[k] = o; return null },
        give: (vm, [h, x, to]) => {
          const l = visitArg(h), v: Visit = w().of.get(l), got = plain(x, 'give'), m = v.m!; const mv = to === undefined || to === null ? 0 : int(to, 'move_to', 1, top()); r.spend(10);
          let bad = ''; const wrong = new Set<string>(); for (const [f, a] of v.need) { const b = got.get(f); if (b === undefined || !vm.eq(a, b)) { wrong.add(f); bad ||= b === undefined ? `the ${m.name} (form ${m.form}) looked for '${f}' on parcel ${v.parcel} and did not find it` : `the ${m.name} (form ${m.form}) read ${f} ${show(b)} on parcel ${v.parcel}, but it is ${show(a)}` } } if (bad && w().last[v.parcel]) bad += `. The last to write on this parcel: ${v.write ? 'the same machine, just now' : w().last[v.parcel]}`;
          if (w().dead.has(m.form)) { bad = `the ${m.name} still uses form ${m.form}, and you have retired that form`; for (const f of v.need.keys()) wrong.add(f) }
          if (!w().show?.wrong.size || wrong.size && vm.now > w().shown + 4000 || vm.now > w().shown + 8000) { w().show = { m: m.name, form: m.form, need: [...v.need].slice(0, 10), got, wrong }; w().shown = vm.now }
          if (mv > m.form && !w().dead.has(mv) && ++m.notes >= m.mood) { m.form = mv; m.notes = 0 } close(r, l, bad); return null;
        },
        retire: (_v, [f]) => { const k = int(f, 'the form', 1, top()); if (k === top()) raise('ValueError', `form ${k} is the newest one. You cannot retire it`); r.spend(5); w().dead.add(k); return null },
      };
    },
    judge: r => r.lost ? `${some(r.lost, 'visit')} ended with something missing or untrue` : '',
    view: r => {
      const w = r.world, n = w.now.length + 1, on: number[] = Array(n).fill(0); for (const m of w.ms as Machine[]) if (m.form && m.form <= n) on[m.form - 1]++; const s = w.show, a: number[] = w.tests.slice(-30);
      const v: Panel[] = [{ kind: 'bars', label: `Machines on each form, 1 to ${n}. Bright: a form you keep. Red: retired, but still in use`, v: on, names: on.map((_, i) => String(i + 1)), max: 8, mark: on.flatMap((_, i) => w.dead.has(i + 1) ? [] : [i]), bad: on.flatMap((x, i) => x && w.dead.has(i + 1) ? [i] : []) }];
      if (s) { const show = s.need.filter(([f]: [string, Val]) => s.wrong.has(f)).concat(s.need.filter(([f]: [string, Val]) => !s.wrong.has(f))).slice(0, 4); v.push({ kind: 'cells', label: `The ${s.m} (form ${s.form}): what it needs, and after it what it got. Red: not the same`, v: show.flatMap(([f, x]: [string, Val]) => [`${f} ${String(js(x)).slice(0, 11)}`, s.got.has(f) ? String(js(s.got.get(f)) ?? 'None').slice(0, 11) : 'nothing']), bad: show.flatMap(([f]: [string, Val], i: number) => s.wrong.has(f) ? [i * 2 + 1] : []) }) }
      v.push({ kind: 'bars', label: `Ticks for testing all kept forms, in each of the last hours. The line: a whole hour`, v: a, max: w.HOUR * 1.1, limit: w.HOUR, bad: a.flatMap((x, i) => x > w.HOUR * .6 ? [i] : []) }); return v;
    },
    hints: [
      'Look at the second panel. A machine reads a name that no longer exists, or 1,200 where it expects 12. The machine did nothing new. What would it need to see?',
      'You need one small step for each change, and each step in two directions. How do you get from form 9 to form 3 with steps that only know their neighbour? And must you really repair every parcel on the shelf when a form changes, or can that wait until somebody asks?',
      'Now a write. The lighthouse knows six fields and sends six. The parcel has nine. If you save its form, three are gone, and the machine did nothing wrong. It also saw a weight of 12, rounded down, where the shelf says 1,234 in smaller units. So compare what it sent with what it was shown. Only the difference is what it wanted to say.',
      'def answer(visit):\n    record = ...                      # load, and bring to the newest form\n    seen = older(record, visit.form)  # what this machine can see\n    if visit.kind == \'write\':\n        before = newer(seen, visit.form)\n        after = newer(visit.fields, visit.form)\n        for name in after:\n            if ...:                   # did the machine change it?\n                record[name] = after[name]\n        save(visit.parcel, record)\n    give(visit, older(record, visit.form), latest)\n# retire(form): only if nobody came with it, or was sent to it, for RARELY ticks',
    ],
    card: { name: 'API versioning, backward compatibility and deprecation',
      plain: 'Adding an optional field is safe, because old clients ignore it. Removing, renaming or changing the meaning breaks them. Keep one newest model inside, and translate at the edge with one small step per version. When an old client writes, change only what it changed.',
      work: 'Stripe pins each account to the version it started with and runs a chain of small version changes backwards. Protobuf keeps unknown fields so that an old program can pass them on. PUT with a full body from an old client is a classic way to lose data, and that is why PATCH exists. Deprecation follows the same path as here: announce it (Deprecation and Sunset headers), measure who still calls, wait one full cycle of the rarest caller, then remove.',
      practise: 'Take a small JSON API of your own. Rename one field without breaking an old client: first send both names, then move the clients, then drop the old one. Write a test that plays a recorded old request',
      say: 'Is it a breaking change to add a new value to an enum in a response? And to make an optional request field required?',
      twist: 'Now a machine may also clear a field by leaving it out. When the lighthouse sends no note, did it delete the note, or does it not know that notes exist? What in the visit tells you which one it is?' },
    found: ['The lighthouse machine came as form 1 and left as form 1. It got everything it asked for. Lotte pats it on the lid, which is hot.', 'On its side is a plate from the factory: "This machine will be replaced next spring." The year has been scratched out and written again, five times, always one further.'],
  },
  {
    id: 'ask-once', place: 'network', words: ['Answered', 'Wrong or late', 'Waiting'], bad: r => r.late + r.lost,
    title: 'Ask once', job: 'Answer long questions with short walks', need: [1, .97, .97], sizes: ['10 small questions', '80 questions, some very deep', '180 questions, some almost without end'], par: 679662,
    brief: [
      'People used to ask one thing at a time. "Now they bring this," says Lotte, and unrolls a sheet down to the floor. The people of Brack, for each of them ten letters, for each letter the writer, and for each writer the village. One question, one answer, and it hangs together like a tree.',
      'A question has .start, one thing with .id and .name, and .asks, a tuple of parts. Each part has .field, .first (how many, for a list, or None if it leads to one thing) and .asks for whatever comes back. The answer has the same shape: a dict with \'name\', and for each part its field: a list of such dicts, one such dict, or None if nothing is there. Everything lies in the city archive, and each go() is a walk across the square.',
      'Some questions look harmless and would bring half the city. The price of a question is the most things it could bring: 10 letters, each with its writer, is 10 + 10 = 20. Refuse every question with a price over LIMIT, and no other. People move and make new friends between two questions, never while you work on one.',
    ],
    calls: [['is_open()', 'free', 'True while questions are still coming or waiting'], ['wait()', '1 tick', 'Sleep until somebody is there'], ['take()', '2 ticks', 'The next question: .start, .asks and .due'],
      ['go(field, ids, first=None)', '200 ticks + 1 for each id and each thing', 'One walk to the archive. Returns a dict: for each id a list of at most first things, or one thing or None. All ids of one walk must have that field'],
      ['BAG', 'free', 'The most ids you can take on one walk'], ['LIMIT', 'free', 'The highest price you may work on'],
      ['answer(question, result)', '10 ticks', 'Hand over the whole tree'], ['refuse(question)', '5 ticks', 'Say no']],
    start: `# Walks down the question and fetches each thing when it meets it.
def look(thing, asks):
    result = {'name': thing.name}
    for part in asks:
        found = go(part.field, [thing.id], part.first)[thing.id]
        if part.first is not None:
            result[part.field] = [look(t, part.asks) for t in found]
        elif found is None:
            result[part.field] = None
        else:
            result[part.field] = look(found, part.asks)
    return result

while is_open():
    wait()
    question = take()
    answer(question, look(question.start, question.asks))
`,
    setup(r, w) {
      const n = [10, 80, 180][w], g = [9000, 7000, 8300][w], P = [40, 110, 140][w], LIMIT = 1200, many = <T>(a: T[], k: number) => Array.from({ length: k }, () => pick(r, a)), names = shuffle(NAMES.slice(), r.rnd);
      const thing = (k: string, i: number, name: string): Thing => ({ h: new Host(k, { id: `${k} ${i}`, name }), id: `${k} ${i}`, name, to: {} }), villages = VILLAGES.slice(0, [3, 6, 7][w]).map((v, i) => thing('village', i, v)), people = Array.from({ length: P }, (_, i) => thing('person', i, names[i])), letters = Array.from({ length: P * 8 }, (_, i) => thing('letter', i, `letter ${i}`));
      for (const v of villages) v.to = { people: [], mayor: r.rnd() < .85 ? [pick(r, people)] : [] }; for (const p of people) { const v = pick(r, villages); p.to = { letters: [], village: [v], friends: [...new Set(many(people, 3 + Math.floor(r.rnd() * 20)))].filter(x => x !== p) }; v.to.people.push(p) } for (const l of letters) { const a = pick(r, people); l.to = { writer: r.rnd() < .92 ? [a] : [], reader: [pick(r, people)] }; if (l.to.writer.length) a.to.letters.push(l) }
      const node = (field: string, first: number | null, asks: Part[]): Part => ({ field, first, asks, h: new Host('part', { field, first, asks: new Tuple(asks.map(x => x.h)) }) });
      const grow = (k: string, left: number, firsts: number[], wide: number): Part[] => { if (left <= 0) return []; const f = shuffle(Object.keys(LEADS[k]), r.rnd).slice(0, r.rnd() < wide ? 2 : 1); return f.map(x => { const [to, list] = LEADS[k][x]; return node(x, list ? pick(r, firsts) : null, grow(to, left - 1, firsts, wide)) }) };
      const make = (k: string, how: string): Part[] => { for (let i = 0; i < 400; i++) { const a = how === 'huge' || how === 'broad' ? grow(k, 2 + Math.floor(r.rnd() * 2), [30, 50, 100], .5) : how === 'sum' ? grow(k, 3 + Math.floor(r.rnd() * 2), [5, 8, 10, 15], .9) : how === 'deep' ? grow(k, 9 + Math.floor(r.rnd() * 3), [1, 2], 0) : grow(k, 3 + Math.floor(r.rnd() * 3), w ? [5, 8, 10, 15] : [3, 4], .6), c = worth(a); if (how === 'huge' ? c > LIMIT * 1.3 && deep(a) <= 3 : how === 'sum' ? c > LIMIT && c < LIMIT * 1.5 : how === 'broad' ? c > 150 && c < LIMIT * .8 : how === 'deep' ? c < 200 : c > [15, 150, 250][w] && c < [80, 700, 1100][w]) return a } return grow(k, 1, [3], 0) };
      const qs = new Map<Letter, { start: Thing; asks: Part[]; no: boolean; want: Val; name: string }>(); let t = 200;
      for (let i = 0; i < n; i++) { const u = r.rnd(), how = !w || u < .68 ? 'plain' : u < .78 ? 'deep' : u < .84 ? 'broad' : i > n * .1 ? u < .93 ? 'huge' : 'sum' : 'plain', start = how === 'huge' ? pick(r, [...people, ...villages]) : pick(r, r.rnd() < .5 ? villages : people), asks = make(start.id.split(' ')[0], how); qs.set(r.letter(t, t + [30000, 26000, 28000][w], i % 40, { start: start.h, asks: new Tuple(asks.map(x => x.h)) }, 'question'), { start, asks, no: worth(asks) > LIMIT, want: null, name: how }); t += 1 + gap(r, g) }
      r.world = { w, g, qs, people, villages, all: new Map([...people, ...villages, ...letters].map(x => [x.id, x])), LIMIT, cur: null, bags: [] as number[], asked: new Set<string>(), field: '', spent: 0, work: [] as { n: number; bad: boolean }[] }; r.dawn = t + 60000;
    },
    consts: r => ({ BAG: 40, LIMIT: r.world.LIMIT }),
    api: r => {
      const w = () => r.world, work = (n: number) => { w().spent += n; r.spend(n) };
      const end = (l: Letter, bad: string) => { const late = r.vm.now > l.due; close(r, l, bad); w().work.push({ n: w().spent, bad: !!bad || late }); w().spent = 0 };
      return {
        take: () => {
          r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? 'nobody is here. Call wait() first' : 'nobody is here, and nobody will come any more tonight'); const o = w();
          // The city does not stand still: people move and make friends, but never while somebody works on a question.
          if (o.w && !r.L.some(x => x.state === 'hand')) for (let i = o.people.length / 12; i > 0; i--) { const p: Thing = pick(r, o.people as Thing[]), v: Thing = pick(r, o.villages as Thing[]), q: Thing = pick(r, o.people as Thing[]); if (r.rnd() < .4) { const a = p.to.village[0].to.people; a.splice(a.indexOf(p), 1); p.to.village = [v]; v.to.people.push(p) } else if (q !== p && !p.to.friends.includes(q)) { p.to.friends.unshift(q); if (p.to.friends.length > 22) p.to.friends.pop() } if (r.rnd() < .05) v.to.mayor = [p] }
          l.state = 'hand'; const q = o.qs.get(l); if (!q.no) q.want = tell(q.start, q.asks); o.cur = q; o.bags = []; o.asked = new Set(); o.field = ''; return l.h;
        },
        go: (vm, [f, x, k]) => {
          if (typeof f !== 'string') raise('TypeError', `the field is a text such as part.field, not ${kind(f)}`); if (!(x instanceof List || x instanceof Tuple || x instanceof Deque || x instanceof PSet || (x instanceof Dict))) raise('TypeError', `ids must be a list of texts such as thing.id, not ${kind(x)}`);
          const ids = x instanceof Dict || x instanceof PSet ? [...vm.list(x)] : (x as List).a, first = k === undefined || k === null ? null : int(k, 'first', 0); if (ids.length > 40) raise('ValueError', `${ids.length} ids do not fit into one bag. 40 is the most`);
          const ts: Thing[] = ids.map((i: Val) => typeof i === 'string' && w().all.get(i) || raise('ValueError', `there is nothing with the id ${typeof i === 'string' ? `'${i.slice(0, 30)}'` : kind(i)}. Use the .id of a thing`)); const d = new Dict(); let back = 0;
          for (const t of ts) { const lead = LEADS[t.id.split(' ')[0]][f]; if (!lead) raise('ValueError', `${an(t.id.split(' ')[0])} has no '${f.slice(0, 30)}'. It has: ${Object.keys(LEADS[t.id.split(' ')[0]]).join(', ')}`); if (lead[1] && first === null) raise('ValueError', `'${f}' is a list, so say how many you want: go('${f}', ids, first)`); const a = t.to[f].slice(0, lead[1] ? first! : 1); back += a.length; d.m.set(t.id, [t.id, lead[1] ? new List(a.map(y => y.h)) : a[0]?.h ?? null]) }
          work(200 + ids.length + back); w().bags.push(ids.length); w().asked.add(f); w().field = f; r.emit('fetch', { n: 1 }); return d;
        },
        answer: (_v, [h, x]) => { const l = r.held(h, 'answer'), q = w().qs.get(l); work(10); end(l, q.no ? `question ${l.h.at.id} could bring ${some(worth(q.asks), 'thing')}, and the limit is ${w().LIMIT}. You worked on it anyway` : differ(q.want, x === undefined ? null : x, `answer ${l.h.at.id}`)); return null },
        refuse: (_v, [h]) => { const l = r.held(h, 'refuse'), q = w().qs.get(l); work(5); end(l, q.no ? '' : `question ${l.h.at.id} was refused, but it can bring only ${some(worth(q.asks), 'thing')}, and ${w().LIMIT} are allowed`); return null },
      };
    },
    view: r => {
      const w = r.world, q = w.cur, a = w.work.slice(-24), nodes: any[] = [], edges: any[] = []; if (!q) return [];
      let leaf = 0; const put = (name: string, asks: Part[], y: number, s: 0 | 1 | 2 | 3 | 4): number => { const i = nodes.push({ x: 0, y, name: y < 7 || nodes.length < 14 ? name : '', s }) - 1, kids = asks.map(p => put(p.first === null ? p.field : `${p.first} ${p.field}`, p.asks, y + 1, q.no ? 3 : p.field === w.field ? 2 : w.asked.has(p.field) ? 4 : 1)); nodes[i].x = kids.length ? kids.reduce((n, k) => n + nodes[k].x, 0) / kids.length : leaf++; for (const k of kids) edges.push({ a: i, b: k, s: nodes[k].s }); return i }; put(q.start.name, q.asks, 0, 1);
      const rows = Math.max(1, ...nodes.map(n => n.y)); for (const n of nodes) { n.x = leaf > 1 ? .08 + .84 * n.x / (leaf - 1) : .5; n.y = .06 + .88 * n.y / rows }
      return [
        { kind: 'graph', label: q.no ? `This question could bring ${worth(q.asks).toLocaleString('en')} things. The limit is ${w.LIMIT}` : 'The question. Bright: the last trip went for this. Green: fetched before', nodes: nodes.slice(0, 60), edges: edges.filter(e => e.a < 60 && e.b < 60).slice(0, 200) },
        { kind: 'bars', label: `Trips for this question: ${w.bags.length}. Each bar is one trip, as high as the bag was full`, v: w.bags.length ? w.bags.slice(-40) : [0], max: 40, limit: 40 },
        { kind: 'bars', label: 'Ticks of work for the last questions. The line: when the next one comes. Red: wrong or late', v: a.map((x: any) => x.n), max: w.g * 2, limit: w.g, bad: a.flatMap((x: any, i: number) => x.bad ? [i] : []) },
      ];
    },
    hints: [
      'Look at the second panel. Each bar is one walk across the square, and the bags are nearly empty. How many walks does one question need, and how many different fields does it have?',
      'Ten letters came back, and you want the writer of each. You go for the first writer, come home, write him down, and go again. What did you know already before the first of these walks? Now think one floor deeper: forty lists of letters, and each list walks alone.',
      'Do not go down into one branch while the others wait. Take the tree floor by floor: collect every wish of the whole floor, put equal fields together, go once for each field, hand out what you found, and then collect the next floor. For the price you need no walk at all. It is a small sum over the parts, and it multiplies on the way down.',
      'def price(asks):\n    return sum(... * (1 + price(part.asks)) for part in asks)\n\nfloor = [(question.start.id, question.asks, top)]\nwhile floor:\n    wanted = {}     # (field, first) -> all who wish for it\n    for id, asks, out in floor:\n        ...\n    floor = []\n    for (field, first), jobs in wanted.items():\n        have = go(field, ...)      # ids of all jobs, BAG at a time\n        for id, part, out in jobs:\n            ...     # fill out[field], and put the new things on the next floor',
    ],
    card: { name: 'GraphQL execution: N plus one, batching loader (DataLoader), query cost limit',
      plain: 'A nested query resolved branch by branch makes one trip for every node. Resolve it level by level: collect all keys, make one trip per field, and share the results inside this one request. And because lists multiply, work out the highest possible cost before you run anything.',
      work: 'DataLoader waits until all resolvers of a moment have asked, then calls your batch function once with all keys. ORMs do the same with prefetch_related in Django or selectinload in SQLAlchemy. Its memory lives for one request only, or people see old data and data of others. GitHub and Shopify limit GraphQL by calculated cost, not by depth alone. Simplified here: one clerk, no errors in single fields, and every list is cut at .first.',
      practise: 'LeetCode 102 Binary Tree Level Order Traversal, 690 Employee Importance. With SQLite and two tables, print the number of SELECTs for a page with 50 posts and their authors, then bring it down to two',
      say: 'A colleague proposes a depth limit of 5 to protect the API. Show a harmful query with depth 3, and an honest one with depth 10',
      twist: 'One of the ten writers is in a room that this visitor may not see. Should the whole answer fail, or only that one place? And where does this check belong: in the loader, or in the one who asks it?' },
    found: ['The sheet with the answer is as long as the sheet with the question. The two hang side by side to dry, and Lotte reads them like a novel. "The mayor is his own best friend," she says.', 'One question was never collected. It begins at the lighthouse and asks for its friends, and for the friends of its friends, and so on. The price is one short line of sums, and somebody has written under it: "Worth it."'],
  },
];
