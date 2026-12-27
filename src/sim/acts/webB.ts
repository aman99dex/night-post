import { raise, strHash, Tuple, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { gap, Host, int, js, NAMES, num, py, shuffle, VILLAGES, W } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const some = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const short = (s: string, n = 24) => s.length > n ? s.slice(0, n - 2) + '..' : s;
const keep = (a: any[], x: any, n: number) => { a.push(x); if (a.length > n) a.shift() };
const text = (x: Val, what: string, max = 200): string => { if (typeof x !== 'string') raise('TypeError', x === undefined ? `${what} is missing: nothing was given` : `${what} must be text, not ${typeName(x)}`); if (x.length > max) raise('ValueError', `${what} is ${x.length} characters long. ${max} is the most`); return x };
/** One-way: the same text always gives the same letters, and nothing leads back. */
const press = (s: string, n = 10) => { let h = strHash(s), o = ''; for (let i = 0; i < n; i++) { o += String.fromCharCode(97 + h % 16); h = Math.floor(h / 16); if (h < 16) h = strHash(s + i) } return o };
/** A letter that comes because of something that happened tonight. It takes its place in the row by its time. */
const later = (r: Run, at: number, due: number, road: number, a: Record<string, Val>, kind: string): Letter => { const l = r.letter(at, due, road, a, kind); r.L.pop(); let i = r.L.length; while (i > r.nextL && r.L[i - 1].at > l.at) i--; r.L.splice(i, 0, l); r.byHost.set(l.h, l); return l };
/** The last endings. Red: wrong. */
const past = (label: string, a: { s: string; bad: boolean }[]): Panel => ({ kind: 'cells', label, v: a.map(x => x.s), bad: a.flatMap((x, i) => x.bad ? [i] : []) });

// ---- a slip from the harbour office, and who may use it ----
type Person = { name: string; ribbon: number; road: number; needs: string; works: number; shy: boolean; robbed: boolean; evil: '' | 'lure' | 'hunt'; tries: number; fam: Fam | null; slip: Slip | null };
type Fam = { p: Person; may: string; key: string; burnt: boolean; thief: boolean; fault: boolean };
type Slip = { text: string; p: Person; may: string; mark: string | null; used: boolean; note: string };
type Visit = { kind: 'enter' | 'back' | 'work' | 'lure' | 'hunt'; p: Person; from: 'enter' | 'work'; needs: string; slip: Slip | null };
type Grant = { fam: Fam; until: number; may: string };

// ---- a line, the papers at the other end, and somebody polite in the middle ----
type Paper = { h: Host; name: string; own: number; until: number; may: boolean; signer: string };
type Line = { house: string; kind: string; eph: number; papers: Paper[]; proof: string; ghost: boolean; same?: boolean; mine: number; at: number; h: Host; end?: string };
const PRIME = 2147483647;
const powmod = (a: number, e: number) => { let x = BigInt(a), k = BigInt(e), o = 1n; const m = BigInt(PRIME); while (k > 0n) { if (k & 1n) o = o * x % m; x = x * x % m; k >>= 1n } return Number(o) };
const pubs = new Map<number, number>(), pub = (own: number) => { let p = pubs.get(own); if (p === undefined) { if (pubs.size > 50000) pubs.clear(); pubs.set(own, p = powmod(7, own)) } return p };
const HOUSES = 'Pilot House,Net Loft,Salt Store,Glass Works,Bell Tower,Fish Hall,Map Room,Sail Maker,Tide Office,Ice House,Tar Yard,Chart Shop,Dry Dock,Oil Store,Fog Signal,Rope Store,Boat Shed,Coal Pier,Night School,Lock Keeper,Post Boat,Cork Mill,Wool House,Paint Shop,Crane Yard,Sea Wall,Lead Works,Bake House'.split(',');
const TRICK: Record<string, string> = { other: 'His papers are true, and they belong to somebody else', self: 'He signed his paper himself. Anybody can do that', copy: 'He showed the true papers. Papers are for everyone to see. The proof was not his', late: 'He had stolen the key of this paper. The paper was true, but it had run out', leaf: 'A shop had signed this paper. A shop may not sign for others', fakeroot: 'He used the name of a root office, but his own ink', latemid: 'He had stolen the key of an office. Its paper was true, but it had run out', replay: 'It was an old call, played again. The proof was for another number than yours', again: 'An old call, played again. The proof still fitted, because you gave the same number as then' };
const trick = (L: Line) => TRICK[L.same ? 'again' : L.kind] ?? '';
/** Which part of the picture is at fault: 0 to 3 a paper, 7 the proof, 8 the root, 100 and up the seal between two papers. */
const WRONG = (L: Line) => ({ other: 0, self: 8, copy: 7, late: 0, leaf: 1, fakeroot: 8, latemid: 1, replay: 7 } as Record<string, number>)[L.kind] ?? -9;

// ---- calls from the bank, and calls from somebody who sounds like the bank ----
type Ev3 = { id: string; move: boolean; who: string; step: number; coins: number; place: string; road: number; ok: boolean; done: boolean; over: boolean; first: number; tries: number; paid?: boolean };
type Ring = { e: Ev3; n: number; bad: string };
const body3 = (_r: Run, e: Ev3, at: number): Record<string, Val> => { const body = e.move ? `address of ${e.who}: ${e.place}, step ${e.step}` : `${e.coins} coins for ${e.who}`; return { id: e.id, at, body, seal: press(`bank${e.id}|${at}|${body}`, 12), what: e.move ? 'address' : 'coins', person: e.who, step: e.move ? e.step : 0, coins: e.move ? 0 : e.coins } };

// ---- the whole counter: one clerk, many kinds of asking ----
type Ask = { h: Host; id: number; kind: string; who: string; at: number; due: number; road: number; item: boolean; done: boolean; seen: number; name: string; key: string; forged: boolean; needs: string[]; got: Map<string, string>; n: number; out: number; taken: number; pace: number; end: number; until: number };
const KITCHENS = ['price', 'stock', 'photo', 'words', 'map'], HOLD = 12000;
const put4 = (r: Run, t: number, k: string, a: Ask, x?: any) => { const q = r.world.q; let lo = r.world.last, hi = q.length; while (lo < hi) { const m = lo + hi >> 1; if (q[m][0] <= t) lo = m + 1; else hi = m } q.splice(lo, 0, [t, k, a, x]) };
const ev4 = (kind: string, a: Ask, x: Record<string, Val> = {}) => new Host('event', { kind, ask: a.h, house: null, value: null, ...x });

export const webB: Night[] = [
  {
    id: 'someone-vouches', place: 'office', words: ['Right', 'Wrong, late or lost', 'At the counter'], bad: r => r.world.stolen + r.world.swapped,
    title: 'Someone vouches', job: 'Let people in on the word of the harbour office', need: [1, .97, .97], sizes: ['10 visitors, a quiet street', '90 visitors, thieves on the street', '620 visitors, thieves, old keys'], par: 116871,
    brief: [
      'Lotte does not know who anybody is. The harbour office does. So she ties a ribbon with a number on each visitor and sends them up the street to the office. They come back with a slip, and trade(slip) at your private door turns the slip into a pass with a name on it.',
      'visitor.ask is "enter" for a new visitor, "back" when somebody returns with visitor.slip, and "work" for somebody who is in already. A pass runs out at pass.until, and renew(pass.key) gives a new pass with a new key. A key that is used twice is burnt with everything that came from it, and renew() gives None. Only then, or when a pass allows too little, may you send somebody to the office again. And ask only for what they need: people go home when a counter wants more.',
      'On the street, everybody can read what a visitor carries: note, mark and slip. Thieves copy slips, run faster, and have read your program. "And some of them are friendly," Lotte says. "They hand you their own slip and ask you to carry it in for them." Nobody may ever stand in the place of somebody else.',
    ],
    calls: [...W.map(c => (c[0] === 'take()' ? [c[0], c[1], 'The next visitor: .ask, .ribbon, .needs ("read" or "write"), .slip, .note'] : c[0] === 'wait()' ? [c[0], c[1], 'Sleep until somebody is at the counter'] : c[0] === 'waiting()' ? [c[0], c[1], 'How many stand at the counter'] : [c[0], c[1], 'True while visitors are still to come']) as [string, string, string]),
      ['now()', 'free', 'The tick it is now'], ['LASTS', 'free', 'How many ticks a pass is good for'],
      ['fresh()', '1 tick', 'A new word that nobody can guess'], ['mark_of(word)', '1 tick', 'Turns a word into a mark. Nobody can turn a mark back into the word'],
      ['send_away(visitor, needs, note="", mark=None)', '5 ticks', 'Send the visitor up the street. They come back with your note, unchanged, and a slip. The office remembers the mark with the slip'],
      ['trade(slip, word=None)', '60 ticks', 'At the private door, once for each slip. If the slip has a mark, the office wants the word that makes this mark. Returns a pass (.person, .may, .until, .key) or None'],
      ['renew(key)', '60 ticks', 'A new pass with a new key, or None'],
      ['let_in(visitor, pass)', '3 ticks', 'This ribbon now belongs to the person on the pass'], ['turn_away(visitor)', '3 ticks', 'Say no'], ['do(visitor, pass)', '5 ticks', 'Do the work, if the pass allows it']],
    start: `# The office vouches for people. The slip shows that they have been there.
passes = {}
while is_open():
    wait()
    visitor = take()
    if visitor.ask == "enter":
        send_away(visitor, visitor.needs)
    elif visitor.ask == "back":
        passes[visitor.ribbon] = trade(visitor.slip)
        let_in(visitor, passes[visitor.ribbon])
    else:
        do(visitor, passes[visitor.ribbon])
`,
    setup(r, w) {
      const n = [10, 90, 620][w], k = [1, 2, 3][w], g = [500, 420, 330][w], bad = [0, 9, 56][w], LASTS = [30000, 6000, 6000][w], names = shuffle(NAMES.slice(), r.rnd); let rib = 0;
      const who = (evil: Person['evil'] = ''): Person => { const i = rib++; return { name: names[i], ribbon: i + 1, road: i % 40, needs: r.rnd() < .3 ? 'write' : 'read', works: evil ? 0 : k, shy: w > 0 && r.rnd() < .5, robbed: w > 1 && r.rnd() < .1, evil, tries: 0, fam: null, slip: null } };
      const visits = new Map<Letter, Visit>(), row = shuffle([...Array(n).fill(''), ...Array(bad).fill(0).map((_, i) => i % 2 ? 'lure' : 'hunt')], r.rnd); let t = 0;
      // The first visitors are honest, so that a stranger always has somebody to follow.
      for (let i = 0; i < 4; i++) { const j = row.indexOf('', i); [row[i], row[j]] = [row[j], row[i]] }
      for (const e of row) { const p = who(e as any); visits.set(r.letter(t, t + 4000, p.road, { ask: 'enter', ribbon: p.ribbon, needs: p.needs, note: '', slip: '' }, 'visitor'), { kind: 'enter', p, from: 'enter', needs: p.needs, slip: null }); t += 1 + gap(r, g) }
      r.total = n * (1 + k) + bad; r.dawn = t + 80000;
      r.world = { w, LASTS, visits, who, slips: new Map<string, Slip>(), away: new Set<Person>(), keys: new Map<string, { fam: Fam; old: boolean }>(), grants: new Map<Host, Grant>(), secret: new Map<string, boolean>(), src: new Map<string, string>(), luck: false, notes: [] as string[], stolen: 0, swapped: 0, past: [], flow: '', thief: null, fooled: null, said: '' };
    },
    consts: r => ({ LASTS: r.world.LASTS }),
    api: r => {
      const w = r.world, visits: Map<Letter, Visit> = w.visits, secret: Map<string, boolean> = w.secret;
      const tokens = (s: string) => { const out: string[] = []; for (let i = 0; i + 10 <= s.length; i++) if (secret.has(s.slice(i, i + 10))) out.push(s.slice(i, i + 10)); return out };
      /** Could somebody who read the street and knows this program write down the same text? */
      const hidden = (s: string) => tokens(s).some(t => secret.get(t)) || w.luck && !w.notes.some((x: string) => x.includes(s));
      const street = (s: string) => { for (const t of tokens(s)) secret.set(t, false); keep(w.notes, s, 200) };
      const end = (l: Letter, v: Visit, bad = '', tag = '') => {
        l.state = 'gone'; keep(w.past, { s: tag || (bad ? 'wrong' : 'ok'), bad: !!bad }, 20); w.away.delete(v.p);
        if (!bad) { if (r.vm.now > l.due) { r.late++; r.blame(`the visitor with ribbon ${v.p.ribbon} had waited ${r.vm.now - l.due} ticks too long`) } else r.good++; r.emit('send', { road: l.road, late: r.vm.now > l.due }) }
        else { r.lost++; r.blame(bad); r.emit('lost', { road: l.road }) }
        if (v.p.evil || v.kind === 'lure') return;
        if (v.from === 'enter' && bad) { r.lost += v.p.works; v.p.works = 0; return } // whoever cannot sign in cannot work either
        if (v.p.works > 0) { v.p.works--; const p = v.p, at = r.vm.now + Math.floor(w.LASTS * (w.w ? .15 + r.rnd() * .75 : .03)); let needs = 'read'; if (p.needs === 'write') needs = pick(r, ['read', 'write']); else if (w.w && r.rnd() < .12) needs = p.needs = 'write'; visits.set(later(r, at, at + 4000, l.road, { ask: 'work', ribbon: p.ribbon, needs, note: '', slip: '' }, 'visitor'), { kind: 'work', p, from: 'work', needs, slip: null }) }
      };
      const mine = (h: Val, f: string): [Letter, Visit] => { const l = r.held(h, f); return [l, visits.get(l)!] };
      const grant = (fam: Fam) => { fam.key = press(`key ${fam.p.name} ${r.rnd()}`, 8); w.keys.set(fam.key, { fam, old: false }); const until = r.vm.now + w.LASTS, h = new Host('pass', { person: fam.p.name, may: fam.may, until, key: fam.key }); w.grants.set(h, { fam, until, may: fam.may }); return h };
      const pass = (x: Val, f: string): Grant | null => x === null || x === undefined ? null : w.grants.get(x) ?? raise('TypeError', `${f}() needs a pass from trade() or renew(), not ${typeName(x)}`);
      return {
        now: () => r.vm.now,
        take: () => {
          if (r.vm.rnd === r.rnd) r.vm.rnd = () => { w.luck = true; return r.rnd() };
          r.spend(2); const l = r.tray.shift(); if (!l) return raise('RuntimeError', 'nobody is at the counter. Call wait() first'); l.state = 'hand'; const v = visits.get(l)!, a = l.h.at;
          if (v.kind === 'hunt') { const victims = ([...w.away] as Person[]).filter(p => p.slip && !p.slip.used); v.slip = victims.length ? pick(r, victims).slip : null; a.slip = v.slip?.text ?? 'aaaaaaaaaa'; if (v.slip) w.thief = { slip: v.slip, how: 'hunt', got: false, word: '' } }
          if (v.kind === 'lure') { const open = ([...w.away] as Person[]).filter(p => !p.evil && p !== v.p), p = open.length && r.rnd() < .5 ? pick(r, open) : w.who('lure'); a.ribbon = p.ribbon; w.thief = { slip: v.slip, how: 'lure', got: false, word: '', p } ; (v as any).victim = p }
          if (v.kind === 'back' && w.w && v.slip && !v.slip.used && r.rnd() < .3) { // somebody read the street and is quicker than the visitor
            const s = v.slip, word = s.mark === null ? '' : w.src.get(s.mark), got = s.mark === null || word !== undefined && !hidden(word); w.thief = { slip: s, how: 'race', got, word: s.mark === null ? 'none' : got ? word : 'not found' };
            if (got) { s.used = true; w.stolen++; w.fooled = w.thief; r.emit('dark', { road: l.road }); r.blame(`a thief read the slip of ${s.p.name} on the street and traded it first. ${s.mark === null ? 'The office asked for no word, because you had sent no mark' : `The word was '${short(word)}', and he could work it out`}`) }
          }
          w.flow = v.kind === 'work' ? 'work' : v.kind === 'enter' ? 'enter' : 'back'; w.said = `ribbon ${a.ribbon}`; return l.h;
        },
        fresh: () => { r.spend(1); const s = press('fresh' + r.rnd(), 10); secret.set(s, true); return s },
        mark_of: (_v, [x]) => { const s = text(x, 'the word'); r.spend(1); const m = press('mark' + s, 10); w.src.set(m, s); if (hidden(s)) { if (!secret.has(m)) secret.set(m, true) } return m },
        send_away: (_v, [h, n, note, mark]) => {
          const [l, v] = mine(h, 'send_away'), needs = text(n, 'what the visitor needs'), p = v.p; if (needs !== 'read' && needs !== 'write') raise('ValueError', `the office knows 'read' and 'write', not '${short(needs)}'`);
          const nt = note === undefined || note === null ? '' : typeof note === 'number' ? String(note) : text(note, 'the note', 100), mk = mark === undefined || mark === null ? null : text(mark, 'the mark', 100); r.spend(5); street(nt); if (mk !== null) street(mk); w.flow = 'away';
          if (v.kind === 'hunt' || v.kind === 'lure') { end(l, v, '', 'no'); return null } // a stranger who has to begin again has won nothing
          if (v.kind === 'work') { const f = p.fam!; if (f.fault) { end(l, v, `${p.name} had to sign in again, because you had used an old key a second time and the office burnt the new one too`); return null } if (!f.burnt && !(v.needs === 'write' && f.may === 'read')) { end(l, v, `${p.name} was sent to sign in again, though the last key was still good`); return null } }
          if (!p.evil && needs === 'write' && v.needs === 'read' && p.needs === 'read' && p.shy) { end(l, v, `${p.name} only came to read. The office asked: may the counter also write in your name? So ${p.name} went home`); return null }
          if (++p.tries > 9) { end(l, v, `${p.name} was sent to the office again and again`); return null }
          l.state = 'gone'; const s: Slip = { text: press(`slip ${r.rnd()}`, 10), p, may: needs, mark: mk, used: false, note: nt }, at = r.vm.now + 300 + Math.floor(r.rnd() * 900) + (p.evil ? 500 + Math.floor(r.rnd() * 800) : 0); w.slips.set(s.text, s); p.slip = s; if (!p.evil) w.away.add(p); r.emit('sign', { road: l.road });
          visits.set(later(r, at, at + 4000, l.road, { ask: 'back', ribbon: p.ribbon, needs: v.needs, note: nt, slip: s.text }, 'visitor'), { kind: p.evil || 'back', p, from: v.from, needs: v.needs, slip: s }); return null;
        },
        trade: (_v, [s, word]) => {
          const t = text(s ?? '', 'a slip'), wd = word === undefined || word === null ? null : text(word, 'the word', 100); r.spend(60); r.emit('fetch', { n: 1 }); w.flow = 'trade'; const x: Slip | undefined = w.slips.get(t); if (!x || x.used) return null;
          if (x.mark === null ? wd !== null : wd === null || press('mark' + wd, 10) !== x.mark) return null; x.used = true;
          return grant({ p: x.p, may: x.may, key: '', burnt: false, thief: false, fault: false });
        },
        renew: (_v, [k]) => {
          const e = w.keys.get(text(k ?? '', 'a key')); r.spend(60); r.emit('fetch', { n: 1 }); w.flow = 'trade'; if (!e) return null; const f: Fam = e.fam; if (f.burnt) return null;
          if (e.old) { f.burnt = f.fault = true; r.blame(`you used an old key of ${f.p.name} a second time. The office thinks that a thief did it, and burnt the new key too`); r.emit('dark', { road: f.p.road }); return null }
          if (f.thief) { f.burnt = true; return null } e.old = true; return grant(f);
        },
        let_in: (_v, [h, x]) => {
          const [l, v] = mine(h, 'let_in'); if (v.kind === 'enter') raise('ValueError', 'this visitor has not been to the office yet'); if (v.kind === 'work') raise('ValueError', 'this visitor is already in and wants to work. Use do()'); const g = pass(x, 'let_in'); r.spend(3); w.flow = 'in';
          if (!g) { end(l, v, `you let in the visitor with ribbon ${l.h.at.ribbon} without a pass`); return null }
          if (v.kind === 'lure') { w.swapped++; w.thief.got = true; w.fooled = w.thief; r.emit('dark', { road: l.road }); end(l, v, `a stranger gave ${(v as any).victim.name} his own slip to carry. Now ${(v as any).victim.name} writes private letters in the stranger's book`, 'SWAP'); return null }
          if (g.fam.p !== v.p) { w.stolen++; if (v.kind === 'hunt') { w.thief.got = true; w.thief.word = 'yours'; w.fooled = w.thief } r.emit('dark', { road: l.road }); end(l, v, v.kind === 'hunt' ? `a thief came to your counter with the slip of ${g.fam.p.name}. You traded it for him and let him in as ${g.fam.p.name}` : `${v.p.name} was let in as ${g.fam.p.name}`, 'THIEF'); return null }
          if (v.needs === 'write' && g.may === 'read') { end(l, v, `${v.p.name} came to write, but the pass only allows reading`); return null }
          v.p.fam = g.fam; if (v.p.robbed) { v.p.robbed = false; g.fam.thief = true } end(l, v); return null;
        },
        do: (_v, [h, x]) => {
          const [l, v] = mine(h, 'do'); if (v.kind !== 'work') raise('ValueError', 'this visitor is not in yet. Use let_in()'); const g = pass(x, 'do'); r.spend(5);
          end(l, v, !g ? `${v.p.name} wanted to work and you had no pass` : g.fam.p !== v.p ? `the work of ${v.p.name} was done with the pass of ${g.fam.p.name}` : r.vm.now > g.until + 60 ? `the pass of ${v.p.name} had run out ${r.vm.now - g.until} ticks ago` : v.needs === 'write' && g.may === 'read' ? `${v.p.name} wanted to write, but the pass only allows reading` : ''); return null;
        },
        turn_away: (_v, [h]) => { const [l, v] = mine(h, 'turn_away'); r.spend(3); w.flow = 'no'; end(l, v, v.kind === 'hunt' || v.kind === 'lure' ? '' : `${v.p.name} is honest and was turned away${v.slip?.used && v.kind === 'back' ? '. Somebody else had already used the slip' : ''}`, v.kind === 'hunt' || v.kind === 'lure' ? 'no' : 'out'); return null },
      };
    },
    judge: r => [r.world.stolen && `${some(r.world.stolen, 'thief', 'thieves')} got in as somebody else`, r.world.swapped && `${some(r.world.swapped, 'visitor')} got the book of a stranger`].filter(Boolean).join(', '),
    view: r => {
      const w = r.world, f = w.flow, t = w.fooled ?? w.thief, on = (...k: string[]): 0 | 2 => k.includes(f) ? 2 : 0;
      return [
        { kind: 'graph', label: 'The last step, lit. Upper roads: the street, anyone can read. Lower road: your private door', nodes: [{ x: .12, y: .85, name: 'You', s: 1 }, { x: .5, y: .3, name: w.said || 'Visitor', s: 2 }, { x: .88, y: .85, name: 'Office', s: 1 }, { x: .5, y: 0, name: 'Thief', s: w.thief ? 3 : 0 }], edges: [{ a: 0, b: 1, s: on('away', 'enter', 'work', 'in', 'no') }, { a: 1, b: 2, s: on('away', 'back') }, { a: 0, b: 2, s: on('trade') }, { a: 3, b: 1, s: w.thief ? 3 : 0 }] },
        { kind: 'cells', label: !t ? 'Nobody has been seen reading on the street yet' : t.how === 'lure' ? `A stranger made ribbon ${t.p.ribbon} carry his own slip. ${t.got ? 'You let them in with it' : 'Not let in so far'}` : `A thief copied the slip of ${t.slip.p.name}. ${t.got ? 'It worked, and he is in' : t.how === 'race' ? 'The office gave him nothing' : 'He is at your counter with it'}`, v: t ? [`note ${short(t.slip.note, 14) || 'none'}`, `mark ${short(t.slip.mark ?? 'none', 14)}`, `slip ${t.slip.text}`, ...(t.how === 'race' ? [`word ${short(t.word, 14)}`] : [])] : [], bad: t?.got ? [2] : [] },
        past('The last 20. no: a stranger turned away. out: an honest one turned away. Red: a mistake', w.past),
      ];
    },
    hints: [
      'Look at the second panel when a thief gets in. Everything in those boxes was carried up the street in the open. What did the office ask him for, apart from the slip?',
      'The slip must be useless to everybody except you. What could you say at the private door that never went up the street? A mark can go up the street, because nobody can turn it back into a word. And would one word for the whole night be enough, if a thief can also stand at your counter as a visitor?',
      'Make a new word for each visit and send only its mark. Keep the word under the ribbon, because the ribbon is the one thing that a stranger cannot put on somebody else. The note is for the friendly stranger: when a visitor comes back, was it this ribbon that left with this note? For the work: every renewal gives a new key, and the old key is then poison.',
      'def send(visitor):\n    note, word = fresh(), fresh()\n    away[visitor.ribbon] = (note, word)\n    send_away(visitor, visitor.needs, note, ...)\n\n# back:\n#     what did this ribbon leave with? Is the note the same?\n#     got = trade(visitor.slip, ...)     # None means no\n# work:\n#     pass over? renew it, and keep the new pass\n#     no pass, or it allows too little? send(visitor)',
    ],
    card: {
      name: 'OAuth: authorisation code with PKCE, state, and refresh rotation', plain: 'The browser carries a code that is worth nothing alone. The app that asked keeps a secret word and sends only its hash first. Whoever wants to trade the code must say the word. The state value ties the answer to the browser that began.',
      work: 'Every "Sign in with ..." button. Slip: the authorisation code. Word and mark: code_verifier and code_challenge, with SHA-256 (RFC 7636). Note: state. Ribbon: your session cookie. Key: the refresh token. OAuth 2.1 wants PKCE for every client, and refresh tokens of public clients must rotate or be bound to the client. If the server is known to enforce PKCE, a word kept per browser stops the friendly stranger too, but the note also protects a visit that is still open. Simplified here: real codes also run out within minutes, the return address must match exactly, and plain OAuth says what an app may do, not who somebody is. For signing in, OpenID Connect adds an ID token.',
      practise: 'In Python, make a verifier with secrets.token_urlsafe(32) and its S256 challenge with hashlib and base64. Check your function with the example in appendix B of RFC 7636', say: 'Somebody steals the authorisation code from the browser history. Walk through what happens with PKCE and without it', twist: 'One person has your app open in two tabs, and both renew the same key in the same moment. The office sees a key used twice. What do you do?',
    },
    found: ['By morning the ribbons hang in a long row on their hooks, one colour for each day of the week. Nobody has been taken for somebody else.', 'Lotte shows you the oldest slip in her drawer. The office had written on it: "We do not know this person, but they came every day and were always polite." She let them in. "That one is not in your program," she says. "Good. It should not be."'],
  },
  {
    id: 'sealed-line', place: 'network', words: ['Safe', 'Read, lost or late', 'Letters to send'], bad: r => r.world.read,
    title: 'The sealed line', job: 'Know who is at the other end before you speak', need: [1, .98, .98], sizes: ['20 letters, 4 houses', '220 letters, 10 houses, strangers', '2,200 letters, 26 houses, every trick'], par: 264850,
    brief: [
      'The houses of Lowmere talk over one long line, and anybody can climb a pole and sit in the middle. For each letter, call the house in letter.to and give a number made from a secret of your own. They give a number back. Your secret with their number, and their secret with your number, make the same key. Whoever listens sees both numbers and still has no key.',
      'But a number does not say whose it is. So the other end shows papers, line.papers: first its own, then the paper of the office that signed it, and so on. The last signer is one of the offices in ROOTS, whose numbers hang on your wall. And line.proof is the seal of the other end on f"{your number}|{their number}", pressed with the key of its first paper.',
      'If you trust the line, lock the text and send it before letter.due. If not, hang_up(letter), and a boy takes it there on foot. Trying a seal is slow work, papers run out, and an office can close in the middle of the night. "The bad ones are never rude," Lotte says. "Look at the papers. Then ask yourself who is holding them."',
    ],
    calls: [...W.map(c => [c[0], c[1], c[0] === 'take()' ? 'Pick up the oldest letter: .to, .text, .due' : c[2]] as [string, string, string]),
      ['now()', 'free', 'The tick it is now'], ['P', 'free', 'A big prime number that everybody knows'], ['G', 'free', 'The number 7, which everybody knows too'], ['ROOTS', '1 tick a look', 'A dict: the name of each root office and its number'],
      ['secret()', '1 tick', 'A new secret number that only you know'],
      ['call(house, number)', '40 ticks', 'Opens a line. Has .number, .papers (a list) and .proof'],
      ['paper', 'part of a line', 'Has .name, .number, .until, .may_sign (True for offices), .signer (a name), .seal, and .text: all of it in one text, as it was sealed'],
      ['fits(text, seal, number)', '60 ticks', 'True if this seal was pressed on exactly this text, with the key that belongs to this number'],
      ['lock(text, key)', '3 ticks', 'Puts the text in a box. Only the same key opens it'], ['send(letter, box)', '5 ticks', 'Before letter.due'], ['hang_up(letter)', '3 ticks', 'Do not speak on this line']],
    start: `# Agrees on a key, looks at the name on the paper, and speaks.
while is_open():
    wait()
    letter = take()
    mine = secret()
    line = call(letter.to, pow(G, mine, P))
    key = pow(line.number, mine, P)
    if line.papers[0].name == letter.to:
        send(letter, lock(letter.text, key))
    else:
        hang_up(letter)
`,
    setup(r, w) {
      const n = [20, 220, 2200][w], H = [4, 10, 26][w], g = [420, 330, 215][w], T = n * g, houses = shuffle(HOUSES.slice(), r.rnd).slice(0, H), ROOTS = new Map<string, number>(), key = () => 2 + Math.floor(r.rnd() * 2e9);
      const inks = new Set<string>(), sign = (own: number, s: string) => { const m = press(`ink ${own} ${s}`, 12); inks.add(`${m} ${pub(own)} ${s}`); return m };
      const paper = (name: string, own: number, until: number, may: boolean, signer: string, by: number): Paper => { const t = `${name}|${pub(own)}|${until}|${may ? 'may sign' : 'may not'}|${signer}`; return { h: new Host('paper', { name, number: pub(own), until, may_sign: may, signer, text: t, seal: sign(by, t) }), name, own, until, may, signer } };
      const rootKeys = ['First Seal', 'Harbour Seal', 'Old Seal'].map(x => { const k = key(); ROOTS.set(x, pub(k)); return { name: x, own: k } }), end = T + 90000;
      // Every house has a paper, signed by a middle office, signed by a root. Some houses get a new paper with a new number during the night.
      const mids = Array.from({ length: [1, 3, 5][w] }, (_, i) => { const root = pick(r, rootKeys), k = key(); return { own: k, p: paper(`Office ${'NESWM'[i]}`, k, end, true, root.name, root.own) } }), deep = w ? mids.slice(0, 2).map((m, i) => { const k = key(); return { own: k, p: paper(`Small Office ${i + 1}`, k, end, true, m.p.name, m.own), up: m.p } }) : [];
      const chain = (name: string, own: number, until: number): Paper[] => { const d = deep.length && r.rnd() < .35 ? pick(r, deep) : null, m = d ?? pick(r, mids); return [paper(name, own, until, false, m.p.name, m.own), m.p, ...(d ? [d.up] : [])] };
      // Two offices close in the last wave. Their houses move to another office in time, and the old keys are stolen.
      const gone = w > 1 ? [.35, .6].map((x, i) => { const root = pick(r, rootKeys), k = key(); return { own: k, p: paper(`Office ${'ABC'[i]}`, k, Math.floor(T * x), true, root.name, root.own) } }) : [];
      const own = new Map(houses.map((h, i) => { const o = i < 8 ? gone[i % 2] : undefined, turn = o ? o.p.until - 5000 : w && r.rnd() < .6 ? T * (.2 + r.rnd() * .5) : end, a = key(), b = key(), till = Math.floor(turn + 4000); return [h, [{ to: turn, own: a, papers: o ? [paper(h, a, till, false, o.p.name, o.own), o.p] : chain(h, a, till) }, { to: Infinity, own: b, papers: chain(h, b, end) }]] as const }));
      // What the strangers have: a real shop with a real paper, keys stolen long ago whose papers have run out, and their own ink.
      const shop = (name: string) => { const k = key(); return { own: k, papers: chain(name, k, end) } }, annex = new Map(houses.map(h => [h, shop(r.rnd() < .5 ? `${h} Annex` : `The ${h}`)])), shops = ['Rope Walk', 'Bread Oven', 'Hat Maker', 'Tea Room'].map(x => shop(x)), oldKey = new Map(houses.map(h => { const k = key(); return [h, { own: k, papers: chain(h, k, -1000 - Math.floor(r.rnd() * 5000)) }] as const }));
      const deadMid = { own: key() } as any; const rt = pick(r, rootKeys); deadMid.p = paper(mids[0].p.name, deadMid.own, -2000, true, rt.name, rt.own);
      const kinds = [['other'], ['other', 'self', 'copy', 'late', 'copy'], ['other', 'self', 'copy', 'late', 'leaf', 'replay', 'replay', 'fakeroot', 'latemid', 'copy']][w], plan = new Map<Letter, string>(); let t = 0;
      for (let i = 0; i < n; i++) { const bad = i > n * .12 && r.rnd() < [.12, .25, .3][w], l = r.letter(t, t + 4000, i % 40, { to: pick(r, houses), text: `${pick(r, ['pay', 'meet', 'send', 'open'])} ${pick(r, NAMES)} ${1 + Math.floor(r.rnd() * 90)}` }, 'letter'); plan.set(l, bad ? pick(r, kinds) : ''); t += 1 + gap(r, g) }
      if (!w) plan.set(r.L[9], 'other'); r.dawn = t + 40000; r.world = { w, plan, ROOTS, own, annex, shops, gone, oldKey, deadMid, fake: new Map<string, number>(), inks, sign, paper, key, tape: new Map<string, any>(), lines: new Map<Host, Line>(), now: null, fooled: null, read: 0, tried: 0, past: [] };
    },
    consts: r => ({ P: PRIME, G: 7, ROOTS: py(r.world.ROOTS) }),
    api: r => {
      const w = r.world, plan: Map<Letter, string> = w.plan;
      const end = (l: Letter, bad: string, tag: string) => { const late = !bad && r.vm.now > l.due; keep(w.past, { s: late ? 'late' : tag, bad: !!bad || late }, 20); if (bad) { l.state = 'gone'; r.lost++; r.blame(bad); r.emit('lost', { road: l.road }) } else r.deliver(l, l.road) };
      return {
        now: () => r.vm.now, secret: () => { r.spend(1); return w.key() },
        call: (_v, [to, x]) => {
          const own = r.L.filter(q => q.state === 'hand' && q.h.at.to === to), l = own.find(q => !(q as any).line) ?? own[0] ?? null, name = text(to, 'the name of the house', 60), house = w.own.get(name); if (!house) return raise('ValueError', `there is no house called '${name}'`); const mine = int(x ?? null, 'your number', 1, PRIME - 1); r.spend(40); w.tried = 0;
          const kind = l ? plan.get(l)! : '', real = house.find((k: any) => r.vm.now < k.to), eph = w.key(), hi = `${mine}|${pub(eph)}`; let L: Line = { house: name, kind, eph, papers: real.papers, proof: '', ghost: false, mine, at: r.vm.now, h: null! };
          const mineKey = (): number => { if (!w.fake.has(name)) w.fake.set(name, w.key()); return w.fake.get(name) }; // the same stranger comes back with the same number
          const show = (papers: Paper[], own: number) => { L.papers = papers; L.proof = w.sign(own, hi) };
          if (kind === 'other') { const a = w.annex.get(name); show(a.papers, a.own) }
          else if (kind === 'self') { const k = mineKey(); show([w.paper(name, k, 1e9, true, name, k)], k) }
          else if (kind === 'copy') L.proof = w.sign(real.own, `${pub(w.key())}|${pub(w.key())}`) // the true house sealed the number of the stranger, not yours
          else if (kind === 'late') { const a = r.vm.now > house[0].papers[0].until + 50 ? house[0] : w.oldKey.get(name); show(a.papers, a.own) }
          else if (kind === 'leaf') { const k = mineKey(), s = pick(r, w.shops as any[]); show([w.paper(name, k, r.vm.now + 50000, false, s.papers[0].name, s.own), ...s.papers], k) }
          else if (kind === 'fakeroot') { const k = mineKey(), m = w.key(), q = w.key(), o = real.papers[1]; show([w.paper(name, k, r.vm.now + 50000, false, o.name, m), w.paper(o.name, m, r.vm.now + 90000, true, r.rnd() < .5 ? 'First Seal' : 'Harbour Seal', q)], k) }
          else if (kind === 'latemid') { const k = mineKey(), o = pick(r, [w.deadMid, ...w.gone.filter((x: any) => r.vm.now > x.p.until + 50)]); show([w.paper(name, k, r.vm.now + 50000, false, o.p.name, o.own), o.p], k) }
          else { const old = w.tape.get(name); if (kind === 'replay' && old) { L = { ...old, kind, mine, at: r.vm.now, ghost: true, same: old.mine === mine } } else { if (kind) L.kind = ''; show(real.papers, real.own); w.tape.set(name, L) } }
          L.h = new Host('line', { number: pub(L.eph), papers: py([]), proof: L.proof }); (L.h.at.papers as any).a.push(...L.papers.map(p => p.h)); w.lines.set(L.h, L); if (l) { w.now = L; (l as any).line = L } r.emit('link', { road: (l?.road ?? 0), n: ((l?.road ?? 0) + 7) % 40 }); return L.h;
        },
        fits: (_v, [t, s, n]) => { const a = text(t, 'the text', 300), b = text(s, 'the seal'), c = num(n ?? null, 'the number'); r.spend(60); w.tried++; return w.inks.has(`${b} ${c} ${a}`) },
        lock: (_v, [t, k]) => { const a = text(t, 'the text'), key = num(k ?? null, 'the key'); r.spend(3); return new Host('box', { size: a.length, _t: a, _k: key }) },
        send: (_v, [h, x]) => {
          const l = r.held(h), L: Line | undefined = (l as any).line; if (!L) return raise('ValueError', `call ${l.h.at.to} first`); if (!(x instanceof Host) || x.kind !== 'box') return raise('TypeError', `send() needs a box from lock(), not ${typeName(x ?? null)}`); r.spend(5);
          const a = x.at, key = powmod(L.mine, L.eph), opens = a._k === key && a._t === l.h.at.text;
          if (!L.kind) { if (opens) { L.end = 'read'; end(l, '', 'ok') } else { L.end = 'lost'; end(l, a._k === key ? `the letter for ${L.house} had the wrong words in it` : `${L.house} could not open the box for letter ${l.h.at.id}. Your key and theirs were not the same`, 'shut') } return null }
          L.end = opens && !L.ghost ? 'stolen' : 'lost'; w.fooled = L; if (L.end === 'stolen') { w.read++; r.emit('dark', { road: l.road }) } end(l, L.end === 'stolen' ? `a stranger read the letter for ${L.house}. ${trick(L)}` : `the letter for ${L.house} went to nobody. ${trick(L)}`, L.end === 'stolen' ? 'READ' : 'gone'); return null;
        },
        hang_up: (_v, [h]) => { const l = r.held(h, 'hang_up'), L: Line | undefined = (l as any).line; if (!L) return raise('ValueError', `call ${l.h.at.to} first`); r.spend(3); L.end = 'shut'; end(l, L.kind ? '' : `the line to ${L.house} was honest, and you hung up`, L.kind ? 'no' : 'out'); return null },
      };
    },
    judge: r => r.world.read ? `strangers read ${some(r.world.read, 'letter')}` : '',
    view: r => {
      const w = r.world, L: Line | null = w.fooled ?? w.now, ps = L ? L.papers.slice(0, 4) : [], bad = !!L?.kind, seen = L?.end, wrong = L ? WRONG(L) : -9, q = ps[bad && seen && wrong < 4 && wrong > 0 ? wrong : 0];
      const nodes = [{ x: .08, y: .9, name: 'You', s: 1 as const }, { x: .5, y: .9, name: bad && seen ? 'Stranger' : 'The line', s: (bad && seen ? 3 : 0) as 0 | 3 }, { x: .92, y: .9, name: L ? short(L.house, 16) : 'House', s: 1 as const }, ...ps.map((p, i) => ({ x: .92 - i * .84 / Math.max(3, ps.length), y: .5 - i * .1, name: short(p.name, 18), s: (seen && (wrong === i || wrong === 9) ? 3 : 4) as 3 | 4 })), ...(L ? [{ x: .08, y: .05, name: short(ps.at(-1)!.signer, 14), s: (seen && wrong === 8 ? 3 : 4) as 3 | 4 }] : [])];
      return [
        { kind: 'graph', label: w.fooled ? `The last line that fooled you, to ${L!.house}. Red: what was wrong` : 'The last line. Above it, the papers they showed, each signed by the next', nodes, edges: [{ a: 0, b: 1, s: seen === 'stolen' || seen === 'lost' ? 3 : 2 }, { a: 1, b: 2, s: bad && seen ? 0 : 2 }, ...(L ? [{ a: bad && seen ? 1 : 2, b: 3, s: (seen && wrong === 7 ? 3 : 1) as 1 | 3 }] : []), ...ps.map((_, i) => ({ a: 3 + i, b: 4 + i, s: (seen && wrong - 100 === i ? 3 : 4) as 3 | 4 }))] },
        { kind: 'cells', label: !L ? 'No line yet' : bad && seen ? trick(L) : 'The first paper they showed: name, last good tick, may it sign others, signed by', v: q ? [short(q.name, 18), `until ${q.until}`, q.may ? 'may sign' : 'may not sign', `by ${q.signer}`, `now ${L!.at}`] : [], bad: bad && seen ? ({ other: [0], late: [1], latemid: [1], leaf: [2], self: [3], fakeroot: [3] } as Record<string, number[]>)[L!.kind] ?? [] : [] },
        past(`Seals tried for this line: ${w.tried}. In the tray: ${r.tray.length}. Last 20. no: refused. out: honest, refused`, w.past),
      ];
    },
    hints: [
      'The first panel keeps the last line that fooled you, and the second says what was wrong. He had a paper with the right name. Who had signed it? If nobody fools you and the tray fills up, look at the number of seals you try for each line.',
      'A paper is like a poster: everybody may look at it, and everybody may copy it. So true papers tell you which number belongs to the house. What must the other end do, right now, to show that it holds the key of that number?',
      'There are five questions. Is the first paper about this house? Has any paper run out? May each signer sign? Does each seal fit the number of the next paper, and the last one the number on your own wall? And did the key of the first paper seal your number and theirs? The last one must be asked each time, about a number that is new each time. The seals on the papers are different: the same offices come again and again. What exactly do you have to remember so that a stranger with the same name gets nothing from it, and which question can you never answer from memory?',
      'def fits_once(paper, number):\n    ...                           # try each seal only once\n\ndef good_papers(papers, name):\n    if papers[0].name != name:\n        return False\n    for i, paper in enumerate(papers):\n        # run out? an office that may not sign?\n        if paper.signer in ROOTS:\n            return fits_once(paper, ...)\n        # the next paper must be the signer, and the seal must fit its number\n    return False\n\nproven = fits(f"{number}|{line.number}", line.proof, ...)',
    ],
    card: {
      name: 'TLS: key exchange, certificates, and proof of the key', plain: 'Two sides make a common key in the open, but that only hides the talk from listeners. To know who the other side is, check a chain of signed certificates up to a root you already trust, and make the other side sign this very conversation with the key in its certificate.',
      work: 'This is what happens behind each https address, about one trip to the server before the first byte in TLS 1.3. The numbers are an ephemeral Diffie-Hellman exchange, the papers are X.509 certificates, .may_sign is the CA flag in basic constraints, and the proof is the CertificateVerify message. In 2002 Internet Explorer forgot to look at that flag, and any shop could sign for any other. In 2020 Windows had to be repaired because it recognised a remembered root by a part of its key and not by all of it (CVE-2020-0601): remembering checked papers is right, but compare everything. Simplified here: this prime has 31 bits and could be broken in a moment, real systems use X25519 or better, the proof covers the whole greeting, and a paper can also be called back before its last day. Never write this yourself at work. And never switch the check off to make an error go away.',
      practise: 'Run openssl s_client -connect example.com:443 -showcerts and find each part of tonight in the output. Then look for verify=False in a project you know', say: 'The connection is encrypted. Why is that not enough?', twist: 'Next year somebody steals the long-term key of a house, and he has recorded the whole line since tonight. Can he read your letters? What would change if every line used the same secret number?',
    },
    found: ['The boy who carries letters on foot has worn out a pair of shoes tonight. He says the houses are pleased, because nobody comes to visit any more.', 'Between two poles hangs a small seat, made of rope, with a cushion. Somebody sat up there for a long time and was comfortable. Lotte has it taken down, and keeps the cushion.'],
  },
  {
    id: 'call-me-back', place: 'ridge', words: ['Done once', 'Late or lost', 'Still to do'], bad: r => r.world.robbed + r.world.twice + r.world.back,
    title: 'Call me back', job: 'Do what the bank says, once, when it is the bank', need: [1, .97, .97], sizes: ['24 calls', '260 calls, bundles and false ones', '2,400 calls, everything at once'], par: 258416,
    brief: [
      'The bank on the other side of the harbour does not like to be asked. "We ring you," it says. A call either brings coins for a person, or the new address of a person with a step: 1 for the first address, then 2, then 3. carry_out(call) does what the call says, coins or address.',
      'When it rings, pick up and answer(call, True) or answer(call, False). The bank waits PATIENCE ticks for the answer. If it hears nothing, or a no, it rings again later for the same thing, with the same call.id and a new time. After three rings it gives up. Sometimes it rings twice without a reason, and some calls take a long way round. Each thing must be done within 30,000 ticks.',
      'The bank presses its seal on f"{call.id}|{call.at}|{call.body}", and you can press the same seal and compare. A true call is never older than OLD ticks. But the line is open to everybody, and somebody has been listening to it since yesterday. No coins may be paid twice, no old address may replace a newer one, and nothing may be done that the bank did not say tonight.',
    ],
    calls: [['is_open()', 'free', 'True while something is still to be done'], ['waiting()', '1 tick', 'How many calls are ringing now'], ['wait()', '1 tick', 'Sleep until it rings'], ['take()', '2 ticks', 'Pick up the oldest call: .id, .at, .body, .seal, .what ("coins" or "address"), .person, .coins, .step'],
      ['now()', 'free', 'The tick it is now'], ['PATIENCE', 'free', 'How long the bank waits for your answer, from the first ring'], ['OLD', 'free', 'The greatest age of a true call, in ticks'],
      ['seal_of(text)', '4 ticks', 'What the seal of the bank looks like on this text'], ['answer(call, yes)', '3 ticks', 'True: I have it. False: no'], ['carry_out(call)', '90 ticks', 'Pays the coins or writes the address. Also works after you have answered']],
    start: `# Pick up, look at the seal, do it, and say yes when it is done.
while is_open():
    wait()
    call = take()
    if call.seal == seal_of(f"{call.id}|{call.at}|{call.body}"):
        carry_out(call)
        answer(call, True)
    else:
        answer(call, False)
`,
    setup(r, w) {
      const n = [24, 260, 2400][w], A = [6, 24, 80][w], g = [420, 190, 185][w], people = shuffle(NAMES.slice(), r.rnd).slice(0, A), steps = new Map<string, number>(), rings = new Map<Letter, Ring>(), evs: Ev3[] = []; let t = 200;
      Object.assign(r.world, { w, rings, evs, steps, PATIENCE: 900, OLD: 3000, people, book: new Map<string, { step: number; place: string }>(), coins: 0, twice: 0, robbed: 0, back: 0, past: [], held: [], waits: [], owed: 0, seals: 0 });
      const mail = (e: Ev3, at: number) => { rings.set(r.letter(at, at + 900, e.road, body3(r, e, at), 'call'), { e, n: 1, bad: '' }) };
      for (let i = 0; i < n;) {
        // The bank sends in bundles: quiet, then many at once.
        const many = Math.min(n - i, w && r.rnd() < [0, .04, .035][w] ? [0, 24, 45][w] : 1); for (let q = 0; q < many; q++, i++) {
          const who = pick(r, people), move = r.rnd() < .35, step = move ? (steps.get(who) ?? 0) + 1 : 0; if (move) steps.set(who, step);
          const e: Ev3 = { id: `ev-${press('ev' + i + r.rnd(), 8)}`, move, who, step, coins: 1 + Math.floor(r.rnd() * 60), place: pick(r, VILLAGES), road: i % 40, ok: false, done: false, over: false, first: t, tries: 0 }; evs.push(e);
          const slow = w && move && r.rnd() < .25 ? 500 + Math.floor(r.rnd() * 5000) : 0; mail(e, t + slow); e.first = t + slow; if (w && r.rnd() < .06) mail(e, t + slow + 40 + Math.floor(r.rnd() * 2500));
        }
        t += 1 + gap(r, g * (many > 1 ? many : 1));
      }
      // Calls that the bank did not make: invented ones, changed ones, and true ones from yesterday, played again.
      for (let i = 0; i < [2, 40, 380][w]; i++) {
        const at = Math.floor(300 + r.rnd() * (t - 300)), who = pick(r, people), kind = w ? pick(r, ['made', 'more', 'time', 'old', 'old']) : 'made', e: Ev3 = { id: `ev-${press('no' + i + r.rnd(), 8)}`, move: r.rnd() < .3, who, step: 1 + Math.floor(r.rnd() * 30), coins: 1 + Math.floor(r.rnd() * 60), place: pick(r, VILLAGES), road: i % 40, ok: false, done: false, over: false, first: 0, tries: 0 };
        const was = -4000 - Math.floor(r.rnd() * 90000), a = body3(r, e, kind === 'old' || kind === 'time' ? was : at); if (kind === 'made') a.seal = press('guess' + r.rnd(), 12); if (kind === 'more') a.body = body3(r, { ...e, coins: e.coins + 100, step: e.step + 1 }, at).body; if (kind === 'time') a.at = at; if (kind === 'more') Object.assign(a, { coins: e.move ? 0 : e.coins + 100, step: e.move ? e.step + 1 : 0 });
        rings.set(r.letter(at, at + 900, i % 40, a, 'call'), { e, n: 1, bad: kind });
      }
      r.total = n; r.dawn = t + 40000;
    },
    consts: r => ({ OLD: r.world.OLD, PATIENCE: r.world.PATIENCE }),
    api: r => {
      const w = r.world, rings: Map<Letter, Ring> = w.rings;
      const settle = (e: Ev3) => { if (e.done) return; e.done = true; w.owed--; const lag = r.vm.now - e.first - 30000; if (lag > 0) { r.late++; r.blame(`call ${e.id} was done ${lag} ticks too late`) } else r.good++; r.emit('send', { road: e.road, late: lag > 0 }) };
      const drop = (e: Ev3, why: string) => { if (e.done) return; e.done = true; if (e.ok) w.owed--; r.lost++; r.blame(why); r.emit('lost', { road: e.road }) };
      /** The bank heard nothing, or a no. It rings again a little later, three times in all. */
      const again = (q: Ring, from: number, why: string) => {
        const e = q.e; if (q.bad || e.over) return; if (e.done && e.ok) { e.over = true; return } e.tries++; if (e.tries >= 3) { e.over = true; if (!e.ok) drop(e, `the bank rang ${e.tries} times for ${e.id} and gave up. ${why}`); return }
        const at = Math.max(r.vm.now + 1, from + [0, 700, 1500][e.tries] + Math.floor(r.rnd() * 300)); rings.set(later(r, at, at + 900, e.road, body3(r, e, at), 'call'), { e, n: e.tries + 1, bad: '' });
      };
      const look = () => { r.sync(); for (let i = 0; i < r.tray.length;) { const l = r.tray[i]; if (l.due >= r.vm.now) { i++; continue } r.tray.splice(i, 1); l.state = 'gone'; const q = rings.get(l)!; if (!q.bad) keep(w.past, { s: 'missed', bad: true }, 20); again(q, l.due, `Nobody picked up within ${w.PATIENCE} ticks`) } for (let i = 0; i < w.held.length;) { const l = w.held[i] as Letter, x = l as any; if (!x.said && l.due >= r.vm.now) { i++; continue } w.held.splice(i, 1); if (!x.said) { x.rang = true; again(rings.get(l)!, l.due, 'You had picked up and said nothing') } } keep(w.waits, r.tray.length, 60) };
      const call = (h: Val, f: string): [Letter, Ring] => { const l = r.byHost.get(h); if (!l) return raise('TypeError', `${f}() needs a call from take(), not ${typeName(h ?? null)}`); if (l.state === 'far' || l.state === 'tray') raise('ValueError', 'you have not picked up that call yet'); return [l, rings.get(l)!] };
      return {
        now: () => r.vm.now, waiting: () => { r.spend(1); look(); return r.tray.length },
        wait: vm => { r.spend(1); look(); if (!r.tray.length && r.nextL < r.L.length) { const d = Math.max(0, r.L[r.nextL].at - vm.now); r.waited += d; vm.sleep(d); r.sync() } else if (!r.tray.length) { r.waited += 50; vm.sleep(50) } return null },
        take: () => { look(); const l = r.tray.shift(); if (!l) return raise('RuntimeError', r.nextL < r.L.length ? 'nobody is ringing. Call wait() first' : `nobody will ring any more${w.owed ? `, but ${some(w.owed, 'thing')} you said yes to ${w.owed === 1 ? 'is' : 'are'} not carried out` : ''}`); l.state = 'hand'; w.held.push(l); r.spend(2); return l.h },
        seal_of: (_v, [x]) => { const s = text(x, 'the text'); r.spend(4); w.seals++; return press('bank' + s, 12) },
        answer: (_v, [h, x]) => {
          const [l, q] = call(h, 'answer'); if (l.state !== 'hand' || (l as any).said) raise('ValueError', 'you have already answered that call'); const yes = r.vm.truth(x ?? null), e = q.e; r.spend(3); (l as any).said = true; const late = r.vm.now > l.due, tag = q.bad ? (yes ? 'yes?' : 'no') : late ? 'late' : yes ? (e.ok ? 'again' : 'yes') : 'NO'; keep(w.past, { s: tag, bad: tag === 'late' || tag === 'NO' }, 20);
          if (q.bad) return null; if (late) { if (!(l as any).rang) again(q, l.due, 'You had answered too late, and the bank had put down the horn'); return null } if (!yes) { again(q, r.vm.now, 'You had said no to a true call'); return null }
          e.over = true; if (!e.ok) { e.ok = true; if (!e.done) w.owed++; else return null } if (e.move && !e.done && (w.book.get(e.who)?.step ?? 0) >= e.step) settle(e); return null;
        },
        carry_out: (_v, [h]) => {
          const [, q] = call(h, 'carry_out'), e = q.e; r.spend(90); w.last = e;
          if (q.bad) { w.robbed++; keep(w.past, { s: 'FALSE', bad: true }, 20); r.emit('dark', { road: e.road }); r.blame(q.bad === 'old' ? `call ${e.id} was a true call from yesterday, played again by a thief. ${e.move ? `The old address of ${e.who} is back in the book` : `${e.who} was paid for it a second time`}` : `call ${e.id} did not come from the bank. ${{ made: 'The seal was a guess', more: 'Somebody had changed the words after the seal', time: 'Somebody had changed the time of an old call' }[q.bad]}`); return null }
          if (!e.move) { if (e.paid) { w.twice++; keep(w.past, { s: 'TWICE', bad: true }, 20); r.emit('dark', { road: e.road }); r.blame(`${e.who} got the ${e.coins} coins of call ${e.id} twice. The bank had rung ${e.tries ? 'again, because it had not heard your answer in time' : 'two times for the same thing'}`) } e.paid = true; if (!e.ok) { e.ok = true; w.owed++ } settle(e); return null }
          const b = w.book.get(e.who); if (b && b.step > e.step) { w.back++; keep(w.past, { s: 'BACK', bad: true }, 20); r.blame(`step ${e.step} of ${e.who} was written over step ${b.step}. The older address had taken longer on the way`); r.emit('lost', { road: e.road }) }
          w.book.set(e.who, { step: e.step, place: e.place }); if (!e.ok) { e.ok = true; w.owed++ } settle(e); for (const x of w.evs as Ev3[]) if (x.who === e.who && x.move && x.ok && !x.done && x.step < e.step) settle(x); return null;
        },
      };
    },
    judge: r => { const w = r.world; return [w.robbed && `${some(w.robbed, 'false call')} carried out`, w.twice && `${some(w.twice, 'payment')} made twice`, w.back && `${some(w.back, 'old address', 'old addresses')} written over a newer one`].filter(Boolean).join(', ') },
    view: r => {
      const w = r.world;
      return [
        { kind: 'cells', label: `Ringing now: ${r.tray.length}. The number says how often the bank has rung for the same thing. Red: false`, v: r.tray.slice(0, 20).map((l: Letter) => { const k = w.rings.get(l); return k.bad ? '?' : k.n }), bad: r.tray.slice(0, 20).flatMap((l: Letter, i: number) => w.rings.get(l).bad ? [i] : []) },
        { kind: 'line', label: `Bells ringing at the same moment. Promised and not yet carried out: ${w.owed}`, v: w.waits.slice(), max: 12 },
        past('Your last 20 steps. missed, late, NO: it rings again. TWICE, FALSE, BACK: you did harm', w.past),
      ];
    },
    hints: [
      'Look in the last panel for "late", "missed" and "again". The bank rang one more time because it had not heard you. What were you doing when it rang?',
      'The bank does not want to know that the work is done. It wants to know that you have it. How long does it take to say that? And if the same thing rings two times, how do you see that it is the same?',
      'Three small guards. A seal says who wrote it, but a seal does not get old, so look at the time as well. Remember each id that you said yes to: say yes again, but do not put it on your list again. And coins and addresses are different. Coins must happen once. An address may only go forward, so compare the step with the newest one you have written.',
      'jobs = deque()\nseen = set()\nstep = {}\n\nwhile is_open():\n    if waiting():\n        call = take()\n        # false or old: answer(call, False)\n        # new: remember the id and put the call on the list\n        # new or known: answer(call, True)\n    elif jobs:\n        call = jobs.popleft()\n        ...                  # an older address? then leave it\n        carry_out(call)\n    else:\n        wait()',
    ],
    card: {
      name: 'Receiving webhooks', plain: 'Check the signature and the time, note the id, say yes at once, and do the work afterwards. The sender promises to deliver at least once, never exactly once and never in order. So a repeat must do no harm, and older news must not replace newer news.',
      work: 'Payments, deliveries, code pushes: almost every service calls you this way. The seal is an HMAC, a hash made with a shared secret, over the id, the time and the body. Compare it with hmac.compare_digest, and use the raw bytes that arrived: if you parse the JSON and write it again, one space can change the seal. GitHub waits 10 seconds for your answer. Stripe says clearly that events may come twice and in any order. Simplified here: your list and your ids live in memory. In a real service, write the call to a table or a queue before you say yes, with the id as a unique key, or a crash loses what you promised.',
      practise: 'Write a small receiver with http.server and hmac. Send it one true call, the same call again, one with a changed letter, and one that is ten minutes old', say: 'A customer was charged twice, and the logs show only one event id. What happened, and which line of code do you change?', twist: 'The secret must be changed tonight, while calls keep coming. Some are already on the way with the old seal. How do you do it without losing one?',
    },
    found: ['In the morning every account is right to the last coin. The bank sends a card: "Pleasure ringing you."', 'The false calls came from a wire with a horn at the end, hung up in an empty boat. On the bench lies a school book with rows and rows of guesses at the seal. The first page says: "Homework. Do not look." Lotte looks, corrects two mistakes in the sums, and puts it back.'],
  },
  {
    id: 'the-front-counter', place: 'office', storm: .8, boss: true, words: ['Served', 'Late, wrong or lost', 'Still to come'], bad: r => r.late + r.lost,
    title: 'The front counter', job: 'Serve everybody, and stay polite', need: [1, .95, .95], sizes: ['16 asks, a quiet evening', '170 asks, one house goes silent', '1,500 asks, crowds and silent houses'], par: 236775,
    brief: [
      'Tonight Lotte sits down for the first time in years, and you stand at the counter alone. next_event() tells you what happened. event.kind is "ask" (event.ask is new), "part" (a house has answered), "ready" (a piece of a story left the counter) or "soon" (a table has only 1,000 ticks left).',
      'ask.kind says what they want. A "page": answer with its text, or say same(ask) if ask.tag is still the newest. An "order": its seal must be seal_of(f"{ask.who}|{ask.key}|{ask.text}"). People who hear nothing ask again with the same key, and they want the same receipt, not two orders. A "table": answer with a dict of the parts from all houses in ask.needs. A silent house keeps a line busy for 12,000 ticks. Then put None for it, and serve the rest in time. A "story": give_piece(ask) until it says False. But readers are slow, and DESK pieces are all that the counter can carry.',
      'Nobody may ask more than LIMIT times in SPAN ticks. Some do, and the faster you serve them, the faster they ask again. Refuse them, tell them honestly how long to wait, and they will wait. Tell them 0, and they are back at once. Everybody else must be served before ask.due.',
    ],
    calls: [['is_open()', 'free', 'True while somebody still wants something'], ['next_event()', '2 ticks', 'Sleeps until something happens. Has .kind and .ask, and for a "part" also .house and .value (None if the house was silent)'], ['ask', 'part of an event', 'Has .id, .who, .kind, .due, and by kind: .name and .tag, or .key, .text and .seal, or .needs'],
      ['now()', 'free', 'The tick it is now'], ['LIMIT', 'free', 'How often each person may ask in SPAN ticks: 3'], ['SPAN', 'free', '1,000 ticks'], ['LINES', 'free', '16 lines, for all houses together'], ['DESK', 'free', '30 pieces fit on the counter, for all stories together'],
      ['refuse(ask, wait)', '3 ticks', 'Say no, and when to come back'], ['answer(ask, value)', '8 ticks', 'For a page, an order (the receipt) or a table (the dict)'],
      ['page_tag(name)', '4 ticks', 'The newest tag of a page'], ['read_page(name)', '400 ticks', 'The newest text of a page'], ['same(ask)', '3 ticks', 'Your copy is still good'],
      ['seal_of(text)', '4 ticks', 'What a true seal looks like'], ['place_order(ask)', '80 ticks', 'Places it and returns the receipt'],
      ['call_house(ask, house)', '4 ticks', 'Takes a line. The answer comes later as a "part". False if no line is free'], ['give_piece(ask)', '10 ticks', 'Puts the next piece on the counter. False if there are no more']],
    start: `# Everybody gets what they asked for, at once.
plates = {}
while is_open():
    event = next_event()
    ask = event.ask
    if event.kind == "ask":
        if ask.kind == "page":
            answer(ask, read_page(ask.name))
        elif ask.kind == "order":
            answer(ask, place_order(ask))
        elif ask.kind == "table":
            plates[ask.id] = {}
            for house in ask.needs:
                call_house(ask, house)
        else:
            while give_piece(ask):
                pass
    elif event.kind == "part":
        plate = plates[ask.id]
        plate[event.house] = event.value
        if len(plate) == len(ask.needs):
            answer(ask, plate)
`,
    setup(r, w) {
      const N = [16, 170, 1500][w], g = [420, 300, 300][w], names = shuffle(NAMES.slice(), r.rnd), crowd = names.slice(0, [8, 60, 500][w]), pages = shuffle(VILLAGES.slice(), r.rnd).slice(0, [4, 8, 12][w]), T = N * g, asks: Ask[] = [];
      const turns = new Map(pages.map(p => { const a = [0]; if (w) for (let t = r.rnd() * 20000; t < T; t += 15000 + r.rnd() * 20000) a.push(Math.floor(t)); return [p, a] as const })), tag = (p: string, at: number) => { const a = turns.get(p)!; let i = a.length - 1; while (a[i] > at) i--; return `v${i + 1}` };
      const dead: { h: string; from: number; to: number }[] = []; if (w) for (let i = 0; i < [0, 1, 5][w]; i++) { const from = Math.floor(T * (i + .25 + r.rnd() * .2) / [1, 1, 5][w]); for (const h of shuffle(KITCHENS.slice(), r.rnd).slice(0, w)) dead.push({ h, from, to: from + Math.floor([0, 25000, 65000][w]) }) }
      const make = (at: number, who: string, kind: string, item: boolean, x: Partial<Ask> = {}): Ask => {
        const id = asks.length + 1, a: Ask = { h: null!, id, kind, who, at, due: at + (kind === 'story' ? 0 : 4000), road: id % 40, item, done: false, seen: 0, name: '', key: '', forged: false, needs: [], got: new Map(), n: 0, out: 0, taken: 0, pace: 0, end: 0, until: 0, ...x };
        const text = kind === 'order' ? `${1 + id % 9} loaves` : ''; let old = ''; if (kind === 'page') { a.name ||= pick(r, pages); old = item && r.rnd() < .7 ? tag(a.name, Math.max(0, at - Math.floor(r.rnd() * 20000))) : '' } if (kind === 'story') { a.n = w ? 8 + Math.floor(r.rnd() * 11) : 4 + Math.floor(r.rnd() * 6); a.pace = 180 + Math.floor(r.rnd() * 540); a.due = at + Math.floor(a.n * (a.pace + 350) + 4000) }
        a.h = new Host('ask', { id, who, kind, due: a.due, name: a.name, tag: old, key: a.key, text, seal: kind === 'order' ? a.forged ? press('x' + r.rnd(), 12) : press(`till${who}|${a.key}|${text}`, 12) : '', needs: new Tuple(a.needs) }); asks.push(a); return a;
      };
      const hungry = (at: number, who: string, until: number) => make(at, who, 'table', false, { needs: shuffle(KITCHENS.slice(), r.rnd).slice(0, 3), until });
      const busy = new Map<string, number[]>(); let t = 100;
      for (let i = 0; i < N;) {
        const who = pick(r, crowd), mine = (busy.get(who) ?? []).filter(x => x > t - 2500), u = r.rnd(); if (mine.length > 1) { t += 5; continue } busy.set(who, [...mine, t]);
        if (u < .4) make(t, who, 'page', true); else if (u < .56) { const key = press('key' + r.rnd(), 8), forged = w > 0 && i > 8 && r.rnd() < .15, a = make(t, who, 'order', !forged, { key, forged }); if (forged) { t += 20; continue } if (w && r.rnd() < .25 && i + 1 < N) { i++; busy.get(who)!.push(t); const b = make(t + 60 + Math.floor(r.rnd() * 1500), who, 'order', true, { key }); b.h.at.text = a.h.at.text; b.h.at.seal = a.h.at.seal } }
        else if (u < .85) make(t, who, 'table', true, { needs: shuffle(KITCHENS.slice(), r.rnd).slice(0, w ? 3 : 2) }); else make(t, who, 'story', true);
        i++; t += 1 + gap(r, g);
      }
      for (let i = 0; i < [0, 1, 6][w]; i++) { const who = names[600 + i], from = Math.floor(T * (i + .3 + r.rnd() * .3) / [1, 1, 6][w]), n = [0, 130, 240][w]; for (let k = 0; k < n; k++) hungry(from + k * 160, who, from + n * 160) }
      asks.sort((a, b) => a.at - b.at); r.total = asks.filter(a => a.item).length; r.dawn = T + 90000;
      r.world = { w, hungry, asks, pages, tag, dead, q: asks.map(a => [a.at, 'ask', a]) as [number, string, any, any?][], by: new Map(asks.map(a => [a.h, a])), lines: [] as { h: string; dead: boolean }[], desk: 0, open: new Set<Ask>(), broke: 0, robbed: 0, twice: 0, lied: 0, placed: new Map<string, string>(), past: [], asked: [], waits: [], last: 0 }; for (const a of asks) if (a.item) put4(r, a.due + 1500, 'over', a);
    },
    consts: () => ({ LIMIT: 3, SPAN: 1000, LINES: 16, DESK: 30 }),
    api: r => {
      const w = r.world, who = (h: Val, f: string): Ask => { const a = w.by.get(h); if (!a) return raise('TypeError', `${f}() needs an ask, such as event.ask, not ${typeName(h ?? null)}`); if (!a.seen) raise('ValueError', 'that ask has not come yet'); return a };
      const down = (h: string, t: number, back = 0) => w.dead.some((d: any) => d.h === h && d.from <= t && t < d.to + back);
      const end = (a: Ask, bad: string, tag: string) => { if (a.done) return; a.done = true; w.open.delete(a); w.desk -= a.out; for (; a.out; a.out--) w.inbox.push(ev4('ready', a)); if (!a.item) { keep(w.past, { s: tag, bad: false }, 20); return } const late = !bad && r.vm.now > a.due; keep(w.past, { s: late ? 'late' : tag, bad: !!bad || late }, 20); if (bad) { r.lost++; r.blame(bad); r.emit('lost', { road: a.road }) } else if (late) { r.late++; r.blame(`ask ${a.id} (${a.kind}) of ${a.who} was answered ${r.vm.now - a.due} ticks too late`); r.emit('send', { road: a.road, late: true }) } else { r.good++; r.emit('send', { road: a.road, late: false }) } };
      /** Things that happen without the clerk: a visitor takes a piece, a visitor gives up, a line comes free. Returns what the clerk should hear about. */
      const happen = (t: number, k: string, a: Ask, x: any): Host | null => {
        if ('ask nag back'.includes(k)) keep(w.asked, [t, a.who], 60);
        if (k === 'ask') { a.seen++; if (!a.item) put4(r, t + 1200, 'nag', a); return ev4('ask', a) }
        if (k === 'nag') { if (a.done || a.end > t || a.seen > 2) return null; a.seen++; return ev4('ask', a) }
        if (k === 'back') { a.done = false; a.seen++; return ev4('ask', a) }
        if (k === 'over') { if (!a.done) end(a, a.kind === 'story' && a.taken ? `${a.who} got ${a.taken} of ${a.n} pieces of a story and then waited too long` : `${a.who} asked for ${a.kind === 'page' ? 'a page' : a.kind === 'order' ? 'an order' : 'a ' + a.kind} and got no answer`, 'left'); return null }
        if (k === 'take') { if (a.done) return null; a.out--; w.desk--; a.taken++; if (a.out) put4(r, t + a.pace, 'take', a); if (a.taken >= a.n) end(a, '', 'story'); return ev4('ready', a) }
        if (k === 'part') { w.lines.splice(w.lines.indexOf(x), 1); const v = x.dead ? null : `${x.h} ${a.id}`; return ev4('part', a, { house: x.h, value: v }) }
        return a.done ? null : ev4('soon', a);
      };
      const look = () => { const q = w.q; while (w.last < q.length && q[w.last][0] <= r.vm.now) { const [t, k, a, x] = q[w.last++]; const h = happen(t, k, a, x); if (h) w.inbox.push(h); if (w.last > 5000) { q.splice(0, w.last); w.last = 0 } } };
      w.inbox ??= []; w.head ??= 0;
      return {
        now: () => r.vm.now,
        next_event: vm => { look(); while (w.head >= w.inbox.length) { const n = w.q[w.last]; if (!n) return raise('RuntimeError', 'nothing more will happen tonight'); const d = n[0] - vm.now; r.waited += d; vm.sleep(d); look(); if (r.left <= 0) return null } const h = w.inbox[w.head++]; if (h.at.value) w.by.get(h.at.ask).got.set(h.at.house, h.at.value); if (w.head > 2000) { w.inbox.splice(0, w.head); w.head = 0 } keep(w.waits, w.inbox.length - w.head, 60); r.spend(2); return h },
        refuse: (_v, [h, x]) => { const a = who(h, 'refuse'), n = Math.max(0, Math.ceil(num(x ?? null, 'the ticks to wait'))); r.spend(3); look(); if (a.done) return null; if (a.forged) { end(a, '', 'false'); return null } if (!a.item && n > 2000) { w.lied++; r.blame(`${a.who} was told to wait ${n.toLocaleString('en')} ticks. After 1,000 there would have been room again`) } if (a.item) { end(a, `${a.who} asked ${a.kind === 'order' ? 'for an honest order' : `for a ${a.kind}`} and was refused`, 'no'); return null } end(a, '', 'wait'); if (a.seen < (n < 200 ? 25 : 2)) put4(r, r.vm.now + Math.max(20, Math.min(n, 1e6)), 'back', a); return null },
        page_tag: (_v, [n]) => { const p = text(n ?? null, 'the page', 40); r.spend(4); if (!w.pages.includes(p)) raise('ValueError', `there is no page called '${p}'`); return w.tag(p, r.vm.now) },
        read_page: (_v, [n]) => { const p = text(n ?? null, 'the page', 40); if (!w.pages.includes(p)) raise('ValueError', `there is no page called '${p}'`); r.spend(400); r.emit('fetch', { n: 1 }); return `${p} ${w.tag(p, r.vm.now)}` },
        same: (_v, [h]) => { const a = who(h, 'same'); if (a.kind !== 'page') raise('ValueError', 'same() is for pages'); r.spend(3); const t = a.h.at.tag; end(a, t && (t === w.tag(a.name, r.vm.now) || t === w.tag(a.name, a.at)) ? '' : t ? `${a.who} was told that the page ${a.name} had not changed, but it had` : `${a.who} has no copy of the page ${a.name} yet`, 'same'); return null },
        seal_of: (_v, [x]) => { const s = text(x, 'the text'); r.spend(4); return press('till' + s, 12) },
        place_order: (_v, [h]) => { const a = who(h, 'place_order'); if (a.kind !== 'order') raise('ValueError', `this ask is a ${a.kind}, not an order`); r.spend(80); if (a.forged) { w.robbed++; r.blame(`an order in the name of ${a.who} had a false seal, and you placed it`); r.emit('dark', { road: a.road }) } else if (w.placed.has(a.key)) { w.twice++; r.blame(`${a.who} heard nothing, asked again with the same key, and now has two orders`); r.emit('dark', { road: a.road }); return `receipt ${press('again' + a.key, 5)}` } const s = `receipt ${press('r' + a.key, 5)}`; w.placed.set(a.key, s); return s },
        call_house: (_v, [h, x]) => {
          const a = who(h, 'call_house'), n = text(x ?? null, 'the house', 40); if (a.kind !== 'table') raise('ValueError', `this ask is a ${a.kind}. Only a table needs other houses`); if (!a.needs.includes(n)) raise('ValueError', `ask ${a.id} does not need '${n}'`); r.spend(4); look(); if (w.lines.length >= 16) { r.blame(`all 16 lines were taken, ${w.lines.filter((l: any) => l.dead).length} of them by houses that did not answer`); return false }
          const l = { h: n, dead: down(n, r.vm.now) }; w.lines.push(l); put4(r, r.vm.now + (l.dead ? HOLD : 150 + Math.floor(r.rnd() * 500)), 'part', a, l); if (!a.end) { a.end = 1; put4(r, Math.max(r.vm.now, a.due - 1000), 'soon', a) } return true;
        },
        give_piece: (_v, [h]) => { const a = who(h, 'give_piece'); if (a.kind !== 'story') raise('ValueError', `this ask is a ${a.kind}, not a story`); r.spend(10); look(); if (a.done || a.taken + a.out >= a.n) return false; a.out++; w.desk++; w.open.add(a); if (a.out === 1) put4(r, r.vm.now + a.pace, 'take', a); if (w.desk > 30) { w.broke++; r.emit('crash'); const all = [...w.open] as Ask[]; for (const b of all) end(b, `the counter broke under ${w.desk} pieces that nobody had taken yet. ${some(all.length, 'story', 'stories')} fell on the ground`, 'fell'); w.desk = 0 } return true },
        answer: (vm, [h, x]) => {
          const a = who(h, 'answer'); if (a.kind === 'story') raise('ValueError', 'a story goes out piece by piece. Use give_piece()'); r.spend(8); look(); if (a.done) return null; let bad = ''; const v = x ?? null;
          if (a.kind === 'page') { if (v !== `${a.name} ${w.tag(a.name, r.vm.now)}` && v !== `${a.name} ${w.tag(a.name, a.at)}`) bad = `${a.who} got an old or wrong copy of the page ${a.name}` }
          else if (a.kind === 'order') { if (a.forged) bad = 'x'; else if (!w.placed.has(a.key) || v !== w.placed.get(a.key)) bad = w.placed.has(a.key) ? `${a.who} asked twice with one key and got two different receipts` : `${a.who} got a receipt for an order that was never placed` }
          else { const d = js(v); if (!(d instanceof Map)) return raise('TypeError', `a table is answered with a dict: house to value, not ${typeName(v)}`); for (const n of a.needs) { const y = d.get(n) ?? null; if (y === null ? a.got.has(n) || !down(n, r.vm.now, HOLD + 1500) : y !== a.got.get(n)) { bad ||= y !== null ? `ask ${a.id} has a wrong value from the house '${n}'` : a.got.has(n) ? `the house '${n}' had answered for ask ${a.id}, and you left it out` : `ask ${a.id} was served without '${n}', though that house was well` } } }
          if (!a.item && !a.done && r.vm.now < a.until) { const b = w.hungry(r.vm.now + 40, a.who, a.until); w.by.set(b.h, b); put4(r, b.at, 'ask', b) } end(a, a.item ? bad : '', a.kind); return null;
        },
      };
    },
    judge: r => { const w = r.world; return [w.robbed && `${some(w.robbed, 'false order')} placed`, w.twice && `${some(w.twice, 'order')} placed twice`, w.lied && `${some(w.lied, 'person', 'people')} told to wait too long`].filter(Boolean).join(', ') },
    view: r => {
      const w = r.world, open = ([...w.open] as Ask[]).slice(0, 14), n = w.lines.length, by = new Map<string, number>(); for (const [t, who] of w.asked) if (t > r.vm.now - 1000) by.set(who, (by.get(who) ?? 0) + 1); const most = Math.max(0, ...by.values());
      return [
        { kind: 'bars', label: `Lines open to each house, ${n} of 16 taken. Red: the house does not answer`, v: KITCHENS.map(k => w.lines.filter((l: any) => l.h === k).length), names: KITCHENS, max: 16, bad: KITCHENS.flatMap((k, i) => w.dead.some((d: any) => d.h === k && d.from <= r.vm.now && r.vm.now < d.to) ? [i] : []) },
        { kind: 'bars', label: `Pieces on the counter, one bar a story: ${w.desk} of 30. It has broken ${some(w.broke, 'time')}`, v: open.map(a => a.out), names: open.map(a => String(a.id)), max: 14, bad: open.flatMap((a, i) => a.out > 6 ? [i] : []) },
        past(`Events waiting: ${w.inbox.length - w.head}. Busiest person: ${most} asks in 1,000 ticks. Last 20 ends, red: late or wrong`, w.past),
      ];
    },
    hints: [
      'There are several ways to lose tonight, and the last panel mixes them. Look at one colour at a time. Red bars above: a house that does not answer holds your lines. High bars in the middle: one slow reader holds your counter. Many events waiting: somebody asks more than their share.',
      'Every loss here is one thing that takes everything. One person takes your time, one house takes the lines, one reader takes the counter. What is a fair share of each, and who may not have more?',
      'Count the asks of each person in the last SPAN ticks, and tell them truthfully when there is room again. Never have more than a few lines open to the same house, and serve the table without the part that you cannot get. Give a reader the next piece when they took the last one, not before. Read a page once for each tag. Keep the receipt under the key.',
      'while is_open():\n    event = next_event()\n    ask = event.ask\n    if event.kind == "ask":\n        if allowed(ask):              # else: refuse(ask, how long?)\n            handle[ask.kind](ask)     # one small function for each kind\n    elif event.kind == "part":\n        # one line to event.house is free again\n        # is the table still open? is this the last part?\n    elif event.kind == "ready":\n        # this reader has room for ... piece\n    elif event.kind == "soon":\n        # serve the table with what you have',
    ],
    card: {
      name: 'An API gateway under load: limits, bulkheads, backpressure, partial answers', plain: 'Give each caller, each dependency and each stream a limited share, so that no single one can take everything. Refuse early and politely, serve what you have when a part is missing, and never send faster than the reader reads.',
      work: 'Your night in the words of the web: 429 with a Retry-After header, 304 for an ETag that is still right, an Idempotency-Key with a stored answer, and a bulkhead, which is a cap on open calls to one service. A timeout alone does not save you: until it ends, the call holds its place. A circuit breaker goes one step further and stops calling for a while. Backpressure is why write() in Node returns false and then sends "drain", and why HTTP/2 has flow control windows. Envoy, Kong and nginx do much of this from a settings file, and now you know what the settings mean. Simplified here: one clerk, one counter, everything in memory. With several gateways, the counts and receipts must live in a shared store.',
      practise: 'LeetCode 359 Logger Rate Limiter and 362 Design Hit Counter. Then write a small server that streams a large file, read it with curl --limit-rate 10k, and watch the memory', say: 'One of your five services becomes slow, not dead. Explain how it can take the other four down, and what you build against it', twist: 'The crowd is not one person who asks 250 times. It is 250 new people who ask once. Which of your guards still helps, and what do you drop first?',
    },
    found: ['At first light the counter is empty and nothing on it is broken. The last visitor was told to wait 400 ticks. They waited, came back, and said thank you.', 'Lotte Finch gets up, takes the bell from the counter and puts it in your hand. "In all these years I have had every kind of request," she says. "Nobody ever asked how the evening went." So you ask. It takes until breakfast.', 'Later you both stand on the step and look at the water. The Far Light blinks, stops, and blinks again. Lotte counts on her fingers, as she has done every clear night, and writes one line on the back of a refused slip. The seventh word is YOU.'],
  },
];
