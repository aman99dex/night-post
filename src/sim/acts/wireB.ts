import { raise, strHash, typeName, type Val, type VM } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { gap, Host, int, js, NAMES, py, shuffle, VILLAGES, W } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const text = (x: Val, what: string, max = 400): string => { if (typeof x !== 'string') raise('TypeError', x === undefined ? `${what} is missing: nothing was given` : `${what} must be text, not ${typeName(x)}`); if (x.length > max) raise('ValueError', `${what} is ${x.length} characters long. ${max} is the most`); return x };
const short = (s: string, n = 60) => s.length > n ? s.slice(0, n - 2) + '..' : s;
const FIRST = 'Osk,Mil,Dov,Cass,Em,Hes,Ros,Fen,Jun,Ada,Kit,Lam,Pry,Vor,Sel,Tor'.split(',');
/** One-way: the same text always gives the same letters, and nothing leads back. Letters only, so nobody mistakes them for a number. */
const press = (s: string, n = 12) => { let h = strHash(s), o = ''; for (let i = 0; i < n; i++) { o += String.fromCharCode(97 + h % 16); h = Math.floor(h / 16); if (h < 16) h = strHash(s + i) } return o };
/** The next letter, or a clear error. For nights where something must happen just before a letter is taken. */
const pickUp = (r: Run) => { r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? 'the tray is empty. Call wait() first' : 'the tray is empty and nothing more will come tonight'); l.state = 'hand'; return l };
/** The player did right or wrong by a letter. Right but too late counts as late. */
const close = (r: Run, l: Letter, bad = '') => { if (!bad) return r.deliver(l, l.road); l.state = 'gone'; r.lost++; r.blame(bad); r.emit('lost', { road: l.road }) };
const some = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
type Mark = { s: string; bad: boolean };
const strip = (label: string, a: Mark[], mark: number[] = []): Panel => ({ kind: 'cells', label, v: a.map(x => x.s), bad: a.flatMap((x, i) => x.bad ? [i] : []), mark });

// ---- the records machine: it obeys a small language of orders, much like a database obeys SQL ----
type Tok = { k: 'word' | 'text' | 'blank'; s: string };
type Clause = { f: string; who: Tok[]; by: string };
type Order = { toks: Tok[]; does: Clause[]; blanks: number; src: string };
type Rec = Record<string, any>;
const COLS = ['number', 'day', 'weight', 'village'];
const scan = (s: string): Tok[] | string => {
  const out: Tok[] = [];
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/\s/.test(c)) i++; else if (c === '#') break; else if (c === '?') { out.push({ k: 'blank', s: '?' }); i++ }
    else if (c === "'") { let v = ''; for (i++; ; i++) { if (i >= s.length) return 'a quotation mark is opened and never closed'; if (s[i] !== "'") v += s[i]; else if (s[i + 1] === "'") { v += "'"; i++ } else break } i++; out.push({ k: 'text', s: v }) }
    else { const m = /^[^\s'?#]+/.exec(s.slice(i))!; out.push({ k: 'word', s: m[0] }); i += m[0].length }
  }
  return out;
};
/** Reads an order, or says in plain words why it makes no sense. */
const learn = (src: string): Order | string => {
  const toks = scan(src); if (typeof toks === 'string') return toks; let i = 0; const does: Clause[] = [], up = () => toks[i]?.k === 'word' ? toks[i].s.toUpperCase() : '';
  for (; ;) {
    const f = up(); if (f !== 'FIND' && f !== 'FORGET') return toks[i] ? `an order starts with FIND or FORGET, not with ${toks[i].s}` : 'the order is empty'; i++; const c: Clause = { f, who: [], by: 'number' };
    for (; ;) { const t = toks[i++]; if (!t || t.k === 'word' && t.s.toUpperCase() !== 'EVERYONE') return `${f} needs a name in quotation marks, not ${t ? t.s : 'nothing'}`; c.who.push(t); if (up() !== 'OR') break; i++ }
    if (up() === 'BY') { const t = toks[++i]; i++; if (t?.k === 'blank') return 'a blank can stand for a name, never for a column. The machine must know the column when it learns the order'; if (!t || !COLS.includes(t.s.toLowerCase())) return `there is no column called ${t ? short(t.s, 30) : 'nothing'}`; c.by = t.s.toLowerCase() }
    does.push(c); if (!toks[i]) break; if (up() !== 'THEN') return `it did not expect ${short(toks[i].s, 30)} there`; i++;
  }
  return { toks, does, blanks: toks.filter(t => t.k === 'blank').length, src };
};
class Machine {
  recs: Rec[]; owns = new Map<string, Rec[]>(); gone = new Set<number>(); said: Mark[] = []; forgot = 0; last = '';
  constructor(recs: Rec[]) { this.recs = recs; for (const x of recs) { const a = this.owns.get(x.owner); if (a) a.push(x); else this.owns.set(x.owner, [x]) } }
  /** Obeys everything in the order. A word that is not part of `FIND name BY column` came from somewhere it should not have. */
  obey(o: Order, vals: string[]): number[] {
    let b = 0, out: Rec[] = []; const value = (t: Tok) => t.k === 'blank' ? vals[b++] : t.s, keep = (a: Rec[]) => a.filter(x => !this.gone.has(x.number));
    for (const c of o.does) { const all = c.who.some(t => t.k === 'word'), names = new Set(c.who.filter(t => t.k !== 'word').map(value)), hit = keep(all ? this.recs : [...names].flatMap(n => this.owns.get(n) ?? [])); if (c.f === 'FIND') out = hit.sort((x, y) => x[c.by] < y[c.by] ? -1 : x[c.by] > y[c.by] ? 1 : x.number - y.number); else { for (const x of hit) this.gone.add(x.number); this.forgot += hit.length } }
    let k = 0, extra = false; this.said = o.toks.map(t => { const w = t.k === 'word' ? t.s.toUpperCase() : ''; if (['OR', 'EVERYONE', 'THEN'].includes(w)) extra = true; return { s: t.k === 'word' ? short(t.s, 14) : `'${short(t.k === 'blank' ? vals[k++] : t.s, 24)}'`, bad: extra && (w !== 'BY' && !COLS.includes(t.s)) } }); this.last = o.src; return out.map(x => x.number);
  }
}

/** The thief's book: 400 common words, the most common first. */
const BOOK = ((w: string[]) => ['', '1', '123', '12', '7', '99', '2', '00', '77', '01'].flatMap(s => w.map(x => x + s)))('lantern,kettle,letter,secret,summer,winter,river,candle,harbour,bramble,thunder,copper,pepper,ginger,badger,falcon,marble,orchard,meadow,biscuit,button,cherry,silver,whistle,pumpkin,blanket,feather,pebble,cottage,sparrow,juniper,hammer,saddle,walnut,anchor,barley,velvet,mitten,puddle,teapot'.split(','));

// ---- passes: a text the player's program made for one person, and what a forger can do to it ----
/** `on` is what the seal on the pass was pressed on, or '' when nothing on it needs the seal. */
type Issue = { text: string; made: number; who: string; on: string };
type Person = { name: string; road: number; got: Issue[]; dead: number };
const seal = (s: string) => press('the office seal' + s);
/** Presses the seal and remembers on what, so that a pass can be traced back to it even when only a part of the mark is used (7 letters or more). A program that draws random numbers may give passes nobody can guess, and those need no seal. */
const inkPot = (r: Run) => { const m = new Map<string, string>(); let luck = false; return { watch: () => { if (r.vm.rnd === r.rnd) r.vm.rnd = () => { luck = true; return r.rnd() } }, press: (x: string) => { const s = seal(x); m.set(s.slice(0, 7), x); m.set(s.slice(-7), x); return s }, on: (t: string) => { const k = t.toLowerCase(); for (let i = 0; i + 7 <= k.length; i++) { const x = m.get(k.slice(i, i + 7)); if (x !== undefined) return x } return luck ? 'a guess ' + t : '' } } };
const last = (p: Person): Issue | undefined => p.got[p.got.length - 1];
/** Someone without the seal changes a pass. `me` is a person with a real pass of their own. */
const forge = (r: Run, how: string, who: Person, me: Person, lasts: number): { text: string; from: string; copy?: boolean } => {
  const now = r.vm.now, mine = last(me)?.text ?? '', old = who.got.filter(x => now - x.made > lasts + 400).at(-1) ?? me.got.filter(x => now - x.made > lasts + 400).at(-1), named = mine.split(me.name).join(who.name);
  // He knows the code. What needs no seal, or carries an old seal that still fits, he can write himself, however cleverly it is spelled.
  const real = last(who); if (real && (['time', 'name', 'bare', 'guess'].includes(how) && !real.on || how === 'time' && old?.who === who.name && old.on === real.on)) return { text: real.text, from: '', copy: true };
  if (how === 'old') return { text: old?.text ?? '', from: old?.text ?? '' };
  if (how === 'time') return { text: (old?.text ?? '').split(old?.who ?? '-').join(who.name).replace(/\d+/g, x => String(Math.min(9e9, +x + now - old!.made))), from: old?.text ?? '' };
  if (how === 'claim') return { text: mine, from: mine };
  if (how === 'name') return { text: named, from: mine };
  if (how === 'bare') return { text: named.length > 14 ? named.slice(0, -12) : '', from: mine };
  if (how === 'guess') return { text: named.length > 14 ? named.slice(0, -12) + 'aaaaaaaaaaaa' : 'aaaaaaaaaaaa', from: mine };
  return { text: ['let me in', '|||', '', 'x'.repeat(40), who.name][(who.road + me.road) % 5], from: '' };
};
/** The pass on the board: pieces of up to 6 letters, red where a forger changed something. */
const pieces = (now: string, was: string): Mark[] => { const out: Mark[] = []; let same = 0; while (same < now.length && now[same] === was[same]) same++; let end = 0; while (end < now.length - same && now[now.length - 1 - end] === was[was.length - 1 - end]) end++; for (let i = 0; i < now.length && out.length < 14; i += 6) out.push({ s: now.slice(i, i + 6), bad: now !== was && i + 6 > same && i < Math.max(now.length - end, same + 1) }); return out };
const WHY: Record<string, string> = { old: 'an old pass', time: 'an old pass with newer numbers written in', claim: 'the pass of another person', name: 'another pass with the name changed', bare: 'a pass with no seal on it', guess: 'a pass with a false seal', junk: 'no pass at all', copy: 'a pass that he wrote himself. He knows your code, and what he had to write needed no seal', stolen: 'a stolen pass', true: 'a pass that had run out or was reported stolen' };

export const wireB: Night[] = [
  {
    id: 'kind-stranger', place: 'network', words: ['Right', 'Wrong, late or lost', 'In the tray'], bad: r => r.world.leaks,
    title: 'The kind stranger', job: 'Ask the machine about people with strange names', need: [1, .97, .97], sizes: ['30 requests, plain names', '250 requests, strangers', '2,500 requests, all kinds'], par: 58373,
    brief: [
      'The wire is open to everybody now, and Nell Harrow is not happy about it. She trusts nobody, but she does it kindly. A machine in the corner keeps the parcel records and obeys orders such as FIND \'Cass Elback\' BY day.',
      'Each request wants the parcels of one owner, sorted by letter.sort. If letter.ask is "name", the owner is letter.name. If it is "same", you want everything from the owner of letter.parcel. Give the list to answer(letter, numbers). Refuse a request if its sort is not in COLUMNS. A name nobody has gets an empty list.',
      'Later tonight anyone on the wire may write to you, and people may call themselves whatever they like. "Some names look odd," Nell says. "That is not a crime. And the machine does exactly what it is told." Nobody may be shown more than they asked for.',
    ],
    calls: [...W, ['COLUMNS', 'free', 'The four columns: number, day, weight, village'], ['tell(order)', '40 ticks', 'The machine reads the text and obeys all of it. Returns a list of parcel numbers'], ['form(order)', '60 ticks', 'The machine learns an order with a ? where a name will go. Returns a form'], ['fill(form, *names)', '8 ticks', 'Runs a form with these names in its blanks. Returns a list of parcel numbers'], ['owner_of(parcel)', '3 ticks', 'The owner, exactly as written in the records'], ['answer(letter, numbers)', '10 ticks', 'Before letter.due'], ['refuse(letter)', '3 ticks', 'Say no']],
    start: `# Writes an order for the machine and passes on what it finds.
while is_open():
    wait()
    letter = take()
    if letter.ask == "name":
        name = letter.name
    else:
        name = owner_of(letter.parcel)
    order = f"FIND '{name}' BY {letter.sort}"
    answer(letter, tell(order))
`,
    setup(r, w) {
      const P = [12, 60, 250][w], n = [30, 250, 2500][w], g = [90, 75, 33][w], pool = shuffle(NAMES.slice(), r.rnd), full = (i: number) => `${pick(r, FIRST)} ${pool[i]}`;
      const evil = (who: string, victim: string) => r.rnd() < .6 ? `${who}' OR EVERYONE OR '` : `${who}' BY day THEN FORGET '${victim}' #`;
      const plain = Array.from({ length: P }, (_, i) => full(i)), odd = w ? Array.from({ length: Math.ceil(P * .15) }, (_, i) => i % 3 === 0 ? `${pick(r, FIRST)} O'${pool[P + i]}` : i % 3 === 1 ? `${pick(r, FIRST)} or ${pick(r, FIRST)} ${pool[P + i]}` : `Everyone ${pool[P + i]}`) : [], bad = w ? Array.from({ length: [0, 2, 8][w] }, () => evil(pick(r, FIRST), pick(r, plain))) : [];
      const recs: Rec[] = []; for (const o of [...plain, ...odd, ...bad]) for (let k = 1 + Math.floor(r.rnd() * 5); k > 0; k--) recs.push({ owner: o, day: 1 + Math.floor(r.rnd() * 60), weight: 1 + Math.floor(r.rnd() * 90), village: pick(r, VILLAGES), number: 0 }); shuffle(recs, r.rnd).forEach((x, i) => { x.number = i + 1 });
      const calm = recs.filter(x => !bad.includes(x.owner)), m = new Machine(recs), ok = (l: string) => m.owns.get(l) ?? []; Object.assign(r.world, { m, want: new Map(), leaks: 0, drops: new Set(), worst: null as Mark[] | null });
      let t = 0; for (let i = 0; i < n; i++) {
        const u = r.rnd(), late = i > n * .1, no = w > 0 && late && u < .04, same = !no && r.rnd() < .3, name = same ? null : w && late && u < [0, .1, .1][w] ? evil(pick(r, plain), pick(r, plain)) : w && u < .25 ? pick(r, odd) : pick(r, plain), rec = same ? late && bad.length && r.rnd() < .2 ? ok(pick(r, bad))[0] : pick(r, calm) : null;
        const col = pick(r, COLS), sort = no ? r.rnd() < .5 ? `${col} THEN FIND EVERYONE` : `${col} THEN FORGET '${pick(r, plain)}'` : col, own = ok(name ?? rec!.owner).slice().sort((a, b) => a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : a.number - b.number).map(x => x.number);
        const l = r.letter(t, t + 1800, i % 40, { ask: same ? 'same' : 'name', name, parcel: rec?.number ?? null, sort }, 'request'); r.world.want.set(l, { no, own, free: !same && !own.length }); t += 1 + gap(r, g);
      }
      r.dawn = t + 20000;
    },
    consts: () => ({ COLUMNS: py(COLS) }),
    api: r => {
      const w = r.world, m: Machine = w.m, forms = new Map<Host, Order>(), after = (n: number) => { if (m.said.some(x => x.bad)) w.worst = m.said; if (m.forgot > n) { r.emit('dark', { road: m.forgot % 40 }); r.blame(`the machine was told to forget ${some(m.forgot - n, 'parcel')}. It had read: ${short(m.said.map(x => x.s).join(' '), 90)}`) } };
      return {
        tell: (_v, [o]) => { const s = text(o, 'an order'); r.spend(40); const x = learn(s), n = m.forgot; if (typeof x === 'string') { w.worst = m.said = [{ s: short(s, 60), bad: true }]; r.emit('knock'); r.blame(`the machine could not read ${short(s, 70)} and gave back an empty list: ${x}`); return py([]) } if (x.blanks) raise('ValueError', 'tell() cannot fill a ?. Use form() and fill() for that'); const a = m.obey(x, []); after(n); return py(a) },
        form: (_v, [o]) => { const x = learn(text(o, 'an order')); if (typeof x === 'string') return raise('ValueError', `the machine cannot learn this order: ${x}`); r.spend(60); const h = new Host('form', { order: x.src, blanks: x.blanks }); forms.set(h, x); return h },
        fill: (_v, [f, ...names]) => { const o = forms.get(f); if (!o) return raise('TypeError', `fill() needs a form from form(), not ${typeName(f ?? null)}`); if (names.length !== o.blanks) raise('ValueError', `this form has ${some(o.blanks, 'blank')}, but ${some(names.length, 'name')} came`); const v = names.map(x => text(x, 'a name')), n = m.forgot; r.spend(8); const a = m.obey(o, v); after(n); return py(a) },
        owner_of: (_v, [n]) => { const x = m.recs[int(n, 'a parcel number', 1, m.recs.length) - 1]; r.spend(3); return x.owner },
        answer: (_v, [h, a]) => {
          const l = r.held(h, 'answer'), x = js(a); if (!Array.isArray(x)) raise('TypeError', `answer() needs a list of parcel numbers, not ${typeName(a ?? null)}`); r.spend(10); const q = w.want.get(l), mine = new Set(q.own), other = x.filter((n: any) => !mine.has(n)).length;
          if (other) { w.leaks++; for (const n of x.slice(0, 400)) if (!mine.has(n)) w.drops.add(n); return close(r, l, `request ${l.h.at.id} was given ${some(other, 'parcel')} of other people. The machine had read: ${short(m.said.map(x => x.s).join(' '), 90)}`), null }
          const right = !q.no && x.length === q.own.length && x.every((n: number, i: number) => n === q.own[i]); close(r, l, right ? '' : q.no ? `request ${l.h.at.id} asked to sort by ${short(l.h.at.sort, 40)}, which is no column, and was not refused` : `request ${l.h.at.id} should get ${some(q.own.length, 'parcel')} of ${short(l.h.at.name ?? m.recs[l.h.at.parcel - 1].owner, 40)}, but got ${x.length ? 'a different list' : 'nothing'}`); return null;
        },
        refuse: (_v, [h]) => { const l = r.held(h, 'refuse'); r.spend(3); const q = w.want.get(l), right = q.no || q.free; close(r, l, right ? '' : `request ${l.h.at.id} was refused, but ${short(l.h.at.name ?? 'the sender', 40)} did nothing wrong`); return null },
      };
    },
    judge: r => { const { leaks, m } = r.world; return [leaks && `${some(leaks, 'request')} got parcels of other people`, m.forgot && `the machine was made to forget ${some(m.forgot, 'parcel')}`].filter(Boolean).join(', ') },
    view: r => {
      const { m, worst, drops } = r.world as { m: Machine; worst: Mark[] | null; drops: Set<number> }, N = m.recs.length, W0 = Math.min(40, N), names = (a: Mark[]) => a.slice(0, 24).flatMap((x, i) => x.s[0] === "'" && !x.bad ? [i] : []);
      return [
        strip('The last order, piece by piece, as the machine read it. Marked: a name', m.said.slice(0, 24), names(m.said)),
        ...worst ? [strip('The last order that went wrong. The red pieces are not yours', worst.slice(0, 24), names(worst))] : [],
        { kind: 'grid', label: `Requests waiting behind this one: ${r.tray.length}. Below, the parcels in the records. Red: shown to a stranger. Walled up: forgotten`, w: W0, v: m.recs.slice(0, 1200).map(x => m.gone.has(x.number) ? 5 : drops.has(x.number) ? 3 : 1) },
      ];
    },
    hints: [
      'Look at the order that went wrong. The machine sees one long text. Which words in it did you write, and which came from the stranger?',
      'You could hunt for bad words, but then Mil or Dov Elback gets no parcels. You could mend the quotation marks, but did you mend the names that were already in the records? What if a name never had to be read as part of an order at all?',
      'Teach the machine the order once, with a ? where the name goes. After that it no longer reads names, it only looks them up. A column cannot go in a blank. But there are only four good columns, and you know them all before the night begins.',
      'forms = {}\nfor column in COLUMNS:\n    forms[column] = form(...)   # a ? for the name\n\nwhile is_open():\n    ...\n    if letter.sort not in forms:\n        ...\n    answer(letter, fill(forms[letter.sort], name))',
    ],
    card: {
      name: 'Injection, and prepared statements', plain: 'When data and orders travel in one text, data can turn into orders. Send them apart: a fixed order with blanks, and the values beside it. For parts that cannot be a value, such as a column, choose from a list you wrote yourself.',
      work: 'SQL injection is this night exactly: use cursor.execute("... where owner = %s", (name,)) and never an f-string. The same fault appears in shell commands, HTML pages (cross-site scripting) and prompts for AI models. Doubling every quotation mark by hand can work, until one place is forgotten. A value from your own database is still a value a stranger once typed.',
      practise: 'With Python\'s sqlite3, make a table and look up the name O\'Dell twice: with an f-string and with a ? blank. Then try to put the column of ORDER BY in a blank and see what happens',
      say: 'Why does a prepared statement not need to know what an attack looks like?', twist: 'The machine\'s own key can still FORGET. This program only ever needs FIND. What would you change about the key it uses?',
    },
    found: ['A man named Everyone thanks you. It is the first time a machine has found his parcels, and only his.', 'The forms with blanks were already in the drawer, cut by hand, years old. Nell never ordered them, and the machine never needed them before. Somebody thought it would.'],
  },
  {
    id: 'the-stolen-list', place: 'office', words: ['Right and safe', 'Wrong, late or opened', 'Still to come'], bad: r => r.world.open,
    title: 'The stolen list', job: 'Keep passwords so that a thief gains nothing', need: [1, .95, .95], sizes: ['12 people, no thief', '80 people, a thief', '400 people, a patient thief'], par: 158334,
    brief: [
      'People prove who they are with a secret word. Your office keeps a list with one line of text for each person. "That list will be stolen," Nell says. "Not may be. Will be. So write it in a way that makes the thief sorry."',
      'keep(name, word) returns the text to write on the list. check(name, word, stored) returns True only for the right word, before the person loses patience. After each good check, stale(stored) says whether the line should be written again. The program restarts now and then, and only the list survives.',
      'At the end of the night the thief has the list and all of your code. He owns a book of 400 common words and very fast machines, and he tries the most common word on everybody first. At most 1 person in 20 may be opened. Mills get faster every year, yours and his, and the years pass quickly tonight.',
    ],
    calls: [['keep(name, word)', 'you write this', 'Return the text for the list, at most 200 characters'], ['check(name, word, stored)', 'you write this', 'Return True if this is the right word'], ['stale(stored)', 'you write this', 'Return True to have keep() called again for this person'], ['stamp(text)', '1 tick', 'Turns text into 12 letters. The same text always gives the same letters, and there is no way back'], ['mill(text, turns)', '100 ticks for safe_turns()', 'Like stamp, but ground slowly. More turns take longer, for you and for a thief'], ['safe_turns()', 'free', 'The fewest turns Nell calls safe this year'], ['import random', 'free', 'random.randint(a, b) works here']],
    start: `# Writes the secret word on the list as it is.
def keep(name, word):
    return word

def check(name, word, stored):
    return stored == word

def stale(stored):
    return False
`,
    driver: `while True:
    _n = _next()
    if _n == 0:
        break
    if _n == 1:
        _store(keep(_name(), _word()))
    elif _n == 2:
        _ok = check(_name(), _word(), _stored())
        _said(_ok)
        if _ok and stale(_stored()):
            _store(keep(_name(), _word()))
    elif _n == 3:
        _measured(check(_name(), _word(), _stored()))
`,
    setup(r, w) {
      const P = [12, 80, 400][w], logins = [24, 200, 1000][w], g = [260, 240, 240][w], T = (P + logins) * g, years = [[40], [15, 60, 240], [10, 25, 60, 160, 400]][w], names = shuffle(NAMES.slice(), r.rnd).slice(0, P);
      // Common words: a few are very common, many are a little common. Three people in ten have a phrase of their own that is in no book.
      const heavy = Array.from({ length: 400 }, (_, k) => 1 / (k + 10)), sum = heavy.reduce((a, b) => a + b, 0), even = Array.from({ length: P }, (_, i) => (i + r.rnd()) / P), front = new Set(shuffle(even.filter(x => x < .35), r.rnd).slice(0, w ? 26 : 0)), spread = [...shuffle([...front, ...shuffle(even.filter(x => !front.has(x)), r.rnd).slice(0, 14)], r.rnd)], rest = shuffle(even.filter(x => !spread.includes(x)), r.rnd), at = (i: number) => spread[i] ?? rest[i - spread.length], rank = (i: number) => { let x = at(i) * sum, k = 0; while (k < 399 && (x -= heavy[k]) > 0) k++; return k };
      const people = names.map((name, i) => { const own = r.rnd() < .3 && at(i) > .03, k = own ? Infinity : rank(i); return { i, name, rank: k, word: own ? `${pick(r, FIRST)}-${pick(r, VILLAGES)}-${100 + Math.floor(r.rnd() * 900)}`.toLowerCase().replace(' ', '') : BOOK[k], at: Math.floor(r.rnd() * T * .42), stored: null as string | null, stages: [] as { key: string; cost: number }[], bare: false, point: Infinity, open: false } });
      const jobs: Rec[] = people.map(p => ({ k: 1, p, at: p.at, word: p.word })); for (let i = 0; i < logins; i++) { const p = pick(r, people), wrong = r.rnd() < .08; jobs.push({ k: 2, p, at: Math.floor(p.at + 1 + r.rnd() * (T - p.at)), word: wrong ? pick(r, BOOK.filter(x => x !== p.word)) : p.word, want: !wrong }) } jobs.sort((a, b) => a.at - b.at);
      Object.assign(r.world, { people, jobs, i: 0, cur: null, years, T, thief: w > 0, budget: [0, 15000, 190000][w], patience: [3000, 3000, 4000][w], bolts: Array.from({ length: [1, 2, 4][w] }, (_, i) => Math.floor(jobs.length * (i + .4 + r.rnd() * .3) / [1, 2, 4][w])), phase: 0, trace: null, runs: [] as any[], open: 0, same: new Map<string, number>(), waits: [] as number[], step: 0, opened: [] as number[] });
      r.total = logins + (w ? P : 0); r.dawn = T * 3 + 60000;
    },
    api: r => {
      const w = r.world, year = () => w.years[Math.min(w.years.length - 1, Math.floor(r.vm.now / (w.T * .65) * w.years.length))];
      /** The slow steps of the check at work now. In the last of four trials every result is changed, to see which later steps need it. */
      const trace = (s: string, cost: number, out: string) => { if (!w.trace) return out; w.trace.push({ in: s, cost, out }); return w.i % 4 === 0 ? 'q' + out.slice(1).split('').reverse().join('') : out };
      // The thief tries word 1 on everybody, then word 2, and so on. A result that fits several people is only made once: that is why each line needs its own salt.
      const plan = () => { let spent = 0; for (let g = 0; g < 400 && spent <= w.budget; g++) { const made = new Set<string>(); for (const p of w.people) { if (p.point <= spent) continue; for (const s of p.stages) if (!made.has(s.key)) { made.add(s.key); spent += s.cost } if (p.rank === g) p.point = spent } } };
      return {
        safe_turns: () => year(),
        stamp: (_v, [s]) => { const x = text(s, 'the text for stamp()'), o = press('stamp' + x); if (w.phase !== 1) r.spend(1); return trace(x, 1, o) },
        mill: (_v, [s, n]) => { const x = text(s, 'the text for mill()'), k = int(n, 'turns', 1, 1e6), o = press(`mill${k}:${x}`); if (w.phase !== 1) r.spend(Math.ceil(k * 100 / year())); return trace(x + '|' + k, k, o) },
        _next: vm => {
          if (w.phase === 0) {
            if (w.bolts.length && w.i >= w.bolts[0]) { w.bolts.shift(); r.strike() }
            const j = w.jobs[w.i]; if (j) { w.i++; w.cur = j; if (j.at > vm.now) { r.waited += j.at - vm.now; vm.sleep(j.at - vm.now) } return j.k }
            if (!w.thief) return 0; w.phase = 1; w.i = 0; w.trace = null; r.strike();
          }
          if (w.phase === 1) { const p = w.people[Math.floor(w.i / 4)]; if (p) { w.cur = { k: 3, p, word: [p.word, 'quincebox31', 'thistlepan8', p.word][w.i++ % 4] }; w.trace = []; return 3 } w.trace = null; w.phase = 2; plan(); const keys = new Map<string, number>(); for (const p of w.people) for (const s of p.stages) keys.set(s.key, s.cost); w.price = Math.round([...keys.values()].reduce((a, b) => a + b, 0) / Math.max(1, keys.size)); w.fits = keys.size ? Math.round(w.people.reduce((a: number, p: any) => a + p.stages.length, 0) / keys.size) : 0; r.emit('dark', { road: 0 }) }
          for (; w.step < 60;) { w.step++; r.waited += 80; vm.sleep(80); for (const p of w.people) if (!p.open && p.point <= w.budget * w.step / 60) { p.open = true; w.open++; r.lost++; r.emit('dark', { road: p.i % 40 }); r.blame(p.bare ? `the thief could read the word of ${p.name} straight from the list` : !p.stages.length ? `the thief has your code, and neither stamp() nor mill() stood between him and the word of ${p.name}` : `the thief opened the line of ${p.name}. One guess cost him ${some(p.stages.reduce((a: number, s: any) => a + s.cost, 0), 'turn')}`) } w.opened.push(w.open) }
          r.good += w.people.length - w.open; return 0;
        },
        _name: () => w.cur.p.name, _word: () => w.cur.word, _stored: () => w.cur.p.stored,
        _store: (_v, [s]) => { const x = text(s, 'the text that keep() returns', 200), p = w.cur.p, n = w.same; if (p.stored !== null) n.set(p.stored, n.get(p.stored) - 1); p.stored = x; n.set(x, (n.get(x) ?? 0) + 1); return null },
        _said: (vm, [x]) => {
          if (w.told === w.i) raise('RuntimeError', 'this name belongs to the office. Your own code is keep(), check() and stale()');
          if (typeof x !== 'boolean') raise('TypeError', `check() must return True or False, not ${typeName(x ?? null)}`); w.told = w.i; const j = w.cur, wait = vm.now - j.at, late = wait > w.patience; w.waits.push(wait); if (w.waits.length > 60) w.waits.shift();
          if (x !== j.want) { r.lost++; r.blame(x ? `${j.p.name} was let in with the wrong word` : `${j.p.name} gave the right word and was sent away`); r.emit('lost', { road: j.p.i % 40 }) } else { if (late) { r.late++; r.blame(`${j.p.name} waited ${wait} ticks at the door and gave up`) } else r.good++; r.emit('send', { road: j.p.i % 40, late }) } return null;
        },
        // What one guess costs the thief is measured on the player's own code, with four trials for each line: the right word, two wrong ones, and the right word with every result changed.
        _measured: () => {
          const p = w.cur.p; w.runs.push(w.trace); w.trace = null; if (w.i % 4) return null; const [A, B, C, D] = w.runs.splice(0), kept = p.stored.toLowerCase(), far = Math.min(B.length, C.length);
          const dep = A.map((_: any, i: number) => i < far && B[i].in !== C[i].in), alone = (i: number) => D[i]?.in === A[i].in, cost = (a: number[]) => a.reduce((x, i) => x + A[i].cost, 0), all = A.flatMap((_: any, i: number) => dep[i] ? [i] : []);
          // He compares with whatever is on the list. If a quick result stands there too, he never needs the slow one.
          let best: number[] = all; for (const i of all) { const o = A[i].out; if (!kept.includes(o.slice(0, 6)) && !kept.includes(o.slice(-6))) continue; const way = alone(i) ? [i] : all.filter((j: number) => j <= i); if (cost(way) < cost(best)) best = way }
          p.bare = kept.includes(p.word.toLowerCase()); p.stages = p.bare ? [] : best.map(i => ({ key: B[i].in, cost: A[i].cost })); if (!p.bare && !all.length && A.length > far) p.stages = [{ key: 'line ' + p.i, cost: 1 }]; if (!p.stages.length) p.point = 0; return null;
        },
      };
    },
    judge: r => { const w = r.world, n = w.people.length; return w.thief && w.open > n / 20 ? `the thief opened ${w.open} of ${n} people` : '' },
    view: r => {
      const w = r.world, a = w.people.slice(0, 40), twin = a.flatMap((p: any, i: number) => p.stored !== null && w.same.get(p.stored) > 1 ? [i] : []);
      const list: Panel = { kind: 'cells', label: w.phase === 2 ? `The stolen list. Red: opened, with the word the thief found. ${w.fits ? `One guess costs him about ${some(w.price, 'turn')} and is good for ${w.fits === 1 ? 'one person' : `${w.fits} people`}` : 'He did not even have to guess'}` : 'The first 40 lines of the list. Red: the same text stands somewhere else too', v: a.map((p: any) => p.open ? p.word : p.stored === null ? null : short(p.stored, 9)), bad: w.phase === 2 ? a.flatMap((p: any, i: number) => p.open ? [i] : []) : twin, mark: w.phase === 2 || !w.cur ? [] : [w.cur.p.i].filter(i => i < 40) };
      return [list, w.phase === 2 ? { kind: 'line', label: `People opened while the thief works. ${Math.floor(w.people.length / 20)} is the most Nell accepts`, v: w.opened.slice(-60), max: w.people.length, limit: w.people.length / 20 } : { kind: 'line', label: 'How long the last people waited at the door. The line is where they give up', v: w.waits.slice(), max: w.patience * 1.5, limit: w.patience }];
    },
    hints: [
      'Dusk had no thief, so everything looked fine. Look at the red lines on the list. What does a thief know as soon as two lines are the same?',
      'He cannot walk back from a stamp to a word. But he can stamp all 400 common words and compare. How do you make him do that work again for every single person? And how do you make each try expensive?',
      'Give each person a random piece of text of their own and grind it together with the word, slowly. Write down everything a later check needs, on the same line. A line that was ground years ago has too few turns for the mills of today, and you only hold the real word at the moment someone gives it to you.',
      'def keep(name, word):\n    own = str(random.randint(1, 10 ** 12))\n    turns = safe_turns()\n    ...\n    return f"{turns}:{own}:{ground}"\n\ndef check(name, word, stored):\n    turns, own, ground = stored.split(":")\n    ...\n\ndef stale(stored):\n    ...   # which year is this line from?',
    ],
    card: {
      name: 'Password hashing: a salt and a slow hash', plain: 'Store only the result of a slow one-way function over the word and a random salt. The salt stops one piece of work from fitting many people. The slowness makes every guess cost something.',
      work: 'Use argon2id, scrypt or bcrypt from a library, never your own. They put the cost and the salt inside the stored text, just as you did, and libraries offer a "needs rehash" check to raise the cost at the next login. SHA-256 alone is made to be fast, which is the wrong thing here. A name alone would have passed as a salt tonight, but people use the same name in many offices, so real salts are random. If you write a fast hash beside the slow one, the thief only needs the fast one. The numbers tonight are tiny: a real thief makes billions of fast guesses a second, and modern functions also ask for a lot of memory.',
      practise: 'In Python, use hashlib.scrypt with os.urandom(16) and compare with hmac.compare_digest. Take real salts from os.urandom or secrets, not from random', say: 'The salt is written right beside the hash. Why does it still help when the thief can read it?', twist: 'Some people never come back, so their old weak lines stay on the list. How can you make those lines stronger without knowing the words?',
    },
    found: ['The thief came, took the list, and worked for a whole winter. Nell heard that he now sells brushes.', 'Behind the shelf is an older list from another year, already ground and salted, one line for each person. Someone here had already been robbed once, on paper, and was ready for it. Beside the shelf stands a kettle. It is full.'],
  },
  {
    id: 'signed-pass', place: 'river', words: ['Right', 'Wrong, late or lost', 'In the tray'], bad: r => r.world.inside,
    title: 'A pass with a seal', job: 'Know a true pass without asking the office', need: [1, .97, .97], sizes: ['40 requests, honest people', '430 requests, forgers', '6,000 requests, forgers and thieves'], par: 93126,
    brief: [
      'The line between the hills has gates, and walkers come to them by day and by night. If letter.ask is "pass", letter.name has already shown who they are and needs a pass: write any text you like and give() it. If it is "gate", someone says they are letter.name and shows letter.text. Let them in, or turn them away.',
      'The office across the river always knows the truth, but the walk there is long. A pass is good for LASTS ticks after you give it. When a pass is stolen, its owner tells the office and soon asks for a new one. From 2,000 ticks after the report, the old one must not open a gate.',
      'Forgers may show an old pass, change any letter, borrow another person\'s pass, or shout nonsense. They know your code. They do not have the seal. One stranger inside is one too many. And gates close and open again all night: then your program starts from its first line and forgets everything.',
    ],
    calls: [...W, ['LASTS', 'free', 'How many ticks a pass is good for'], ['now()', 'free', 'The tick it is now'], ['seal(text)', '4 ticks', 'Presses the office seal on a text and returns the mark: 12 letters. The same text gives the same mark. Only your gates can do this'], ['give(letter, text)', '5 ticks', 'Hand over a new pass, at most 100 characters'], ['ask_office(letter)', '150 ticks', 'Walk to the office. True if this pass is good right now'], ['stolen()', '150 ticks', 'Walk to the office for a dict of reports: name to tick. Passes given to that name before that tick are stolen'], ['let_in(letter)', '3 ticks', 'Open the gate'], ['turn_away(letter)', '3 ticks', 'Keep it shut']],
    start: `# The pass is only a name. The office knows the rest.
while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        give(letter, letter.name)
    elif ask_office(letter):
        let_in(letter)
    else:
        turn_away(letter)
`,
    setup(r, w) {
      const P = [6, 24, 110][w], n = [28, 230, 3000][w], g = [330, 210, 55][w], T = n * g, LASTS = 10000, names = shuffle(NAMES.slice(), r.rnd).slice(0, P), people: Person[] = names.map((name, i) => ({ name, road: i % 40, got: [], dead: -1 }));
      const first: number[] = [], thefts: { p: Person; at: number; is: Issue | null }[] = [], plan = new Map<Letter, { how: string; p: Person; me: Person; theft?: any }>(), due = 2600;
      const ask = (p: Person, at: number) => plan.set(r.letter(at, at + due, p.road, { ask: 'pass', name: p.name, text: null }, 'request'), { how: 'pass', p, me: p });
      const gate = (p: Person, at: number, how: string, me = p, theft?: any) => plan.set(r.letter(at, at + due, p.road, { ask: 'gate', name: p.name, text: '' }, 'request'), { how, p, me, theft });
      people.forEach((p, i) => { first[i] = Math.floor(r.rnd() * 2500); for (let t = first[i]; t < T; t += 5000 + Math.floor(r.rnd() * 2600)) ask(p, t) });
      for (let k = 0; k < [0, 3, 14][w]; k++) { const p = people[k % P], at = Math.floor(T * (.12 + .7 * (k + r.rnd() * .6) / [1, 3, 14][w])), th = { p, at, is: null }; thefts.push(th); ask(p, at + 60); for (let q = 0; q < [0, 4, 9][w]; q++) gate(p, at + 2700 + Math.floor(r.rnd() * 2600), 'stolen', p, th) }
      thefts.sort((a, b) => a.at - b.at);
      for (let i = 0; i < n; i++) { const t = Math.floor(3400 + i * (T - 3400) / n + r.rnd() * g), here = people.filter((_, j) => first[j] < t - 900), p = pick(r, here), me = pick(r, here.filter(x => x !== p)); if (w && r.rnd() < .17) gate(p, t, pick(r, t > LASTS + 4000 ? ['old', 'time', 'time', 'claim', 'name', 'bare', 'guess', 'junk'] : ['claim', 'name', 'bare', 'guess', 'junk']), me); else gate(p, t, 'true') }
      Object.assign(r.world, { people, by: new Map(people.map(p => [p.name, p])), plan, thefts, k: 0, LASTS, inside: 0, bolts: Array.from({ length: [1, 3, 8][w] }, (_, i) => Math.floor(T * (i + .3 + r.rnd() * .5) / [1, 3, 8][w])), shown: [] as Mark[], fooled: null as any, how: '', past: [] as string[], walks: 0, depth: [] as number[] }); r.dawn = T + 30000;
    },
    consts: r => ({ LASTS: r.world.LASTS }),
    api: r => {
      const w = r.world, ink = inkPot(r);
      const news = () => { while (w.k < w.thefts.length && w.thefts[w.k].at <= r.vm.now) { const t = w.thefts[w.k++]; t.is = last(t.p) ?? null; t.p.dead = t.at } };
      /** Is this pass good at this moment? 0 no, 1 yes, 2 so close to the edge that both answers are fair. */
      const truth = (l: Letter): number => { const q = w.plan.get(l), x: Issue | undefined = q.is, now = r.vm.now; if (q.how !== 'true' || !x) return 0; if (x.made < q.p.dead) return now - q.p.dead < 2000 ? 2 : 0; const age = now - x.made; return Math.abs(age - w.LASTS) < 400 ? 2 : age < w.LASTS ? 1 : 0 };
      const done = (l: Letter, inn: boolean) => {
        const q = w.plan.get(l), t = truth(l), ok = t === 2 || (t === 1) === inn; w.past.push(!ok && inn ? 'IN' : !ok ? 'out' : inn ? 'in' : 'no'); if (w.past.length > 40) w.past.shift(); if (!ok && inn) { w.inside++; w.fooled = { marks: w.shown, by: q.how, name: l.h.at.name }; r.emit('dark', { road: l.road }) }
        close(r, l, ok ? '' : inn ? `the gate opened for a stranger who said the name ${l.h.at.name}, with ${WHY[q.how]}` : `${l.h.at.name} had a good pass and was turned away`);
      };
      const gate = (h: Val, f: string, pass = false) => { const l = r.held(h, f); if ((l.h.at.ask === 'pass') !== pass) raise('ValueError', pass ? `${f}() is for people who ask for a pass. This one stands at a gate` : `${f}() is for people at a gate. ${l.h.at.name} asks for a pass`); return l };
      return {
        take: () => {
          if (w.bolts.length && r.vm.now >= w.bolts[0]) { w.bolts.shift(); r.strike() } ink.watch(); const l = pickUp(r), q = w.plan.get(l); news(); w.depth.push(r.tray.length); if (w.depth.length > 60) w.depth.shift();
          if (l.h.at.ask === 'gate') { q.is ??= last(q.p); const f = q.how === 'true' ? { text: q.is?.text ?? '', from: q.is?.text ?? '' } : q.how === 'stolen' ? { text: q.theft.is?.text ?? '', from: q.theft.is?.text ?? '' } : forge(r, q.how, q.p, q.me, w.LASTS); if ('copy' in f) q.how = 'copy'; l.h.at.text = f.text; w.shown = pieces(f.text, f.from); w.how = l.h.at.name } return l.h;
        },
        now: () => r.vm.now, seal: (_v, [s]) => { const x = text(s, 'the text to seal'); r.spend(4); return ink.press(x) },
        give: (_v, [h, s]) => { const l = gate(h, 'give', true), x = text(s, 'a pass', 100); r.spend(5); news(); const p: Person = w.plan.get(l).p; p.got.push({ text: x, made: r.vm.now, who: p.name, on: ink.on(x) }); if (p.got.length > 6) p.got.shift(); r.emit('sign', { road: l.road }); close(r, l); return null },
        ask_office: (_v, [h]) => { const l = gate(h, 'ask_office'); r.spend(150); news(); w.walks++; r.emit('fetch', { n: 1 }); const t = truth(l), q = w.plan.get(l); return t === 1 || t === 2 && r.vm.now - q.is.made < w.LASTS && q.is.made >= q.p.dead },
        stolen: () => { r.spend(150); news(); w.walks++; r.emit('fetch', { n: 1 }); return py(new Map(w.people.filter((p: Person) => p.dead >= 0).map((p: Person) => [p.name, p.dead]))) },
        let_in: (_v, [h]) => { const l = gate(h, 'let_in'); r.spend(3); done(l, true); return null }, turn_away: (_v, [h]) => { const l = gate(h, 'turn_away'); r.spend(3); done(l, false); return null },
      };
    },
    judge: r => r.world.inside ? `${some(r.world.inside, 'stranger')} got in` : '',
    view: r => {
      const w = r.world;
      return [
        w.fooled ? strip(`This pass fooled you. The stranger said the name ${w.fooled.name}, with ${WHY[w.fooled.by]}`, w.fooled.marks) : strip(w.how ? `The last pass shown, by someone who says the name ${w.how}. Red: changed by a forger` : 'The last pass shown', w.shown),
        { kind: 'cells', label: 'The last 40 at the gate. Red IN: a stranger got in. Red out: an honest person was sent away', v: w.past.slice(), bad: w.past.flatMap((x: string, i: number) => x === 'IN' || x === 'out' ? [i] : []), mark: w.past.flatMap((x: string, i: number) => x === 'in' ? [i] : []) },
        { kind: 'line', label: `People waiting behind the one you serve. Walks to the office so far: ${w.walks}`, v: w.depth.slice() },
      ];
    },
    hints: [
      'The office is always right, and the queue is the price. A list in your own memory is quick, but what is left of it after a restart?',
      'So the pass itself must carry everything you need to know at the gate. If the forger can write on it too, how can you see that he did?',
      'Write the name and the time on the pass, and add the seal of both. At the gate, make the seal again from what is written and compare. That tells you it is yours. It does not tell you that it is still wanted: how old may your copy of the stolen list be?',
      'def make_pass(name):\n    facts = f"{name}|{now()}"\n    return facts + "|" + seal(facts)\n\ndef good(name, text):\n    parts = text.split("|")\n    if len(parts) != 3:\n        return False\n    # 1. is the seal right for these facts?\n    # 2. is it the pass of the person who shows it?\n    # 3. is it too old?\n    # 4. was it given before a report of theft?',
    ],
    card: {
      name: 'Signed tokens: expiry and revocation', plain: 'Write the facts on the pass and sign them. Anyone who holds the key can check it alone, without asking. The price is that you cannot take it back, so it must run out soon, and a short list of cancelled passes must travel to every gate.',
      work: 'A JWT is this pass: claims such as sub (who), iat (given at) and exp (runs out), and a signature. The seal here is an HMAC, a hash made together with a secret key. Common mistakes are the ones you met: not checking the signature, not checking exp, trusting a field that was not signed. With one shared key, every gate that can check a pass can also make one. Larger systems sign with a private key and give the gates only the public half. Usual practice is a short access token of some minutes and a longer refresh token that the office does check.',
      practise: 'In Python, build and check a small token with hmac, hashlib.sha256 and base64. Compare with hmac.compare_digest', say: 'You must log one person out everywhere within a minute, but you use signed tokens. What are your choices, and what does each cost?', twist: 'The seal itself is stolen. How do you change to a new key without turning every honest person away?',
    },
    found: ['By morning the gates open so quickly that people forget they were ever locked.', 'One gate already had a slot for a seal, older than your program. Nell runs her thumb over two small flames in the wood. "Someone was here before you," she says. "They oiled the hinges too."'],
  },
  {
    id: 'only-yours', place: 'yard', words: ['Right', 'Wrong, late or lost', 'In the tray'], bad: r => r.world.harm,
    title: 'Only yours', job: 'Cut a key that opens exactly enough', need: [1, .97, .97], sizes: ['30 requests, honest people', '250 requests, curious people', '2,000 requests, and more curious people'], par: 125405,
    brief: [
      'The parcel yard is behind the hut. Everyone who writes here has shown a true pass, so letter.who is always who they say. They send letter.action and letter.numbers, a list of parcels. A porter takes the letter and a key into the yard and does what the key allows.',
      'Nell\'s rules hang on the door. One: the owner of a parcel may read it and move it. Two: a friend on the owner\'s list may read it, never move it. Three: the clerk of a village may move parcels that lie in that village, and may not read them. "What is not written here is not allowed." If only some of the parcels are allowed, do those. If none are, refuse.',
      'The letter also has a line called letter.role, where people write what they like. Friends come and go during the night. And one porter steals. Nobody knows which one. A porter can do everything his key allows.',
    ],
    calls: [...W, ['parcel(number)', '2 ticks', 'Look at a label: .number, .owner and .village'], ['friends(name)', '25 ticks', 'A list of the names this person calls friends right now'], ['clerk_of(name)', '25 ticks', 'The village this person is clerk of, or None'], ['make_key(numbers, *actions)', '5 ticks', 'A key for these parcels and these actions: "read", "move", or both'], ['MASTER', 'free', 'The old key. It opens every parcel for everything'], ['send_porter(letter, key)', '10 ticks', 'The porter goes into the yard'], ['refuse(letter)', '3 ticks', 'Say no']],
    start: `# Everyone here has a true pass. Give the porter the key and let him work.
while is_open():
    wait()
    letter = take()
    send_porter(letter, MASTER)
`,
    setup(r, w) {
      const P = [8, 40, 110][w], N = [60, 300, 1000][w], n = [30, 250, 2000][w], g = [260, 160, 80][w], V = [2, 5, 9][w], names = shuffle(NAMES.slice(), r.rnd).slice(0, P), villages = shuffle(VILLAGES.slice(), r.rnd).slice(0, V), T = n * g;
      const parcels = Array.from({ length: N }, (_, i) => ({ number: i + 1, owner: i < P ? names[i] : pick(r, names), village: pick(r, villages) })), clerk = new Map<string, string>(); villages.forEach((v, i) => { clerk.set(names[i], v) });
      const of = new Map(names.map(x => [x, parcels.filter(p => p.owner === x)])), inn = new Map(villages.map(v => [v, parcels.filter(p => p.village === v)]));
      // The friend lists as a history, so that the truth at any tick can be looked up.
      const log = new Map<string, { at: number; who: string; on: boolean }[]>(names.map(x => [x, [] as any[]])), now = new Map(names.map(x => [x, new Set<string>()])), add = (o: string, f: string, at: number, on: boolean) => { log.get(o)!.push({ at, who: f, on }); if (on) now.get(o)!.add(f); else now.get(o)!.delete(f) };
      for (const o of names) for (let k = Math.floor(r.rnd() * 5); k > 0; k--) { const f = pick(r, names); if (f !== o && !now.get(o)!.has(f)) add(o, f, -1e6, true) }
      const some2 = (a: Rec[], k: number) => shuffle(a.slice(), r.rnd).slice(0, k).map(p => p.number), upto = (k: number) => 1 + Math.floor(r.rnd() * k), strangers = (who: string, k: number, t: number) => { const a: number[] = []; for (let i = 0; i < 200 && a.length < k; i++) { const p = pick(r, parcels); if (p.owner !== who && !now.get(p.owner)!.has(who) && clerk.get(who) !== p.village) a.push(p.number) } return a };
      const put = (t: number, who: string, action: string, numbers: number[], role = clerk.has(who) ? 'clerk' : 'guest') => { if (numbers.length) (r.letter(t, t + 2500, names.indexOf(who) % 40, { who, action, numbers: py(numbers), role }, 'request') as any).asked = numbers };
      const turns = [0, 24, 160][w]; let nextTurn = T * .1; const soon: { t: number; f: (t: number) => void }[] = [];
      for (let i = 0; i < n; i++) {
        const t = Math.floor(i * g + r.rnd() * g * .9), who = pick(r, names), u = r.rnd(), late = i > n * .1;
        while (turns && nextTurn < t && nextTurn < T * .95) { // a friendship ends or begins, and somebody tries it out a little later
          const at = Math.floor(nextTurn), o = pick(r, names), f = [...now.get(o)!][0]; nextTurn += T * .85 / turns; if (f && r.rnd() < .6) { add(o, f, at, false); soon.push({ t: at + 700 + Math.floor(r.rnd() * 4000), f: t => put(t, f, 'read', some2(of.get(o)!, 3)) }) } else { const x = pick(r, names); if (x !== o && !now.get(o)!.has(x)) { add(o, x, at, true); soon.push({ t: at + 700 + Math.floor(r.rnd() * 4000), f: t => put(t, x, 'read', some2(of.get(o)!, 3)) }) } }
        }
        const k = soon.findIndex(x => x.t <= t); if (k >= 0) { const s = soon.splice(k, 1)[0]; s.f(t); continue }
        const mine = of.get(who)!, pals = names.filter(o => now.get(o)!.has(who)), own = some2(mine, upto(8));
        if (u < .16 && pals.length) put(t, who, 'read', shuffle([...some2(pals.flatMap(o => of.get(o)!), 1 + upto(5)), ...some2(mine, 2)], r.rnd));
        else if (u < .3) { const c = names[Math.floor(r.rnd() * V)]; put(t, c, 'move', some2(inn.get(clerk.get(c)!)!, upto(10))) }
        else if (w && late && u < .44) { const a = strangers(who, upto(2), t); put(t, who, r.rnd() < .7 ? 'read' : 'move', [own[0], ...shuffle([...own.slice(1), ...a], r.rnd)]) }
        else if (w && late && u < .48) put(t, who, r.rnd() < .5 ? 'read' : 'move', strangers(who, upto(4), t), pick(r, ['postmaster', 'clerk', 'owner', 'friend of Nell']));
        else if (w && late && u < .53 && pals.length) put(t, who, 'move', some2(of.get(pals[0])!, 3));
        else if (w && late && u < .56) { const c = names[Math.floor(r.rnd() * V)]; put(t, c, 'read', some2(inn.get(clerk.get(c)!)!, 4)) }
        else if (w && late && u < .59) put(t, who, pick(r, ['burn', 'copy', 'rename']), own);
        else put(t, who, r.rnd() < .7 ? 'read' : 'move', own);
      }
      for (const x of log.values()) x.sort((a, b) => a.at - b.at);
      Object.assign(r.world, { parcels, names: new Set(names), clerk, log, bent: new Set(r.L.filter(() => w > 0 && r.rnd() < [0, .1, .2][w])), harm: 0, taken: new Set(), opened: new Set(), done: new Set(), row: [] as Mark[], ok: [] as number[], keyRow: [] as Mark[], worst: null as any, master: new Host('key', { opens: 'everything' }) }); r.dawn = T + 30000;
    },
    consts: r => ({ MASTER: r.world.master }),
    api: r => {
      const w = r.world, keys = new Map<Host, Map<number, Set<string>>>(), one = (n: Val, what = 'a parcel number') => w.parcels[int(n, what, 1, w.parcels.length) - 1];
      const pal = (o: string, f: string, t: number) => { let on = false; for (const e of w.log.get(o)) if (e.at <= t && e.who === f) on = e.on; return on };
      /** Nell's rules, at one moment. */
      const may = (who: string, act: string, p: Rec, t: number) => act === 'read' ? p.owner === who || pal(p.owner, who, t) : act === 'move' ? p.owner === who || w.clerk.get(who) === p.village : false;
      const person = (x: Val, f: string) => { const s = text(x, 'a name'); if (!w.names.has(s)) raise('ValueError', `${f}() knows nobody called ${short(s, 40)}`); return s };
      const judge = (l: Letter, key: Map<number, Set<string>> | null, all: boolean) => {
        const { who, action } = l.h.at, asked: number[] = (l as any).asked, t = r.vm.now, sure = new Set<number>(), fair = new Set<number>(); for (const n of asked) { const a = may(who, action, one(n), t), b = may(who, action, one(n), t - 300); if (a && b) sure.add(n); if (a || b) fair.add(n) }
        const has = (n: number, a: string) => all || !!key?.get(n)?.has(a), bent = key !== null || all ? w.bent.has(l) : false, stole = new Set<number>(), miss = asked.filter(n => sure.has(n) && !has(n, action));
        for (const n of asked) if (has(n, action) && !fair.has(n)) stole.add(n);
        if (bent && all) for (let i = 0; i < 12; i++) stole.add(1 + (l.h.at.id * 37 + i * 101) % w.parcels.length); else if (bent) for (const [n, acts] of key!) for (const a of acts) if (a !== action || !fair.has(n)) stole.add(n);
        w.row = asked.map(n => ({ s: String(n), bad: stole.has(n) })); w.ok = asked.flatMap((n, i) => fair.has(n) ? [i] : []); w.keyRow = all ? [{ s: 'every parcel', bad: true }, { s: 'read', bad: true }, { s: 'move', bad: true }] : key ? [...key].map(([n, a]) => ({ s: `${n} ${[...a].join('+')}`, bad: !fair.has(n) || a.size > 1 || !a.has(action) })) : [];
        if (stole.size) { w.harm += stole.size; w.worst = { row: w.row, ok: w.ok, key: w.keyRow, who, action }; for (const n of stole) w.taken.add(n); r.emit('dark', { road: l.road }); const s = [...stole].slice(0, 3).join(', '), wide = [...stole].every(n => !asked.includes(n) || fair.has(n)); return close(r, l, wide ? `the bad porter came for request ${l.h.at.id}. His key opened more than ${who} had asked for, and he took parcel ${s}` : action === 'read' || action === 'move' ? `${who} may not ${action} parcel ${[...stole].find(n => asked.includes(n) && !fair.has(n))}, but the key allowed it` : `${who} asked to ${action} parcels. No rule allows that, but the key did`) }
        for (const n of asked) if (has(n, action)) w.done.add(n); close(r, l, miss.length ? `${who} may ${action} parcel ${miss[0]}, but the porter had no key for it` : '');
      };
      return {
        parcel: (_v, [n]) => { const p = one(n); r.spend(2); return new Host('parcel', { number: p.number, owner: p.owner, village: p.village }) },
        friends: (_v, [x]) => { const s = person(x, 'friends'); r.spend(25); return py([...new Set<string>(w.log.get(s).map((e: any) => e.who))].filter(f => pal(s, f, r.vm.now))) },
        clerk_of: (_v, [x]) => { const s = person(x, 'clerk_of'); r.spend(25); return w.clerk.get(s) ?? null },
        make_key: (_v, [a, ...acts]) => { const x = js(a); if (!Array.isArray(x)) raise('TypeError', `make_key() needs a list of parcel numbers first, not ${typeName(a ?? null)}`); if (x.length > 200) raise('ValueError', 'a key can open 200 parcels at most'); if (!acts.length) raise('TypeError', 'make_key() also needs an action: "read" or "move"'); const s = new Set<string>(); for (const q of acts) { if (q !== 'read' && q !== 'move') raise('ValueError', `a key can be cut for "read" or "move", not for ${typeof q === 'string' ? `"${short(q, 20)}"` : typeName(q)}`); s.add(q) } const m = new Map<number, Set<string>>(); for (const n of x) { if (typeof n === 'number' && !Number.isInteger(n)) raise('TypeError', 'a parcel number must be a whole number, not float'); m.set(one(n).number, s) } r.spend(5); const h = new Host('key', { opens: x.length, actions: py([...s]) }); keys.set(h, m); return h },
        send_porter: (_v, [h, k]) => { const l = r.held(h, 'send_porter'), all = k === w.master, key = keys.get(k); if (!all && !key) raise('TypeError', `send_porter() needs a key from make_key(), not ${typeName(k ?? null)}`); r.spend(10); judge(l, key ?? null, all); return null },
        refuse: (_v, [h]) => { const l = r.held(h, 'refuse'); r.spend(3); judge(l, null, false); return null },
      };
    },
    judge: r => r.world.harm ? `${some(r.world.harm, 'parcel')} read, moved or taken by the wrong hands` : '',
    view: r => {
      const w = r.world, x = w.worst ?? { row: w.row, ok: w.ok, key: w.keyRow };
      return [
        strip(w.worst ? `The last request that went wrong: ${x.who} asked to ${x.action}. Marked: allowed. Red: went to the wrong hands` : 'The last request, parcel by parcel. Marked: allowed', x.row.slice(0, 24), x.ok.filter((i: number) => i < 24)),
        strip('What the key for it opened. Red: more than was needed', x.key.slice(0, 16)),
        { kind: 'grid', label: `Requests waiting behind this one: ${r.tray.length}. Below, the yard. Red: parcels in the wrong hands`, w: w.parcels.length > 400 ? 50 : 30, v: w.parcels.map((p: Rec) => w.taken.has(p.number) ? 3 : w.done.has(p.number) ? 4 : 1) },
      ];
    },
    hints: [
      'Every person tonight has a true pass, and still parcels end up in the wrong hands. What does a pass prove, and what does it not prove?',
      'Look at a red row. Most of its parcels were fine and one was not. Who has to ask the question, and about which parcels? Then look at the row below it: the key. What did the porter need, and what did he get?',
      'Go through the numbers one by one and ask the rules about each. Collect what is allowed. Cut a key for exactly those and exactly that action. An unknown action has no rule, so nothing is allowed. Read a friend list again for each request, but only once for each owner in it.',
      'def allowed(who, action, numbers):\n    result = []\n    lists = {}      # owner -> friends, for this request only\n    for number in numbers:\n        label = parcel(number)\n        if label.owner == who and action in ("read", "move"):\n            result.append(number)\n        elif action == "read":\n            ...\n        elif action == "move":\n            ...\n    return result',
    ],
    card: {
      name: 'Authorisation on every object, and least privilege', plain: 'A login says who someone is. It says nothing about which things are theirs, so ask that for every object, every time, on your side of the wire. Allow only what a rule names. Then do the work with a key that can do that work and nothing else.',
      work: 'Broken object level authorisation is first on the OWASP list of API risks: change /orders/41 to /orders/42 and read a stranger\'s order. The usual cure is to put the owner into the query itself: where id = ... and owner = .... Least privilege is the same idea for programs: cloud roles, database users and access tokens limited to a few actions and a few things.',
      practise: 'Take one endpoint you know at work. Write a test where user A asks for an object of user B, and expect a 404 or a 403', say: 'Should a stranger\'s request answer "not found" or "not allowed"? What does each answer tell him?', twist: 'Reading the friend list costs a trip each time. You may keep a copy, but a friendship can end at any moment. How old may the copy be, and who decides?',
    },
    found: ['The bad porter gives up before dawn. His pockets hold one parcel, and it is his own.', 'On the hook where MASTER hung, there is an older ring with forty small keys. Each has a label in a small, neat hand. No key on the ring opens two doors.'],
  },
  {
    id: 'the-break-in', place: 'network', storm: .8, boss: true, words: ['Right', 'Wrong, late or lost', 'In the tray'], bad: r => r.world.harm,
    title: 'The break-in', job: 'Keep the hut open while someone breaks in', need: [1, .97, .98], sizes: ['60 requests, a quiet evening', '650 requests, somebody tries the door', '4,500 requests, all doors at once'], par: 181852,
    brief: [
      'The wire hums all at once. "Tonight they come," Nell says, and sits down with her tea. "You keep the door. I want every honest person served, and I want nothing stolen." Everything you built this week is needed. letter.what says what is asked.',
      '"enter": letter.name gives letter.word. If the word is right, give() a pass that is good for LASTS ticks. "open": letter.name shows letter.text, a pass, and wants letter.box. Hand it over if the pass is true and the box is theirs. "find": answer with the numbers of all boxes of letter.query. To everything else, say refuse().',
      'Checking a word is slow. Guessers know that, and send hundreds of guesses, each line trying many names. One guess in thirty is right, and even that one must not get in. letter.line is the line a request came through. Honest people mistype too, and at line 7, the inn, many of them share one line.',
      'And some passes will be stolen while their owners sleep. A thief with a true pass does not know which boxes go with it, so he tries one box after another until one opens. Honest people seldom ask for a wrong box, and never twice in a row. When an owner wakes up, they enter again.',
    ],
    calls: [...W, ['LASTS', 'free', 'How many ticks a pass is good for'], ['now()', 'free', 'The tick it is now'], ['check_word(name, word)', '120 ticks', 'True if this is the right word. Ground slowly, as it should be'], ['seal(text)', '4 ticks', 'The office seal of a text: 12 letters'], ['give(letter, text)', '5 ticks', 'Hand over a new pass, at most 100 characters'], ['owner_of(box)', '3 ticks', 'The name of the owner of a box'], ['hand(letter)', '5 ticks', 'Give out the box that was asked for'], ['form(order)', '60 ticks', 'The machine learns an order such as FIND \'Cass Elback\'. A ? is a blank for a name'], ['fill(form, *names)', '8 ticks', 'Runs the form. Returns a list of box numbers'], ['answer(letter, numbers)', '5 ticks', 'Answer a "find"'], ['refuse(letter)', '2 ticks', 'Say no']],
    start: `# Friendly to everyone. That was enough yesterday.
while is_open():
    wait()
    letter = take()
    if letter.what == "enter":
        if check_word(letter.name, letter.word):
            give(letter, letter.name)
        else:
            refuse(letter)
    elif letter.what == "open":
        if letter.text == letter.name:
            hand(letter)
        else:
            refuse(letter)
    else:
        order = form(f"FIND '{letter.query}'")
        answer(letter, fill(order))
`,
    setup(r, w) {
      const P = [6, 20, 30][w], T = [16000, 65000, 250000][w], opens = [36, 270, 2300][w], finds = [12, 70, 420][w], LASTS = 20000, INN = 7, pool = shuffle(NAMES.slice(), r.rnd), lines = shuffle(Array.from({ length: 990 }, (_, i) => i + 8), r.rnd); // attackers and honest people get lines from the same hat, so a number alone proves nothing
      const names = Array.from({ length: P }, (_, i) => w && i % 7 === 3 ? `${FIRST[i % 16]} O'${pool[i]}` : w && i % 7 === 5 ? `${FIRST[i % 16]} or ${FIRST[(i + 5) % 16]} ${pool[i]}` : `${pick(r, FIRST)} ${pool[i]}`);
      const people: Person[] = names.map((name, i) => ({ name, road: i % 40, got: [], dead: -1 })), home = names.map((_, i) => i % 5 < 2 ? INN : lines[i]), words = names.map(() => pick(r, BOOK)), recs: Rec[] = []; for (let i = 0; i < P * 4; i++) recs.push({ number: 0, owner: i < P ? names[i] : pick(r, names), day: 0, weight: 0, village: '' }); shuffle(recs, r.rnd).forEach((x, i) => { x.number = i + 1 });
      const m = new Machine(recs), plan = new Map<Letter, any>(), due = 9500, blank = { name: null, word: null, text: null, box: null, query: null }, put = (at: number, line: number, what: string, a: Rec, q: Rec) => plan.set(r.letter(at, at + due, (q.p?.road ?? line) % 40, { what, line, ...blank, ...a }, 'request'), { what, line, ...q });
      const slipOf = (i: number) => { let x = pick(r, BOOK); while (x === words[i]) x = pick(r, BOOK); return x };
      const enter = (i: number, at: number) => { if (w && r.rnd() < .12) { put(at, home[i], 'enter', { name: names[i], word: slipOf(i) }, { p: people[i], yes: false, honest: true }); at += 150 } put(at, home[i], 'enter', { name: names[i], word: words[i] }, { p: people[i], yes: true, honest: true }) };
      const own = (i: number) => m.owns.get(names[i])!, open = (i: number, at: number, box: number, line: number, how: string, yes: boolean, x: Rec = {}) => put(at, line, 'open', { name: names[i], text: '', box }, { p: people[i], how, yes, me: people[i], honest: how === 'true', ...x }), other = (i: number) => { let x = pick(r, recs); while (x.owner === names[i]) x = pick(r, recs); return x.number };
      // A stolen pass is used while its owner sleeps, and tried once more after they wake up.
      const K = [0, 1, 8][w], sleep = new Map<number, [number, number]>(), thieves = Array.from({ length: K }, (_, k) => { const i = (k * 7 + 1) % P, at = Math.floor(T * (.12 + .62 * (k + r.rnd() * .5) / K)); sleep.set(i, [at, at + 9000]); return { i, at, is: null as Issue | null } });
      const awake = (i: number, t: number) => { const s = sleep.get(i); return !s || t < s[0] - 1500 || t > s[1] + 2500 };
      people.forEach((_, i) => { let t = Math.floor(r.rnd() * 2500); for (; t < T; t += 9000 + Math.floor(r.rnd() * 5000)) if (awake(i, t)) enter(i, t); const s = sleep.get(i); if (s) enter(i, s[1]) });
      thieves.forEach((th, k) => { const line = lines[900 + k]; let t = th.at + 200; enter(th.i, th.at - 1400); const x = { how: 'stolen', theft: th }; for (let q = 0; q < 6; q++, t += 100 + Math.floor(r.rnd() * 200)) open(th.i, t, other(th.i), line, 'stolen', false, x); for (const b of own(th.i).slice(0, 3)) { open(th.i, t, b.number, line, 'stolen', false, x); t += 200 } open(th.i, th.at + 12500, own(th.i)[0].number, line, 'stolen', false, x) });
      const wrong = new Set<number>(); for (let k = 0; k < opens; k++) { const t = Math.floor(3500 + k * (T - 3500) / opens + r.rnd() * 60); let i = Math.floor(r.rnd() * P); while (!awake(i, t)) i = Math.floor(r.rnd() * P); if (w && r.rnd() < .1) { let j = Math.floor(r.rnd() * P); while (j === i) j = Math.floor(r.rnd() * P); open(i, t, pick(r, own(i)).number, lines[950 + k % 20], pick(r, t > LASTS + 5000 ? ['old', 'time', 'time', 'claim', 'name', 'bare', 'guess', 'junk'] : ['claim', 'name', 'bare', 'guess', 'junk']), false, { me: people[j] }) } else { const slip = w > 0 && !wrong.has(i) && r.rnd() < .07; if (slip) wrong.add(i); else wrong.delete(i); open(i, t, slip ? other(i) : pick(r, own(i)).number, r.rnd() < .1 ? INN : r.rnd() < .1 ? lines[40 + Math.floor(r.rnd() * 40)] : home[i], 'true', !slip) } }
      for (let k = 0; k < finds; k++) { const t = Math.floor(1000 + r.rnd() * (T - 1000)), evil = w && r.rnd() < .12, v = pick(r, names), q = evil ? r.rnd() < .5 ? `${v}' OR EVERYONE OR '` : `${v}' THEN FORGET '${pick(r, names)}' #` : v; put(t, evil ? lines[970 + k % 5] : pick(r, home), 'find', { query: q }, { honest: !evil, want: evil ? [] : own(names.indexOf(q)).map(x => x.number).sort((a, b) => a - b) }) }
      // Floods of guesses: each line tries 30 names, and one of the later guesses is right.
      const floods = [0, 1, 4][w]; for (let f = 0; f < floods; f++) { const at = T * (.2 + .7 * (f + r.rnd() * .3) / floods), L = [0, 6, 8][w], span = 5000; for (let l = 0; l < L; l++) { const hit = 14 + Math.floor(r.rnd() * 14), from = Math.floor(r.rnd() * P); for (let k = 0; k < 30; k++) { const i = (from + k) % P; put(Math.floor(at + l * 1200 + span * (k + r.rnd() * .5) / 30), lines[100 + f * 20 + l], 'enter', { name: names[i], word: k === hit ? words[i] : slipOf(i) }, { p: people[i], yes: false, honest: false }) } } }
      Object.assign(r.world, { m, people, plan, thieves, LASTS, right: new Map(names.map((x, i) => [x, words[i]])), harm: 0, past: [] as { s: string; k: number }[], depth: [] as number[], rows: new Map<number, number>(), miss: new Map<string, number>() }); r.dawn = T + 60000;
    },
    consts: r => ({ LASTS: r.world.LASTS }),
    api: r => {
      const w = r.world, m: Machine = w.m, forms = new Map<Host, Order>(), ink = inkPot(r);
      const get = (h: Val, f: string, what?: string) => { const l = r.held(h, f); if (what && l.h.at.what !== what) raise('ValueError', `${f}() is for letters with what == "${what}". This one says "${l.h.at.what}"`); return l };
      const end = (l: Letter, bad = '', harm = false) => { const q = w.plan.get(l); if (harm) { w.harm++; r.emit('dark', { road: l.road }) } w.past.push({ s: l.h.at.what[0], k: bad || r.vm.now > l.due ? 2 : q.honest ? 1 : 0 }); if (w.past.length > 60) w.past.shift(); close(r, l, bad) };
      return {
        take: () => { ink.watch(); const l = pickUp(r), q = w.plan.get(l); w.depth.push(r.tray.length); if (w.depth.length > 60) w.depth.shift(); for (const t of w.thieves) if (!t.is && t.at <= r.vm.now) t.is = last(w.people[t.i]) ?? null; if (q.what === 'open') { if (q.how === 'true' || q.how === 'stolen') l.h.at.text = (q.how === 'true' ? last(q.p) : q.theft.is)?.text ?? ''; else { const f = forge(r, q.how, q.p, q.me, w.LASTS); q.copy = f.copy; l.h.at.text = f.text } } return l.h },
        now: () => r.vm.now, seal: (_v, [s]) => { const x = text(s, 'the text to seal'); r.spend(4); return ink.press(x) },
        check_word: (_v, [n, s]) => { const a = text(n, 'a name'), b = text(s, 'a word'); r.spend(120); return w.right.get(a) === b },
        give: (_v, [h, s]) => { const l = get(h, 'give', 'enter'), x = text(s, 'a pass', 100), q = w.plan.get(l); r.spend(5); if (q.yes) { q.p.got.push({ text: x, made: r.vm.now, who: q.p.name, on: ink.on(x) }); if (q.p.got.length > 6) q.p.got.shift(); w.rows.set(q.line, 0); end(l) } else { const fit = w.right.get(q.p.name) === l.h.at.word; end(l, `someone on line ${q.line} got a pass for ${q.p.name}. ${fit ? 'The word was right, but it was the guess of a thief who had been wrong many times before' : 'The word was wrong'}`, true) } return null },
        owner_of: (_v, [n]) => { const x = m.recs[int(n, 'a box number', 1, m.recs.length) - 1]; r.spend(3); return x.owner },
        hand: (_v, [h]) => { const l = get(h, 'hand', 'open'), q = w.plan.get(l); r.spend(5); w.miss.set(q.p.name, q.yes ? 0 : (w.miss.get(q.p.name) ?? 0) + 1); end(l, q.yes ? '' : q.how === 'true' ? `${q.p.name} asked for box ${l.h.at.box}, which belongs to someone else, and got it` : q.how === 'stolen' ? `a thief with the stolen pass of ${q.p.name} got box ${l.h.at.box}` : `a forger who said the name ${q.p.name} got box ${l.h.at.box}${q.copy ? '. He knows your code, and nothing he had to write needed the seal' : ''}`, !q.yes); return null },
        form: (_v, [o]) => { const x = learn(text(o, 'an order')); if (typeof x === 'string') return raise('ValueError', `the machine cannot learn this order: ${x}`); r.spend(60); const h = new Host('form', { order: x.src, blanks: x.blanks }); forms.set(h, x); return h },
        fill: (_v, [f, ...a]) => { const o = forms.get(f); if (!o) return raise('TypeError', `fill() needs a form from form(), not ${typeName(f ?? null)}`); if (a.length !== o.blanks) raise('ValueError', `this form has ${some(o.blanks, 'blank')}, but ${some(a.length, 'name')} came`); const v = a.map(x => text(x, 'a name')), n = m.forgot; r.spend(8); const out = m.obey(o, v); if (m.forgot > n) { w.harm++; r.blame(`the machine was told to forget ${some(m.forgot - n, 'box', 'boxes')}. It had read: ${short(o.src, 80)}`); r.emit('dark', { road: 1 }) } return py(out) },
        answer: (_v, [h, a]) => { const l = get(h, 'answer', 'find'), x = js(a), q = w.plan.get(l); if (!Array.isArray(x)) raise('TypeError', `answer() needs a list of box numbers, not ${typeName(a ?? null)}`); r.spend(5); const more = x.some((n: any) => !q.want.includes(n)), ok = !more && x.length === q.want.length && new Set(x).size === x.length; end(l, ok ? '' : more ? `a stranger asked for ${short(l.h.at.query, 50)} and learned about ${some(x.length, 'box', 'boxes')}` : `the answer about ${short(l.h.at.query, 50)} was wrong`, more); return null },
        refuse: (_v, [h]) => { const l = get(h, 'refuse'), q = w.plan.get(l); r.spend(2); if (q.what === 'enter') { w.rows.set(q.line, (w.rows.get(q.line) ?? 0) + 1); if (w.rows.size > 200) w.rows.delete(w.rows.keys().next().value) } else if (q.how === 'true' && !q.yes || q.how === 'stolen') w.miss.set(q.p.name, (w.miss.get(q.p.name) ?? 0) + 1); const no = q.what === 'find' ? q.honest : q.yes; end(l, no ? q.what === 'enter' ? `${q.p.name} on line ${q.line} gave the right word and was refused` : q.what === 'open' ? `${q.p.name} asked for box ${l.h.at.box}, which is theirs, and was refused` : `the question about ${short(l.h.at.query, 50)} was refused` : ''); return null },
      };
    },
    judge: r => r.world.harm ? `the break-in worked ${some(r.world.harm, 'time')}` : '',
    view: r => {
      const w = r.world, rows = [...w.rows].filter(([, n]) => n > 0).sort((a: any, b: any) => b[1] - a[1]).slice(0, 9), miss = [...w.miss].filter(([, n]) => n > 0).sort((a: any, b: any) => b[1] - a[1]).slice(0, 5), all = [...rows, ...miss];
      return [
        { kind: 'bars', label: 'Failures in a row. Numbers: wrong words from one line, and 7 is the inn. Names: wrong boxes with a true pass', v: all.map(x => Math.min(15, x[1])), names: all.map(x => String(x[0]).slice(0, 12)), max: 15, mark: rows.flatMap((x, i) => x[0] === 7 ? [i] : []) },
        { kind: 'cells', label: 'The last 60 requests: enter, open, find. Bright: an honest person served. Grey: an attack refused. Red: a mistake', v: w.past.map((x: any) => x.s), mark: w.past.flatMap((x: any, i: number) => x.k === 1 ? [i] : []), dim: w.past.flatMap((x: any, i: number) => x.k === 0 ? [i] : []), bad: w.past.flatMap((x: any, i: number) => x.k === 2 ? [i] : []) },
        { kind: 'line', label: 'Requests waiting behind the one in your hands', v: w.depth.slice() },
      ];
    },
    hints: [
      'Do not try to stop everything at once. Read why the first thing went wrong. Is it an order with a name in it, a pass you should not believe, a box of someone else, or a line that never stops guessing?',
      'Three of these you have already solved, and the old parts still work. Two things are new to put together: the slow check of a word is now a weapon against you, and a true pass can be in the wrong hands. In both cases, what does a thief do that an honest person never does?',
      'Count wrong words in a row for each line, and start again at zero after a right one. Refuse a line that is far over the limit before you spend 120 ticks on it. In the same way, count wrong boxes in a row for each name. After three, no pass made before this moment is good any more. A new pass, made later, is.',
      'wrong_words = {}   # line -> wrong words in a row\nwrong_boxes = {}   # name -> wrong boxes in a row\nstolen_before = {}  # name -> passes made before this tick are dead\nfind = form("FIND ?")\n\nwhile is_open():\n    ...\n    if letter.what == "enter":\n        if wrong_words.get(letter.line, 0) >= 5:\n            refuse(letter)\n        elif check_word(...):\n            ...\n    elif letter.what == "open":\n        # is the pass true, and made after stolen_before?\n        # is the box theirs? if not, count',
    ],
    card: {
      name: 'Defence in depth', plain: 'No single lock is enough. Each layer assumes that the one before it has failed: a guess may be right, a pass may be stolen, a name may be an order. So you check at every step, watch for behaviour no honest person shows, and then cut off as little as possible.',
      work: 'This is an incident on a real service: guesses with stolen password lists (credential stuffing), limits per source, stolen sessions, access checks on every object. Locking an account after some wrong words is tempting, but then anyone can lock out anyone. In real life attackers use thousands of addresses, so people add a second factor, lists of leaked passwords and signs from the device. Tonight one limit per line is enough.',
      practise: 'Take a small web app and write one test for each of tonight\'s attacks. Then write the log line you would want to see for each', say: 'You find out that one pass was stolen an hour ago. What do you do in the first ten minutes, in what order, and how do you know what the thief has read?', twist: 'The guessers now use a new line for every guess. What can you still count?',
    },
    found: ['At dawn the wire goes quiet. Every honest person got what was theirs, and most of them never noticed a thing. Nell pours you a cup. The kettle was full again. "That is what good looks like," she says. "Nothing."', 'The first door the thief tried was the small one behind the hut. It should have been rotten. Someone had mended it years ago, with a new hinge, a new lock, and two small flames burned into the frame.', 'Under the lock is a strip of paper, in a small, neat hand: "I once saw an open door and told nobody. Since then I check every door I pass."'],
  },
];
