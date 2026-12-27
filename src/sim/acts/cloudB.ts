import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { shuffle, py, js, int, num, Flt, Host } from '../kit.ts';

const pick = <T>(r: Run, a: readonly T[]): T => a[Math.floor(r.rnd() * a.length)];
const between = (r: Run, a: number, b: number) => a + Math.floor(r.rnd() * (b - a + 1));
/** Sleeps without counting the time as work. */
const rest = (r: Run, until: number) => { const d = Math.ceil(until) - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const keep = <T>(a: T[], x: T, n: number) => { a.push(x); if (a.length > n) a.shift() };
/** Things that will happen at a later tick, oldest first. */
const later = (w: any, t: number, f: () => void) => { const a: { t: number; f: () => void }[] = w.soon; let i = a.length; while (i && a[i - 1].t > t) i--; a.splice(i, 0, { t, f }) };
const catchUp = (r: Run) => { const a = r.world.soon; while (a.length && a[0].t <= r.vm.now) a.shift().f() };
/** Blames the line that made the mistake, also when the harm shows only later. */
const fault = (r: Run, why: string, line: number) => { r.firstBad ??= { why, line, at: r.vm.now } };
const real = (r: Run, h: Val, f: string, what: string): any => r.world.real.get(h) ?? raise('TypeError', `${f}() needs ${what}, not ${typeName(h ?? null)}`);

// ---- who may ----
type Line = { says: 'yes' | 'never'; does: string; thing: string; until: number | null; from: number; h: Host };
type Need = [string, string];
type Errand = { id: number; who: string; by: string | null; needs: Need[]; takes: number; left: number; thief: boolean; asks: number; end: number; robbed: boolean; h: Host; at: number; state: 'far' | 'gate' | 'hand' | 'away'; seen: number };
type Slip = { lines: Need[]; end: number; row: number[]; e: Errand };
const SHELVES = ['letters/north', 'letters/northgate', 'letters/south', 'maps/coast', 'maps/hills', 'books/bills', 'books/wages', 'wind/today', 'wind/old', 'seeds/spring', 'vault/keys', 'vault/seals'], DOES = ['read', 'write', 'erase'], LOCKERS = 30;
const fits = (p: string, x: string) => p.endsWith('*') ? x.startsWith(p.slice(0, -1)) : p === x;
/** What the papers say at one moment. A 'never' that fits decides. */
const verdict = (lines: Line[], [does, thing]: Need, now: number) => { let until = 0, never: Line | null = null; for (const l of lines) if (l.from <= now && (l.until ?? Infinity) > now && fits(l.does, does) && fits(l.thing, thing)) { if (l.says === 'never') never ??= l; else until = Math.max(until, l.until ?? Infinity) } return { ok: !never && until > 0, until, never } };
/** A door that the slip opens and the errand does not need, or null. */
const extra = (slip: Need[], needs: Need[]): Need | null => { const mine = new Set(needs.map(n => n.join(' '))); for (const s of slip) { if (!s[0].endsWith('*') && !s[1].endsWith('*')) { if (!mine.has(s.join(' '))) return s; continue } for (let k = SHELVES.length - 1; k >= 0; k--) for (let i = 1; i <= LOCKERS; i++) for (const d of DOES) { const t = `${SHELVES[k]}/${i}`; if (fits(s[0], d) && fits(s[1], t) && !mine.has(d + ' ' + t)) return [d, t] } } return null };

// ---- which street ----
type Block = { start: number; bits: number };
type Road = Block & { end: number; way: string; from: number; to: number; h: Host };
type Parcel = { id: number; sender: number; to: number; door: number; back: number; at: number; h: Host; state: 'far' | 'hand' | 'gone'; seen: number; chain: number; kind: string };
const dots = (n: number) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
const size = (bits: number) => 2 ** (32 - bits);
const cutTo = (n: number, bits: number) => Math.floor(n / size(bits)) * size(bits);
const inside = (n: number, b: Block) => cutTo(n, b.bits) === b.start;
const block = (kind: string, start: number, bits: number, more: Record<string, Val> = {}) => new Host(kind, { name: `${dots(start)}/${bits}`, start, bits, ...more });
const at4 = (a: number, b: number, c: number, d: number) => ((a * 256 + b) * 256 + c) * 256 + d;
const TROUBLE = ['stranger got in', 'stranger at a shelf', 'answer turned away', 'guest turned away', 'wrong street', 'too late'];

// ---- one tells many ----
type Duty = { news: any; s: 0 | 1 | 2; due: number };
type Reader = { name: string; deal: 'all' | 'newest'; wants: string[]; pace: number; busy: number[]; off: [number, number][]; gone: number; cut: number; sure: number; basket: Host[]; duty: Duty[]; h: Host; col: number[] };

// ---- two coasts ----
const COASTS = ['east', 'west'];

export const cloudB: Night[] = [
  {
    id: 'who-may', place: 'yard', words: ['Right', 'Wrong or robbed', 'Still open'], bad: r => r.late + r.lost,
    title: 'Who may', job: 'Give every worker a slip for the lockers', need: [1, .97, .97], sizes: ['12 errands, honest hands', '150 errands, some slips are copied', '1,200 errands, and people come and go'], par: 72788,
    brief: [
      'The lockers of the balloon yard hold letters, maps, wages and keys. A worker who needs some of them comes to your gate with an errand, or sends a porter. A porter may open nearly every locker. Then ask.sent_by is the name of the person who wants the things. You write a slip: what it opens, and for how many ticks. The lockers read only the slip. They do not know who is holding it.',
      'What a worker may do is written on papers. "Forty people have pinned something on this wall," says Anselm Grey. "No two of them asked each other first." So sometimes two papers fit the same locker and do not agree. Without a yes, nothing is allowed. A paper with a tick in .until counts only before that tick, and a slip may not work longer than the paper it stands on. If one of the needs is not allowed, refuse the whole errand.',
      'Some slips are copied on the way. The thief looks for lockers that the errand had no use for, or waits until the worker has gone home. A slip cannot be called back. A worker whose slip ran out too early comes back for the rest.',
    ],
    calls: [
      ['is_open()', 'free', 'True while errands are still open'],
      ['next_ask()', '2 ticks', 'Sleep until a worker is at the gate. ask.worker is a name, ask.sent_by is another name or None, ask.needs is a tuple of pairs such as ("read", "maps/coast/7"), ask.takes is how many ticks the worker thinks it will take'],
      ['papers(person)', '2 ticks', 'A list of all papers about this person today. Each has .says ("yes" or "never"), .does, .thing and .until (a tick, or None). A star at the end stands for anything: "maps/*"'],
      ['give(ask, slip, ticks)', '10 ticks', 'Hand out a slip that works for this many ticks. slip is a list of pairs (does, thing). Stars are allowed here too'],
      ['refuse(ask)', '10 ticks', 'Send the worker away'],
      ['clock()', 'free', 'The tick it is now'],
    ],
    start: `def fits(pattern, text):
    if pattern.endswith('*'):
        return text.startswith(pattern[:-1])
    return pattern == text

def may(worker, does, thing):
    for paper in papers(worker):
        if fits(paper.does, does) and fits(paper.thing, thing):
            return paper.says == 'yes'    # the first paper that fits
    return False

while is_open():
    ask = next_ask()
    if all(may(ask.worker, does, thing) for does, thing in ask.needs):
        # opens everything, so nobody has to come back
        give(ask, [('*', '*')], 100000)
    else:
        refuse(ask)
`,
    setup(r, w) {
      const n = [12, 150, 1200][w], step = [1200, 300, 180][w], P = [4, 10, 20][w], T = n * step;
      const names = shuffle('Abel Brina Cato Dora Emil Fenja Gus Hilda Ivo Jette Knut Lena Milo Nora Otto Petra Quint Rosa Sven Tilda Ulf Vera Wim Ylva'.split(' '), r.rnd), porters = names.splice(P).slice(0, [1, 2, 4][w]);
      const line = (says: 'yes' | 'never', does: string, thing: string, until: number | null = null, from = -1): Line => ({ says, does, thing, until, from, h: new Host('paper', { says, does, thing, until }) });
      const papers = new Map<string, Line[]>(), s = new Map<string, any>(), locker = () => between(r, 1, LOCKERS), leaves = new Map(names.slice(0, [0, 2, 6][w]).map(x => [x, T * (.25 + r.rnd() * .4)]));
      for (const x of names) {
        const a = shuffle(SHELVES.slice(0, 10), r.rnd), k = { a, forb: locker(), one: locker(), key: locker(), old: T * (.05 + r.rnd() * .2) }; s.set(x, k);
        const yes = [line('yes', 'read', a[0] + '/*'), line('yes', '*', a[1] + '/*'), line('yes', 'write', a[2] + '/*'), line('yes', 'read', a[2] + '/*'), line('yes', '*', a[3] + '/*')], no = [line('never', 'erase', a[1] + '/*'), line('never', '*', `${a[3]}/${k.forb}`)];
        papers.set(x, w ? shuffle([...yes, ...no, line('never', '*', 'vault/*'), line('yes', 'read', `vault/keys/${k.key}`), line('never', 'write', a[4] + '/*'), line('yes', 'write', `${a[4]}/${k.one}`), line('yes', 'read', a[5] + '/*', Math.floor(k.old)), line('yes', 'read', a[6] + '/*'), line('never', '*', a[6] + '/*', Math.floor(T * .02))], r.rnd) : [...no, ...yes]);
        if (leaves.has(x)) papers.get(x)!.push(line('never', '*', '*', null, Math.floor(leaves.get(x)!)));
      }
      for (const x of porters) papers.set(x, shuffle([line('yes', 'read', '*'), line('yes', 'write', '*'), line('never', '*', 'vault/seals/*')], w ? r.rnd : () => .999));
      const kinds = w ? [['plain', .3], ['narrow', .11], ['wide', .13], ['old', .06], ['stale', .06], ['soon', .08], ['none', .04], ['sent', .22]] as const : [['plain', .6], ['narrow', .2], ['none', .1], ['sent', .1]] as const, errands: Errand[] = [], real = new Map();
      for (let i = 0; i < n; i++) {
        const t = Math.floor(i * step + r.rnd() * step * .8) + 40, me = pick(r, names), k = s.get(me), a = k.a, P = papers.get(me)!, takes = between(r, 1500, 7000); let u = r.rnd(), kind = 'plain'; for (const [q, p] of kinds) { if ((u -= p) < 0) { kind = q; break } }
        const plain = (): Need => { for (; ;) { const x: Need = pick(r, [['read', `${a[0]}/${locker()}`], [pick(r, ['read', 'write']), `${a[1]}/${locker()}`], [pick(r, ['read', 'write']), `${a[2]}/${locker()}`], [pick(r, DOES), `${a[3]}/${locker()}`]] as Need[]); if (x[1] !== `${a[3]}/${k.forb}`) return x } };
        const plainOf = (shelf: string, not: number) => { for (; ;) { const i = locker(); if (i !== not) return `${shelf}/${i}` } };
        const needs: Need[] = Array.from({ length: kind === 'plain' ? between(r, 1, 4) : between(r, 0, 2) }, plain);
        const trap: Need | null = kind === 'narrow' ? r.rnd() < .5 ? ['erase', `${a[1]}/${locker()}`] : [pick(r, DOES), `${a[3]}/${k.forb}`] : kind === 'wide' ? r.rnd() < .5 ? ['read', `vault/keys/${k.key}`] : ['write', `${a[4]}/${k.one}`] : kind === 'old' ? ['read', `${a[5]}/${locker()}`] : kind === 'stale' ? ['read', `${a[6]}/${locker()}`] : kind === 'soon' ? ['read', `${a[7]}/${locker()}`] : kind === 'none' ? [pick(r, DOES), `${a[8]}/${locker()}`] : null, by = kind === 'sent' ? me : null, who = by ? pick(r, porters) : me;
        // Sent by somebody: fine for both, or the porter may and the sender may not, or the other way round.
        if (by) { for (const x of needs) if (x[0] === 'erase') x[0] = 'read'; if (!needs.length) needs.push(['read', `${a[0]}/${locker()}`]); const v = w ? r.rnd() : 1; if (v < .38) needs.push(v < .13 ? ['read', `${a[3]}/${k.forb}`] : v < .26 ? ['read', `${a[8]}/${locker()}`] : ['write', `${a[0]}/${locker()}`]); else if (v < .7) needs.push(['erase', plainOf(a[3], k.forb)]) }
        if (trap) { needs.splice(between(r, 0, needs.length), 0, trap); if (kind === 'soon') P.splice(between(r, 0, P.length), 0, line('yes', 'read', trap[1], t + Math.floor(takes * (.35 + r.rnd() * .3)), t - 300)) }
        const uniq = needs.filter((x, i) => needs.findIndex(y => y.join() === x.join()) === i), e: Errand = { id: i + 1, who, by, needs: uniq, takes, left: takes * (w && r.rnd() < .15 ? 1.2 + r.rnd() * .6 : .55 + r.rnd() * .4), thief: w > 0 && r.rnd() < .28, asks: 0, end: 0, robbed: false, h: null!, at: t, state: 'far', seen: 0 }; errands.push(e);
      }
      r.total = n; r.dawn = T + 90000; r.world = { soon: [], gate: [] as Errand[], real, papers, slips: [] as Slip[], last: null, robs: [] as string[], errands, PAT: 4000 };
      for (const e of errands) later(r.world, e.at, () => arrive(r, e));
    },
    api: r => {
      const w = () => r.world, settle = (e: Errand, k: 'good' | 'late' | 'lost', why = '', line = 0, short = '') => { if (e.end) return; e.end = 1; r[k]++; const road = e.id % 40; if (k !== 'good') { fault(r, why, line || r.vm.blameLine()); keep(w().robs, short || 'too late: ' + e.who, 6) } r.emit(k === 'lost' ? 'lost' : 'send', { road, late: k === 'late' }) };
      const open = (h: Val, f: string): Errand => { const e: Errand = real(r, h, f, 'an ask from next_ask()'); if (e.h !== h || e.state !== 'hand') raise('ValueError', `errand ${e.id} is already answered`); return e };
      /** A porter needs both: a yes for the porter, and a yes for the person who sent them. */
      const rule = (e: Errand, x: Need, now: number) => { const v = [e.who, ...e.by ? [e.by] : []].map(q => ({ q, ...verdict(w().papers.get(q), x, now) })), no = v.find(y => !y.ok); return no ?? { ...v[0], until: Math.min(...v.map(y => y.until)) } };
      const truth = (e: Errand, now: number) => { for (const x of e.needs) { const v = rule(e, x, now); if (!v.ok) return { ok: false, x, v } } return { ok: true, x: e.needs[0], v: null as any } };
      const slow = (e: Errand) => { if (r.vm.now <= e.at + w().PAT) return false; settle(e, 'late', `${e.who} waited ${r.vm.now - e.at} ticks at the gate`); return true };
      return {
        is_open: () => r.left > 0, clock: vm => vm.now,
        next_ask: vm => {
          r.spend(2); for (; ;) { catchUp(r); if (r.left <= 0) return null; const e: Errand = w().gate.shift(); if (e) { e.state = 'hand'; e.seen = vm.now; w().last = e; return e.h } if (!w().soon.length) return raise('RuntimeError', 'no more workers will come tonight, but some asks that you took were never answered. Use give() or refuse() for each of them'); rest(r, w().soon[0].t) }
        },
        papers: (vm, [x]) => { const a = typeof x === 'string' ? w().papers.get(x) : undefined; if (!a) return raise(typeof x === 'string' ? 'ValueError' : 'TypeError', typeof x === 'string' ? `there are no papers about '${x.slice(0, 30)}'` : 'papers() needs a name, such as ask.worker'); r.spend(2); return new List(a.filter((l: Line) => l.from <= vm.now).map((l: Line) => l.h)) },
        refuse: (vm, [h]) => {
          const e = open(h, 'refuse'), was = truth(e, e.seen); r.spend(10); catchUp(r); e.state = 'away'; w().last = e; if (slow(e)) return null;
          if (was.ok && truth(e, vm.now).ok) settle(e, 'lost', `${e.who} was sent away, but every need was allowed: ${e.needs[0].join(' ')}`, 0, 'sent away: ' + e.who); else settle(e, 'good'); return null;
        },
        give: (vm, [h, x, t]) => {
          const e = open(h, 'give'), raw = js(x), ticks = Math.floor(num(t, 'the ticks')); if (!Array.isArray(raw)) raise('TypeError', 'give() needs a list of pairs, such as [("read", "maps/coast/7")]');
          const slip: Need[] = raw.map((p: any) => { if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'string' || typeof p[1] !== 'string') raise('TypeError', 'each part of a slip is a pair of texts, such as ("read", "maps/coast/7")'); if (p.some((q: string) => q.slice(0, -1).includes('*'))) raise('ValueError', `a star can only stand at the end, not in '${p.join(' ').slice(0, 40)}'`); if (!DOES.some(d => fits(p[0], d))) raise('ValueError', `nobody can '${p[0].slice(0, 20)}' a locker. A slip knows read, write, erase and *`); return p as Need });
          if (!slip.length) raise('ValueError', 'an empty slip opens nothing. Use refuse(ask) to send somebody away'); if (slip.length > 40) raise('ValueError', 'there is room for 40 pairs on a slip'); if (!(ticks > -1000)) raise('ValueError', `a slip cannot work for ${ticks} ticks`);
          const was = truth(e, e.seen); r.spend(10); catchUp(r); const now = vm.now, line = vm.blameLine(), end = now + Math.max(0, ticks), on = truth(e, now); e.state = 'away'; w().last = e;
          const has = (n: Need) => slip.some(p => fits(p[0], n[0]) && fits(p[1], n[1])), row = SHELVES.flatMap(s => DOES.map(d => { let c = 0; for (const p of slip) if (fits(p[0], d)) { if (p[1].endsWith('*') && (fits(p[1], s + '/') || p[1].startsWith(s + '/'))) return 3; if (p[1].startsWith(s + '/')) { if (!e.needs.some(n => n[0] === d && n[1] === p[1])) return 3; c = 4 } } return c }));
          keep(w().slips, { lines: slip, end, row, e } as Slip, 60); r.emit('light', { road: e.id % 40 }); if (slow(e)) return null;
          if (!on.ok && !was.ok) { const { x, v } = on; const what = `${e.who} got ${x.join(' ')}${e.by ? ` for ${e.by}` : ''}, but `, whose = e.by ? ` about ${v.q}` : ''; settle(e, 'lost', what + (v.never ? `a paper${whose} says never ${v.never.does} ${v.never.thing}` : `no paper${whose} says yes today`), line, `${v.never ? 'never' : 'no yes'}: ${x[1]}`); return null }
          const limit = Math.min(...e.needs.filter(has).map(n => { const v = rule(e, n, now); return v.ok ? v.until : Infinity })); if (end > limit + 150) { settle(e, 'lost', `the slip for ${e.who} works ${end - limit > 1e6 ? 'far' : end - limit + ' ticks'} longer than the paper that allows it`, line, 'outlived a paper: ' + e.who); return null }
          if (e.thief) { const y = extra(slip, e.needs), late = now + Math.max(1500, e.takes * 2.2) + r.rnd() * 3000; const rob = (at: number, n: Need, how: string) => { e.robbed = true; later(w(), at, () => { settle(e, 'lost', `a thief with a copy of ${e.who}'s slip ${how}: ${n.join(' ')}`, line, 'thief: ' + n[1]); r.emit('dark', { road: e.id % 40 }) }) }; if (y) rob(now + 300 + r.rnd() * 1200, y, 'opened a locker nobody had asked for'); else if (end > late) { const n = e.needs.find(has); if (n) rob(late, n, `came back ${Math.round(late - now)} ticks later`) } }
          // The worker walks from locker to locker.
          const m = e.needs.length; for (let i = 0; i < m; i++) { const T = now + e.left * (i + 1) / m, shut = !has(e.needs[i]); if (shut || T > end) { const back = shut ? T : Math.max(end, now + e.left * i / m); later(w(), back + 150, () => { if (e.end) return; if (++e.asks > 20) return settle(e, 'lost', shut ? `the slips for ${e.who} never opened ${e.needs[i]?.join(' ')}` : `${e.who} came back twenty times, because the slips ran out too early`, line, 'gave up: ' + e.who); e.left = Math.max(60, e.left - (back - now)); e.needs = e.needs.slice(i); e.takes = Math.ceil(e.left * 1.1); arrive(r, e) }); return null } }
          later(w(), now + e.left, () => { if (!e.robbed) settle(e, 'good') }); return null;
        },
      };
    },
    view: r => {
      const w = r.world, now = r.vm.now, on = w.slips.filter((s: Slip) => s.end > now && s.e.state === 'away').slice(-10), e: Errand | null = w.last, ps: [string, Line][] = e ? [e.who, ...e.by ? [e.by] : []].flatMap(q => w.papers.get(q).filter((l: Line) => l.from <= now && (l.until ?? Infinity) > now && e.needs.some(n => fits(l.does, n[0]) && fits(l.thing, n[1]))).map((l: Line) => [q, l])).slice(0, 8) : [];
      return [
        { kind: 'grid', label: 'Slips that work now, a row each. Columns: shelves. Blue: needed. Red: open for nothing', w: 36, v: on.length ? on.flatMap((s: Slip) => s.row) : Array(36).fill(0) },
        { kind: 'cells', label: e ? `${e.who}${e.by ? ` for ${e.by}` : ''}: ${e.needs[0].join(' ')}${e.needs.length > 1 ? ' and more' : ''}. The papers that fit. Red: never` : 'Nobody has asked yet', v: ps.map(([q, l]) => `${e!.by ? q + ': ' : ''}${l.says} ${l.does} ${l.thing}`), bad: ps.flatMap(([, l], i) => l.says === 'never' ? [i] : []) },
        { kind: 'cells', label: `What went wrong, newest last (${r.lost + r.late} so far)`, v: w.robs.slice(-6), bad: w.robs.slice(-6).map((_: string, i: number) => i) },
      ];
    },
    hints: [
      'In the first wave the strict papers happen to hang on top, and nobody steals. Later neither is true. Look at the second panel for an errand that went wrong. Two papers fit the same locker, and they do not say the same. The red rows in the first panel show how much of each slip was never needed.',
      'The papers hang there in no order, so the first one that fits means nothing. The most exact one means nothing either: somebody in a hurry can write a very exact yes. If you may never open something by mistake, which of the two words must win? Anselm says: "People who write yes are in a hurry. People who write never have seen something." And when a porter stands at the gate, whose papers did you read?',
      'Look at every paper that fits and still counts. One never is enough to refuse. No yes at all is also a refusal. A porter could fetch anything for anybody, so ask the same about the person in ask.sent_by: both must be allowed. Then write a slip with the needs themselves, without a star. It should work for as long as the errand takes, and end earlier if the yes ends earlier. If the slip runs out, the worker comes back, and you read the papers again.',
      'def allowed_until(person, does, thing):\n    until = None\n    for paper in papers(person):\n        # skip papers that are over, and papers that do not fit\n        if paper.says == \'never\':\n            return ...\n        until = ...    # the latest end of all the yes papers\n    return until\n\n# In the loop:\n#   people = the worker, and ask.sent_by if there is one\n#   ends = [... for person in people for does, thing in ask.needs]\n#   one of them is None?  refuse(ask)\n#   give(ask, ask.needs, min(ask.takes, ...))',
    ],
    card: {
      name: 'Least privilege: explicit deny, short-lived credentials, the confused deputy',
      plain: 'Collect all rules that fit. One "never" closes the door, whatever the others say, and without a "yes" it stays closed. Ask this about everybody the errand is for, not only about the one at the gate. Then hand out a key that opens only what this job needs, and only for as long as it takes.',
      work: 'AWS IAM decides like this: an explicit deny beats every allow, and no rule means no. Google Cloud and Azure add deny rules that work the same way. Short-lived keys come from services such as AWS STS, where a session policy can make a role smaller, never bigger. The wildcard in a policy is the usual reason why one stolen key becomes a big story. The porter has a real name too: a confused deputy, a strong program that does a favour for somebody who has no right to ask for it. Backup and export services are the classic case, so AWS lets such a role check for whom the call is made. Tonight a slip cannot be called back. Real clouds check the rules again on every request, so a new deny also stops keys that are already out. Signed tokens that nobody looks up behave like the slip.',
      practise: 'LeetCode 44 and 1233. At work: take one service, find out what it really used in the last 90 days, and compare that with what it is allowed to do',
      say: 'Your export service may read every bucket. A customer types the name of a bucket and gets the file. What can go wrong, whose rights do you check, and how long should the link to the file work?',
      twist: 'Some lockers now have their own papers on the door, written by the owner of the locker. Who wins if the worker\'s papers say nothing, but the door says yes?',
    },
    found: ['At dawn the thief is found asleep on a bench, with 200 copied slips in his coat. Each of them opens one locker, and each of them ended hours ago. He is fourteen, and he wanted to know if it could be done.', '"It could, until tonight," says Anselm. He writes the boy a slip for the front gate. It works from Monday to Friday.'],
  },
  {
    id: 'which-street', place: 'network', storm: .2, words: ['Right', 'Wrong or late', 'On the way'], bad: r => r.late + r.lost,
    title: 'Which street', job: 'Send every parcel down the right street', need: [1, .98, .98], sizes: ['24 parcels, 6 roads', '800 parcels, 80 roads', '4,000 parcels, 300 roads'], par: 87335,
    brief: [
      'Every box under the balloons has an address, and you stand where all the streets cross. An address is one whole number, written as 10.4.7.19 for the eye. A road is for a block of addresses: 10.4.0.0/16 means that the first 16 of the 32 bits must be the same. Many blocks lie inside bigger ones. "When two signs are both true," says Anselm, "the one that says more is the one somebody thought about."',
      'Parcels to addresses outside HOME may always leave. A parcel to a box at home may enter only if a line on that box\'s door list fits it: the sender is in the block, and parcel.door is the door. The boxes in SHELVES hold people\'s private papers. Nobody from outside HOME may start a talk with a shelf, whatever its door list says. Somebody always opens one to the whole world, to test something.',
      'People also answer each other. An answer to a parcel that you let through belongs to a talk and must pass, in both directions. It goes back to the door in parcel.back. A talk in which nothing passed for HUSH ticks is over, and somebody else may use its numbers. Deal with each parcel within 15,000 ticks. Sometimes the roads change.',
    ],
    calls: [
      ['is_open()', 'free', 'True while parcels are still coming or waiting'],
      ['next_parcel()', '2 ticks', 'Sleep until a parcel is here. It has .sender and .to (addresses), .door (the door it wants), .back (the door for the answer) and .text, for your eyes'],
      ['roads()', '2 ticks', 'A list of all roads today. Each has .start (an address), .bits, .way (where it leads) and .name, such as "10.4.0.0/16"'],
      ['map_number()', 'free', 'Goes up by one each time the roads change'],
      ['doors(address)', '2 ticks', 'The door list of a box at home. Each line has .start and .bits for the block of senders, .door, and .name'],
      ['pass_on(parcel, way)', '5 ticks', 'Send the parcel down a road, such as road.way'],
      ['turn_away(parcel)', '5 ticks', 'Do not let it in'],
      ['clock()', 'free', 'The tick it is now'],
      ['HOME', 'free', 'The block of all boxes at home. It has .start, .bits and .name'],
      ['SHELVES', 'free', 'The block of the shelves, inside HOME'],
      ['HUSH', 'free', 'After this many quiet ticks a talk is over'],
    ],
    start: `def inside(address, block):
    rest = 32 - block.bits
    return address >> rest == block.start >> rest

def may_enter(parcel):
    if not inside(parcel.to, HOME):
        return True
    for line in doors(parcel.to):
        if line.door == parcel.door and inside(parcel.sender, line):
            return True
    return False

def way_to(address):
    for road in roads():
        if inside(address, road):
            return road.way

while is_open():
    parcel = next_parcel()
    if may_enter(parcel):
        pass_on(parcel, way_to(parcel.to))
    else:
        turn_away(parcel)
`,
    setup(r, w) {
      const n = [24, 800, 4000][w], step = [700, 130, 110][w], R = [6, 80, 300][w], K = [2, 6, 14][w], B = [8, 50, 160][w], T = n * step, HUSH = 10000, HOME = { start: at4(10, 0, 0, 0), bits: 8 }, SHELF = { start: at4(10, 200, 0, 0), bits: 16 };
      const nets = shuffle(Array.from({ length: 60 }, (_, i) => i + 1), r.rnd).slice(0, K), ways = Array.from({ length: K + 6 }, (_, i) => `balloon ${i + 1}`), roads: Road[] = [], has = new Map<string, Road>();
      const add = (start: number, bits: number, way: string, from = -1) => { const s = cutTo(start, bits), k = s + '/' + bits, old = has.get(k); if (old) { if (from < 0) return; old.to = from } const x: Road = { start: s, bits, end: s + size(bits), way, from, to: Infinity, h: block('road', s, bits, { way }) }; has.set(k, x); roads.push(x) };
      const drop = (x: Road, t: number) => { x.to = t; has.delete(x.start + '/' + x.bits) };
      const boxes = Array.from({ length: B }, (_, i) => { const shelf = i % 4 === 3; return { shelf, a: shelf ? at4(10, 200, between(r, 0, 40), between(r, 1, 250)) : at4(10, pick(r, nets), between(r, 0, 60), between(r, 1, 250)) } }).filter((x, i, a) => a.findIndex(y => y.a === x.a) === i);
      const far = Array.from({ length: [6, 60, 260][w] }, () => at4(pick(r, [23, 52, 81, 104, 151, 188, 203]), between(r, 0, 255), between(r, 0, 255), between(r, 1, 250))), any = () => at4(pick(r, [23, 52, 81, 104, 151, 188, 203]), between(r, 0, 255), between(r, 0, 255), between(r, 1, 250));
      add(0, 0, 'sea gate'); add(HOME.start, 8, 'yard'); add(SHELF.start, 16, 'cellar'); nets.forEach((k, i) => add(at4(10, k, 0, 0), 16, ways[i]));
      if (w) for (let i = 0; roads.length < R; i++) { const home = r.rnd() < .7, a = r.rnd() < .75 ? home ? pick(r, boxes).a : pick(r, far) : home ? at4(10, pick(r, nets), between(r, 0, 255), between(r, 0, 255)) : any(); add(a, pick(r, home ? [20, 24, 24, 26, 28, 32] : [10, 12, 16, 20, 24]), home ? pick(r, ways) : pick(r, ['north line', 'south line', 'hill line', 'night ferry'])) }
      const lists = new Map<number, (Block & { door: number; h: Host })[]>(), open: number[] = [];
      boxes.forEach((b, i) => {
        const l = (start: number, bits: number, door: number) => ({ start, bits, door, h: block('line', start, bits, { door }) }), a = [l(HOME.start, 8, 22)];
        if (b.shelf) { a.push(l(at4(10, pick(r, nets), 0, 0), 16, 5432)); if (w && i % 8 === 3) { a.push(l(0, 0, 5432)); open.push(b.a) } } else if (i % 4 === 0) a.push(l(0, 0, 443), l(0, 0, 80)); else a.push(l(at4(10, pick(r, nets), 0, 0), 16, 8080), l(at4(203, 0, 0, 0), 8, 443)); lists.set(b.a, shuffle(a, r.rnd));
      });
      const changes: number[] = []; for (let c = 0, C = [0, 2, 10][w]; c < C; c++) { const t = Math.floor(T * (c + .6 + r.rnd() * .5) / (C + .5)); changes.push(t); for (const b of boxes) if (r.rnd() < .22) { const on = roads.filter(x => x.to === Infinity && x.bits > 16 && inside(b.a, x)).sort((x, y) => y.bits - x.bits)[0]; if (on && r.rnd() < .5) drop(on, t); else add(b.a, pick(r, [24, 28, 32]), pick(r, ways), t) } }
      if (w) shuffle(roads, r.rnd); else roads.sort((a, b) => b.bits - a.bits); // on the first night somebody still keeps the list tidy
      const P: Parcel[] = [], real = new Map(), high = () => between(r, 1024, 65535), door = (a: number) => lists.get(a)!, front = boxes.filter((_, i) => i % 4 === 0 && !boxes[i].shelf).map(b => b.a).filter(a => door(a).some(l => l.bits === 0)), shelves = boxes.filter(b => b.shelf).map(b => b.a), all = boxes.map(b => b.a);
      const put = (kind: string, t: number, sender: number, to: number, d: number, back: number, chain = 0) => { const p: Parcel = { id: P.length + 1, sender, to, door: d, back, at: Math.floor(t), state: 'far', seen: 0, chain, kind, h: new Host('parcel', { id: P.length + 1, sender, to, door: d, back, text: `${dots(sender)}:${back} to ${dots(to)}:${d}` }) }; P.push(p); real.set(p.h, p); return p };
      const first: Parcel[] = []; let count = 0; const old: { t: number; p: Parcel }[] = [];
      while (count < n) {
        const t = count * step + r.rnd() * step, late = old.length && old[0].t < t ? old.shift()!.p : null, u = r.rnd(), chain = w ? between(r, 1, 3) : 0; let p: Parcel;
        if (late) p = put('old talk', t, late.to, late.sender, late.back, late.door);
        else if (u < .27) p = put('out', t, pick(r, all), r.rnd() < .5 ? pick(r, far) : any(), pick(r, [443, 443, 80, 25]), high(), chain);
        else if (u < .47) p = put('in', t, r.rnd() < .4 ? pick(r, far) : any(), pick(r, front), pick(r, [443, 443, 80]), high(), chain);
        else if (u < .59) { const b = pick(r, boxes), l = pick(r, door(b.a).filter(l => inside(HOME.start, l) || inside(l.start, HOME))), s = boxes.filter(x => x.a !== b.a && inside(x.a, l)); p = s.length ? put('home', t, pick(r, s).a, b.a, l.door, high(), chain) : put('home', t, pick(r, all.filter(x => x !== b.a)), b.a, 22, high(), chain) }
        else if (!w || u < .69) p = put('stranger', t, any(), pick(r, all), pick(r, [22, 5432, 8080, 23]), high());
        else if (u < .8) p = put('stranger', t, any(), pick(r, all), high(), pick(r, [443, 80, high()]));
        else p = put('shelf', t, any(), open.length ? pick(r, open) : pick(r, shelves), 5432, high());
        first.push(p); count += 1 + p.chain; if (w && p.kind === 'out' && r.rnd() < .85 && t < T * .85) { old.push({ t: t + (p.chain * .55 + 1.3 + r.rnd()) * HUSH, p }); old.sort((a, b) => a.t - b.t) }
      }
      r.total = count; r.dawn = T + 60000 + 5 * HUSH; r.world = { soon: [], T, HUSH, HOME, SHELF, home: block('block', HOME.start, 8), shelf: block('block', SHELF.start, 16), roads, lists, real, tray: [] as Parcel[], talks: new Map<string, number>(), changes, first, oops: TROUBLE.map(() => 0), last: null, wait: [] as number[], tick: 0, step, make: put };
      for (const p of first) later(r.world, p.at, () => land(r, p));
      for (const t of changes) later(r.world, t, () => r.emit('link', { road: Math.floor(t) % 40, n: Math.floor(t / 7) % 40 }));
    },
    consts: r => ({ HOME: r.world.home, SHELVES: r.world.shelf, HUSH: r.world.HUSH }),
    api: r => {
      const w = () => r.world, best = (a: number, t: number): Road => { let b: Road | null = null; for (const x of w().roads) if (x.from <= t && x.to > t && a >= x.start && a < x.end && (!b || x.bits > b.bits)) b = x; return b! };
      const key = (p: Parcel) => `${p.to}:${p.door}<${p.sender}:${p.back}`, mirror = (p: Parcel) => `${p.sender}:${p.back}<${p.to}:${p.door}`;
      const fresh = (p: Parcel) => { const t = w().talks.get(key(p)); return t !== undefined && p.seen - t <= w().HUSH }, may = (p: Parcel) => !inside(p.to, w().HOME) || fresh(p) || (!(inside(p.to, w().SHELF) && !inside(p.sender, w().HOME)) && (w().lists.get(p.to) ?? []).some((l: any) => l.door === p.door && inside(p.sender, l)));
      const hand = (h: Val, f: string): Parcel => { const p: Parcel = real(r, h, f, 'a parcel from next_parcel()'); if (p.state !== 'hand') raise('ValueError', `parcel ${p.id} is already on its way`); return p };
      const wrong = (p: Parcel, i: number, why: string) => { const k = 1 + p.chain; w().oops[i]++; if (i === 5) { r.late++; r.lost += p.chain } else r.lost += k; r.blame(why + (p.chain && i < 5 ? '. The rest of the talk is lost too' : '')); r.emit('lost', { road: p.id % 40 }); w().last.bad = TROUBLE[i] };
      const see = (p: Parcel, way: string) => { const on = w().roads.filter((x: Road) => x.from <= p.seen && x.to > p.seen && p.to >= x.start && p.to < x.end).sort((a: Road, b: Road) => a.bits - b.bits); w().last = { p, on, way, bad: '', lines: w().lists.get(p.to) ?? [] } };
      const sample = () => { while (r.vm.now >= w().tick) { keep(w().wait, w().tray.length, 70); w().tick += Math.ceil(w().T / 140) } };
      return {
        is_open: () => r.left > 0, clock: vm => vm.now,
        map_number: vm => w().changes.filter((t: number) => t <= vm.now).length + 1,
        next_parcel: vm => { r.spend(2); for (; ;) { catchUp(r); sample(); if (r.left <= 0) return null; const p: Parcel = w().tray.shift(); if (p) { p.state = 'hand'; p.seen = vm.now; return p.h } if (!w().soon.length) return raise('RuntimeError', 'no more parcels will come tonight, but some that you took are still in your hands. Use pass_on() or turn_away() for each of them'); rest(r, w().soon[0].t) } },
        roads: vm => { r.spend(2); return new List(w().roads.filter((x: Road) => x.from <= vm.now && x.to > vm.now).map((x: Road) => x.h)) },
        doors: (_v, [a]) => { const x = int(a, 'the address', 0, 2 ** 32 - 1); r.spend(2); return new List((w().lists.get(x) ?? []).map((l: any) => l.h)) },
        turn_away: (vm, [h]) => { const p = hand(h, 'turn_away'), ok = may(p), talk = fresh(p); r.spend(5); catchUp(r); p.state = 'gone'; see(p, 'turned away'); if (!ok) { r.good += 1 + p.chain; r.emit('knock', { road: p.id % 40 }) } else wrong(p, talk ? 2 : 3, `${p.h.at.text} was turned away, but ${talk ? 'it was an answer to a parcel that you let through' : 'it had the right to pass'}`); return null },
        pass_on: (vm, [h, x]) => {
          const p = hand(h, 'pass_on'); if (typeof x !== 'string') raise('TypeError', x === null ? 'pass_on() got None as the way. Use road.way from one of the roads()' : `the way is a text such as road.way, not ${typeName(x ?? null)}`); if (!w().roads.some((y: Road) => y.way === x)) raise('ValueError', `no road leads to '${x.slice(0, 30)}'`);
          const ok = may(p), a = best(p.to, p.seen); r.spend(5); catchUp(r); p.state = 'gone'; see(p, x); const b = best(p.to, vm.now), from = inside(p.sender, w().HOME);
          if (!ok) wrong(p, inside(p.to, w().SHELF) && !from ? 1 : 0, `a stranger got in: ${p.h.at.text}${p.kind === 'old talk' ? '. That talk was over long ago' : inside(p.to, w().SHELF) && !from ? '. It is a private shelf' : ''}`);
          else if (x !== a.way && x !== b.way) wrong(p, 4, `${p.h.at.text} went to ${x}, but the road ${b.h.at.name} leads to ${b.way}`);
          else if (vm.now > p.at + 15000) wrong(p, 5, `${p.h.at.text} waited ${vm.now - p.at} ticks`);
          else { r.good++; r.emit('send', { road: p.id % 40, late: false }); w().talks.set(key(p), vm.now); w().talks.set(mirror(p), vm.now); if (p.chain) later(w(), vm.now + 800 + r.rnd() * w().HUSH * .6, () => land(r, w().make('answer', vm.now, p.to, p.sender, p.back, p.door, p.chain - 1))) }
          return null;
        },
      };
    },
    view: r => {
      const w = r.world, l = w.last;
      return [
        { kind: 'cells', label: l ? `Roads that fit ${dots(l.p.to)}, wide to narrow. ${l.way === 'turned away' ? 'It was turned away' : 'Bright: taken, to ' + l.way}` : 'No parcel yet', v: l ? l.on.slice(-6).map((x: Road) => `/${x.bits} ${x.way}`) : [], mark: l ? l.on.slice(-6).flatMap((x: Road, i: number) => x.way === l.way ? [i] : []) : [], bad: l && l.bad === 'wrong street' ? l.on.slice(-6).flatMap((x: Road, i: number) => x.way === l.way ? [i] : []) : [] },
        { kind: 'bars', label: 'Mistakes tonight', v: w.oops.slice(), names: TROUBLE, max: Math.max(10, ...w.oops), bad: w.oops.flatMap((x: number, i: number) => x ? [i] : []) },
        { kind: 'line', label: `Parcels waiting in the tray (${w.tray.length} now)`, v: w.wait.slice(), max: Math.max(20, ...w.wait) },
      ];
    },
    hints: [
      'The second panel counts your mistakes by kind. Take one kind at a time. In the first panel you can see all roads that fit one address. How many of them are true at once, and which one did you use?',
      'The first road that fits is not always the best one. Of all blocks that hold the address, the smallest one says the most: it has the most bits. For the answers: when a parcel comes back from outside, what would you have to remember to know that somebody at home asked for it?',
      'You do not need to look at 300 roads for one address. Only a few numbers of bits exist. For each of them, the first bits of the address either are in a dict or not. Try the longest first, and build the dict again when map_number() changes. For the talks, keep the four numbers of each parcel that you let through, with the tick. An answer has the same four numbers the other way round.',
      '# ways[bits, first bits] = way\n# lengths: the numbers of bits that exist, longest first\n\ndef way_to(address):\n    for bits in lengths:\n        key = (bits, address >> (32 - bits))\n        ...\n\n# talks[sender, back, to, door] = tick\n# An answer to it has:  sender = the old to,  door = the old back, ...\n# Order of the questions for a parcel that comes to HOME:\n#   1. Is it part of a talk that is still alive?  Let it in\n#   2. Is it from outside and for a shelf?        Turn it away\n#   3. Does the door list fit?',
    ],
    card: {
      name: 'Longest prefix match and stateful firewalls',
      plain: 'Of all roads that fit an address, take the one with the most matching bits. Keep one table for each length and try the longest first. A door that remembers talks lets answers in without being open to strangers.',
      work: 'Every router chooses the way like this. In a cloud network, a subnet is public if its route table has a road to the internet gateway, and private if it has none. Security groups are stateful: they remember talks, so answers come in by themselves. Network ACLs remember nothing, so people open all high ports for the answers and forget what else can use them. A list with 0.0.0.0/0 on a database port is one of the most common ways to lose data, so many teams add a guard on top that no list can switch off. Tonight has only IPv4 and no address translation.',
      practise: 'LeetCode 208 and 751. On Windows, run "route print" and find the road for everything (0.0.0.0) and the roads for exactly one address (netmask 255.255.255.255)',
      say: 'A server in a private subnet can download updates, but nobody can reach it from outside. Which parts make this work, and in which direction does each of them look?',
      twist: 'IPv6 addresses have 128 bits, so up to 129 lengths. Can you find the longest fit without trying them one by one? (Look up binary search on prefix lengths.)',
    },
    found: ['The shelves are quiet. Under one of the open door lists stands the name of the person who opened it to the whole world, eleven years ago, "only for five minutes, to test something".', 'Anselm reads the name for a long time. It is his own. "Put it in the bill," he says.'],
  },
  {
    id: 'one-tells-many', place: 'ridge', storm: .4, words: ['Told in time', 'Late or lost', 'Still to tell'], bad: r => r.late + r.lost,
    title: 'One tells many', job: 'Tell everybody who wants to know', need: [1, .98, .98], sizes: ['30 pieces of news, 3 readers', '500 pieces, 5 readers', '2,500 pieces, 8 readers'], par: 211232,
    brief: [
      'The balloons call down the weather, one short piece of news after the other. Each reader wants some kinds of news and not the others. Reading takes them time. A reader has 4 hands, holds one piece in each, and reads one after the other.',
      'There are two sorts of readers. For a reader with .deal "all", every piece counts. Bring them all, in order, each within LONG ticks. A reader with .deal "newest" has a board on the wall. They only need the newest piece of each kind from each balloon. A piece also counts as told when a newer one of the same balloon and kind is brought instead, within SHORT ticks of the older one.',
      'What you cannot hand over at once can lie in a basket. Every reader has one, and all baskets stand on the same table with SPACE places. Sometimes a reader walks away for a while. If nobody has had a free hand there for AWAY ticks, they are not coming back tonight. Then you may cut them off, and nobody blames you for what they missed.',
    ],
    calls: [
      ['is_open()', 'free', 'True while there is still something to tell'],
      ['READERS', 'free', 'All readers. Each has .name, .wants (a tuple of kinds) and .deal ("all" or "newest")'],
      ['next_news(ticks)', '1 tick and the wait', 'The next piece of news, or None if none comes within this many ticks. It has .balloon, .kind, .value and .number'],
      ['hands(reader)', '1 tick', 'How many free hands this reader has now, from 0 to 4'],
      ['hand(reader, news)', '2 ticks and the wait', 'Put a piece into a hand. If no hand is free, you stand there and wait, at most AWAY ticks. If the piece lay in the basket, it is taken out. Returns True, or False if nobody took it'],
      ['put(reader, news)', '1 tick', 'Lay the news at the end of a reader\'s basket. Returns False if the table is full, and the piece is not kept'],
      ['basket(reader)', '1 tick', 'A list of what lies in the basket, oldest first'],
      ['swap(reader, old, new)', '1 tick', 'Lay a new piece on the place of an old one in the basket'],
      ['throw_away(reader, news)', '1 tick', 'Take a piece out of the basket and forget it'],
      ['cut(reader)', '5 ticks', 'Stop serving this reader for tonight. The basket is emptied'],
      ['clock()', 'free', 'The tick it is now'],
      ['LONG', 'free', 'A piece for an "all" reader is late after this many ticks'],
      ['SHORT', 'free', 'A piece for a "newest" reader is late after this many ticks'],
      ['AWAY', 'free', 'No free hand for this long means gone for tonight'],
      ['SPACE', 'free', 'How many pieces fit on the table, in all baskets together'],
    ],
    start: `# News comes in, and everybody who wants it gets it.
while is_open():
    news = next_news(500)
    if news is None:
        continue
    for reader in READERS:
        if news.kind in reader.wants:
            hand(reader, news)
`,
    setup(r, w) {
      const n = [30, 500, 2500][w], gap = [400, 150, 120][w], T = n * gap, AWAY = [15000, 12000, 40000][w], LONG = [15000, 20000, 60000][w], SHORT = [15000, 20000, 25000][w], SPACE = [40, 150, 700][w], M = [4, 8, 12][w];
      const balloons = shuffle('Alder Birch Cedar Dogwood Elm Fir Gorse Hazel Ivy Juniper Kelp Larch'.split(' '), r.rnd).slice(0, M), kinds: [string, number][] = [['wind', .45], ['rain', .25], ['ice', .15], ['light', .15]], pieces: any[] = [];
      for (let i = 0; i < n; i++) { let u = r.rnd(), k = 'wind'; for (const [q, p] of kinds) if ((u -= p) < 0) { k = q; break } const at = Math.floor(i * gap + r.rnd() * gap * .9) + 50, x = { at, i, key: '', h: new Host('news', { number: i + 1, balloon: pick(r, balloons), kind: k, value: between(r, 0, 99) }) }; x.key = x.h.at.balloon + x.h.at.kind; pieces.push(x) }
      const who = (name: string, deal: 'all' | 'newest', wants: string[], pace: number): Reader => ({ name, deal, wants, pace, busy: [], off: [], gone: Infinity, cut: 0, sure: -1, basket: [], duty: [], h: new Host('reader', { name, wants: new Tuple(wants), deal }), col: [] }), every = ['wind', 'rain', 'ice', 'light'];
      const all = w === 0 ? [who('board', 'newest', ['wind'], 150), who('ledger', 'all', every, 90), who('mill', 'all', ['rain'], 200)] : w === 1 ? [who('board', 'newest', ['wind'], 800), who('ledger', 'all', every, 90), who('mill', 'all', ['rain'], 350), who('farms', 'all', ['rain', 'ice'], 150), who('tower', 'all', every, 80)] : [who('board', 'newest', ['wind'], 560), who('ferry', 'newest', ['wind', 'ice'], 400), who('school', 'newest', ['rain', 'light'], 120), who('ledger', 'all', every, 90), who('mill', 'all', ['rain'], 300), who('farms', 'all', ['rain', 'ice'], 150), who('post', 'all', ['wind', 'light'], 100), who('tower', 'all', every, 80)];
      const by = (x: string) => all.find(q => q.name === x)!, off = (x: string, a: number, len: number) => by(x).off.push([Math.floor(T * a), Math.floor(T * a + len)]);
      if (w === 1) { const [a, b] = shuffle(['ledger', 'tower'], r.rnd); by(a).gone = Math.floor(T * (.2 + r.rnd() * .15)); off('farms', .15 + r.rnd() * .3, AWAY * .6); off(b, .65 + r.rnd() * .1, AWAY * .5) }
      if (w === 2) { const [a, b] = shuffle(['ledger', 'tower'], r.rnd); by(a).gone = Math.floor(T * (.12 + r.rnd() * .12)); by('post').gone = Math.floor(T * (.45 + r.rnd() * .1)); off(b, .3 + r.rnd() * .1, AWAY * .6); off('farms', .1 + r.rnd() * .2, AWAY * .7); off('mill', .6 + r.rnd() * .2, AWAY * .6); off(b, .78 + r.rnd() * .05, AWAY * .4) }
      const list = shuffle(all, r.rnd), last = new Map<string, number>(); let total = 0;
      for (const x of pieces) for (const q of list) if (q.wants.includes(x.h.at.kind) && x.at < q.gone) { q.duty.push({ news: x, s: 0, due: x.at + (q.deal === 'all' ? LONG : SHORT) }); total++ }
      r.total = total; r.dawn = T + LONG + 4 * AWAY; r.world = { T, n, AWAY, LONG, SHORT, SPACE, pieces, list, real: new Map<any, any>([...pieces.map(x => [x.h, x] as [any, any]), ...list.map(q => [q.h, q] as [any, any])]), next: 0, now: null, used: 0, full: 0, last, due: list.map(() => 0), here: 60 };
      for (const q of list) q.col = Array(60).fill(0);
    },
    consts: r => ({ READERS: new Tuple(r.world.list.map((q: Reader) => q.h)), LONG: r.world.LONG, SHORT: r.world.SHORT, AWAY: r.world.AWAY, SPACE: r.world.SPACE }),
    api: r => {
      const w = () => r.world, reader = (h: Val, f: string): Reader => { const q = real(r, h, f, 'a reader from READERS'); return q.wants ? q : raise('TypeError', `${f}() needs a reader first, then the news`) }, piece = (h: Val, f: string) => { const x = real(r, h, f, 'a piece of news'); return x.wants ? raise('TypeError', `${f}() needs a reader first, then the news`) : x };
      const done = (q: Reader, d: Duty, ok: boolean, kind: 'late' | 'lost', why: string) => { if (d.s) return; d.s = ok ? 1 : 2; const c = Math.min(59, Math.floor(d.news.i * 60 / w().n)); if (ok) { r.good++; if (!q.col[c]) q.col[c] = 4 } else { r[kind]++; q.col[c] = 3; r.blame(why) } if (!ok || r.good % 7 === 0) r.emit(ok || kind === 'late' ? 'send' : 'lost', { road: w().list.indexOf(q) * 5 % 40, late: !ok }) };
      /** Everything that waited past its time is settled, in the order in which it fell due. */
      const look = () => { const t = r.vm.now; w().list.forEach((q: Reader, i: number) => { const a = q.duty; let k = w().due[i]; for (; k < a.length && (a[k].s || a[k].due < t); k++) if (!a[k].s) { const d = a[k]; done(q, d, q.gone <= t && q.gone < Infinity && !(q.cut && q.cut < q.gone), 'late', `${q.name} waited too long for news ${d.news.i + 1} (${d.news.h.at.kind} from ${d.news.h.at.balloon})`) } w().due[i] = k }) };
      const away = (q: Reader, t: number) => t >= q.gone ? Infinity : q.off.find(o => t >= o[0] && t < o[1])?.[1] ?? 0;
      const free = (q: Reader, t: number, sure = false) => { while (q.busy.length && q.busy[0] <= t) q.busy.shift(); return away(q, t) && !(sure && t <= q.sure) ? 0 : 4 - q.busy.length };
      const take = (q: Reader, x: any) => { const i = q.basket.indexOf(x.h); if (i < 0) return false; q.basket.splice(i, 1); w().used--; return true };
      const near = (q: Reader, x: any, f: string) => { if (x !== w().now && !q.basket.includes(x.h)) raise('ValueError', `you do not have news ${x.i + 1} any more. Only the newest piece is in your hand. Keep others in a basket with put(), and ${f}() finds them there`) };
      return {
        is_open: () => { look(); return r.left > 0 }, clock: vm => vm.now,
        next_news: (vm, [t]) => { const d = num(t, 'the ticks to wait'); if (d < 0) raise('ValueError', 'next_news() cannot wait less than 0 ticks'); r.spend(1); look(); const x = w().pieces[w().next], end = vm.now + Math.min(d, 1e6); if (x && x.at <= end) { rest(r, x.at); look(); w().next++; w().now = x; r.emit('arrive', { id: x.i }); return x.h } rest(r, end); look(); return null },
        hands: (vm, [h]) => { const q = reader(h, 'hands'); r.spend(1); look(); if (q.cut) return 0; const k = free(q, vm.now); if (k) q.sure = vm.now + 200; return k }, // who has just held out a hand does not walk away before the news is in it
        hand: (vm, [h, y]) => {
          const q = reader(h, 'hand'), x = piece(y, 'hand'); near(q, x, 'hand'); r.spend(2); look(); if (q.cut) { take(q, x); return false }
          const till = vm.now + w().AWAY; while (!free(q, vm.now, true)) { const t = Math.min(till, Math.max(away(q, vm.now), q.busy[0] ?? 0) || till); if (t - vm.now >= 5000) r.blame(`you stood beside ${q.name}, who had no free hand for ${t - vm.now} ticks, and nobody else got any news`); rest(r, t); look(); if (r.left <= 0) return null; if (vm.now >= till && !free(q, vm.now)) { take(q, x); return false } }
          take(q, x); q.busy.push(Math.max(vm.now, q.busy[q.busy.length - 1] ?? 0) + q.pace); const now = vm.now, a = q.duty; let k = w().due[w().list.indexOf(q)];
          for (; k < a.length && a[k].news.i <= x.i; k++) { const d = a[k]; if (d.s) continue; if (q.deal === 'newest' ? d.news.key === x.key : d.news === x) done(q, d, now <= d.due, 'late', `${q.name} got news ${d.news.i + 1} ${now - d.due} ticks too late`); else if (q.deal === 'all') done(q, d, false, 'lost', `${q.name} wants all pieces in order, but news ${d.news.i + 1} was left out and number ${x.i + 1} came first`) }
          return true;
        },
        put: (_v, [h, y]) => { const q = reader(h, 'put'), x = piece(y, 'put'); near(q, x, 'put'); r.spend(1); look(); if (q.cut) return false; if (w().used >= w().SPACE) { if (!w().full++) { const big = w().list.reduce((a: Reader, b: Reader) => b.basket.length > a.basket.length ? b : a); r.blame(`the table is full. ${big.basket.length} of the ${w().SPACE} pieces on it wait for ${big.name}`) } return false } q.basket.push(x.h); w().used++; return true },
        basket: (_v, [h]) => { const q = reader(h, 'basket'); r.spend(1); return new List(q.basket.slice()) },
        swap: (_v, [h, a, b]) => { const q = reader(h, 'swap'), o = piece(a, 'swap'), x = piece(b, 'swap'), i = q.basket.indexOf(o.h); near(q, x, 'swap'); if (i < 0) raise('ValueError', `news ${o.i + 1} is not in the basket of ${q.name}`); r.spend(1); q.basket[i] = x.h; return null },
        throw_away: (_v, [h, y]) => { const q = reader(h, 'throw_away'), x = piece(y, 'throw_away'); r.spend(1); if (!take(q, x)) raise('ValueError', `news ${x.i + 1} is not in the basket of ${q.name}`); return null },
        cut: (vm, [h]) => { const q = reader(h, 'cut'); r.spend(5); look(); if (q.cut) return null; q.cut = vm.now; w().used -= q.basket.length; q.basket = []; r.emit('dark', { road: w().list.indexOf(q) * 5 % 40 }); if (vm.now < q.gone) for (const d of q.duty) done(q, d, false, 'lost', `${q.name} was cut off at tick ${vm.now}, but they were ${away(q, vm.now) ? 'coming back' : 'still reading'}`); return null },
      };
    },
    view: r => {
      const w = r.world, l: Reader[] = w.list;
      return [
        { kind: 'grid', label: 'The night from left to right. Rows: the readers, as below. Blue: told. Red: missed', w: 60, v: l.flatMap(q => q.col) },
        { kind: 'bars', label: `Pieces in the baskets. ${w.used} of ${w.SPACE} places on the table are taken`, v: l.map(q => q.basket.length), names: l.map(q => q.name), max: Math.max(20, ...l.map(q => q.basket.length)), bad: w.used >= w.SPACE ? l.flatMap((q, i) => q.basket.length ? [i] : []) : [], mark: l.flatMap((q, i) => q.cut ? [i] : []) },
        { kind: 'cells', label: 'Busy hands of each reader. Red: nobody there. Dim: cut off', v: l.map(q => `${q.name} ${q.busy.filter(t => t > r.vm.now).length}`), bad: l.flatMap((q, i) => !q.cut && (r.vm.now >= q.gone || q.off.some(o => r.vm.now >= o[0] && r.vm.now < o[1])) ? [i] : []), dim: l.flatMap((q, i) => q.cut ? [i] : []) },
      ];
    },
    hints: [
      'In the first panel, look for the column where many rows turn red together. What was the one reader doing at that moment who had no free hand? Why did the others have to wait for that?',
      'Never stand and wait beside one reader. hands() tells you if somebody can take a piece. If not, lay it in their basket and go on. Then look at the baskets: which one grows for ever, and does that reader need all that is in it?',
      'The table is shared, so one basket can take the places of all others. A "newest" reader never needs two pieces of the same kind from the same balloon: lay the new one on the place of the old one. An "all" reader needs everything, also after a pause. And a reader without a free hand for more than AWAY ticks will never empty that basket.',
      '# waiting[reader.name, balloon, kind] = the piece in the basket\n# seen[reader.name] = the last tick with a free hand\n\nwhile is_open():\n    news = next_news(100)\n    if news:\n        # for each reader who wants this kind:\n        #   "newest" and an old piece still waits?  swap(...)\n        #   otherwise put(...)\n    for reader in ...:\n        free = hands(reader)\n        # free: remember the tick, and bring that many pieces\n        # no hand free since ...: cut(reader)',
    ],
    card: {
      name: 'Publish and subscribe: one queue for each subscriber',
      plain: 'Publish once and give every subscriber a queue of their own, so that nobody waits for the slowest. Send only what they asked for, keep only what they still need, and have a rule for the one who never comes back.',
      work: 'In AWS this is one SNS topic in front of one SQS queue for each service. Google Pub/Sub and RabbitMQ do the same with other names. One dead consumer that fills the memory of the broker, until everybody stops, is a classic outage. Keeping only the newest value is called conflation, and price feeds use it for slow screens. Real queues put a backlog on disk, so they can wait for days instead of ticks. They usually promise to bring a piece at least once, so real readers must also survive a second copy. Tonight nothing comes twice.',
      practise: 'LeetCode 1188 and 355. At work: find one event that several services read, and ask what the publisher does when one of them is down',
      say: 'One of your ten subscribers is down for an hour. What happens to the other nine, and what happens to the messages of the tenth?',
      twist: 'The news now comes in so fast that even you have too few ticks to walk to every reader. Who could do the walking for you, and what order can you still promise?',
    },
    found: ['Everybody knows the weather, and everybody knows it at about the same time. In Lowmere this has not happened for years.', 'In the morning the reader who walked away comes back. They had gone fishing. They ask for everything they missed, sit down on the steps, and read all of it before breakfast.'],
  },
  {
    id: 'two-coasts', place: 'river', storm: .9, boss: true, words: ['Answered', 'Nobody answered', 'Still to come'], bad: r => r.lost,
    title: 'Two coasts', job: 'Keep the city talking when a whole coast goes dark', need: [1, .94, .9], sizes: ['40 beats, a calm night', '160 beats, two storms', '430 beats, six storms'], par: 5717,
    brief: [
      'Lowmere has balloons on two coasts, "east" and "west". 40 villages call them on every beat. A signpost says which coast to call, and each village remembers what it read there for as many beats as the sign says. One balloon answers 50 calls in a beat. One call in five is a page for the city\'s book. Only the coast that holds the writing key may write, and each page is then copied to the other coast, a little later.',
      'In a storm a whole coast goes silent for a long time. Often the wind rises first. Sometimes it does not, and sometimes it rises for nothing. A healthy coast is also silent for a beat now and then, and a probe can fail by chance. A key cannot be taken back from a silent coast, but it ends by itself after the beats you lent it for. Two coasts with a key at the same time write two different books.',
      'Your order: at least 90 of every 100 calls answered in the longest night, never two books, and at most PAGES pages lost. A page is lost when the other coast gets the key before it has copied that page. "Two of everything, all night, would do it," says Anselm. "I have seen that bill." The bill may not be more than BUDGET coins.',
    ],
    calls: [
      ['is_open()', 'free', 'True until the last beat'],
      ['next_beat()', 'the rest of the beat', 'Let one beat pass. A beat has 100 ticks'],
      ['beat()', 'free', 'The number of the beat it is now, from 0'],
      ['wind(coast)', '2 ticks', 'From 0 to 9. A storm that shows itself has wind 5 or more, about 20 beats before'],
      ['probe(coast)', '2 ticks', 'True if this coast answers now'],
      ['load()', 'free', 'How many calls came in the last beat. It changes slowly'],
      ['rent(coast, balloons)', '2 ticks', 'How many balloons you want there in all. New ones cost from now on and are ready after 6 beats. Fewer is at once'],
      ['ready(coast)', '2 ticks', 'How many balloons can answer there now'],
      ['sign(coast, beats)', '2 ticks', 'Paint the signpost: call this coast, and remember it for so many beats. Each village that comes to read it costs 0.1 coins'],
      ['lend_key(coast, beats)', '2 ticks', 'This coast may write for so many beats, from now. Again: a new time. 0 takes the key back. Returns False if the coast is silent, and then nothing changes'],
      ['behind(coast)', '2 ticks', 'How many pages this coast has not copied yet. None if it is silent'],
      ['spent()', 'free', 'The bill so far. One balloon costs 1 coin a beat'],
      ['BUDGET', 'free', 'The bill may not be higher'],
      ['PAGES', 'free', 'At most this many pages may be lost'],
    ],
    start: `# Everything is on the east coast, and it works.
lend_key('east', 1000)
while is_open():
    need = load() // 50 + 2
    rent('east', need)
    sign('east', 30)
    next_beat()
`,
    setup(r, w) {
      const n = [40, 160, 430][w], G = 40, WARM = 6, loads: number[] = []; let x = r.rnd() * 6; const mid = [140, 240, 330][w], swing = [20, 90, 150][w];
      for (let b = 0; b < n; b++) loads.push(Math.round(mid + swing * Math.sin(x + b / 50) + (r.rnd() - .5) * 8));
      const out: { c: number; from: number; to: number; seen: boolean }[] = [], gusts: { c: number; from: number; to: number }[] = [], blips: { c: number; at: number }[] = [], len = () => between(r, 14, 22);
      if (w === 1) { const a = between(r, 36, 46); out.push({ c: 0, from: a, to: a + len(), seen: true }); const b = between(r, 108, 118); out.push({ c: 1, from: b, to: b + len(), seen: true }) }
      if (w === 2) { const seen = shuffle([true, true, true, true, false, false], r.rnd); if (!seen[0]) { const k = seen.indexOf(true); seen[0] = true; seen[k] = false } for (let i = 0; i < 6; i++) { const a = 32 + i * 67 + between(r, 0, 10); out.push({ c: i % 2, from: a, to: a + len(), seen: seen[i] }) } }
      for (const s of out) if (s.seen) gusts.push({ c: s.c, from: s.from - 22, to: s.to });
      for (let i = 0; i < [0, 1, 3][w]; i++) { for (let k = 0; k < 50; k++) { const from = between(r, 20, n - 20), g = { c: r.rnd() < .5 ? 0 : 1, from, to: from + 9 }; if (!out.some(s => from < s.to + 14 && from + 9 > s.from - 28) && !gusts.some(q => from < q.to + 4 && from + 9 > q.from - 4)) { gusts.push(g); break } } }
      for (let i = 0; i < [0, 4, 14][w]; i++) { const at = between(r, 8, n - 6); if (!out.some(s => at > s.from - (s.seen ? 24 : 5) && at < s.to + 3) && !blips.some(b => Math.abs(b.at - at) < 6)) blips.push({ c: i % 2, at }) }
      r.total = loads.reduce((a, b) => a + b, 0); r.dawn = n * 100 + 5000; const base = loads.reduce((a, b) => a + b / 50, 0);
      r.world = { n, G, WARM, loads, out, gusts, blips, b: 0, at: [[2 + Math.ceil(loads[0] / 50)], [0]].map(a => a[0]), coming: [[], []] as [number, number][][], key: [0, 0], miss: [0, 0], sign: { c: 0, ttl: 30 }, vill: Array.from({ length: G }, () => ({ c: 0, till: 0 })), spent: 0, lostPages: 0, two: 0, dark: [0, 0], mute: 0, short: 0, BUDGET: Math.round(base * [2.6, 2.2, 2.1][w] + n * 1.6), PAGES: [0, 150, 300][w], hist: [] as number[], sent: [] as number[], last: loads[0], gone: Array(G).fill(0), jump: Array.from({ length: n + 2 }, () => [Math.floor(r.rnd() * 4), Math.floor(r.rnd() * 4), Math.floor(r.rnd() * 4)]) };
    },
    consts: r => ({ BUDGET: r.world.BUDGET, PAGES: r.world.PAGES }),
    api: r => {
      const w = () => r.world, coast = (x: Val, f: string) => { const i = typeof x === 'string' ? COASTS.indexOf(x) : -1; return i < 0 ? raise(typeof x === 'string' ? 'ValueError' : 'TypeError', `${f}() needs a coast: "east" or "west"${typeof x === 'string' ? `, not '${x.slice(0, 20)}'` : ''}`) : i };
      const up = (c: number, b = w().b) => !w().out.some((s: any) => s.c === c && b >= s.from && b < s.to) && !w().blips.some((s: any) => s.c === c && s.at === b), miss = (n: number, why: string, much = true) => { if (n > 0) { r.lost += n; if (much) r.blame(why) } }; // small losses are normal, so only a big one is blamed
      const pass = () => {
        const s = w(), b = s.b, on = [up(0), up(1)], L = s.loads[b], rough = s.gusts.some((g: any) => b >= g.from && b < g.to);
        for (const c of [0, 1]) { s.coming[c] = s.coming[c].filter(([t, k]: [number, number]) => t > b || (s.at[c] += k, false)); if (on[0] && on[1]) s.miss[c] = Math.max(0, s.miss[c] - (rough ? 70 : 350)) }
        const keys = [s.key[0] > b, s.key[1] > b]; if (keys[0] && keys[1]) { s.two++; r.blame(`in beat ${b} both coasts had a writing key, so there were two books`) }
        const calls = [0, 0]; s.vill.forEach((v: any, i: number) => { if (v.till <= b) { v.c = s.sign.c; v.till = b + s.sign.ttl; s.spent += .1 } calls[v.c] += Math.floor(L * (i + 1) / s.G) - Math.floor(L * i / s.G) }); let good = 0;
        for (const c of [0, 1]) if (calls[c]) {
          if (!on[c]) { s.dark[c]++; miss(calls[c], `beat ${b}: the ${COASTS[c]} coast was silent for ${s.dark[c]} beats, and ${calls[c]} calls still went there`, s.dark[c] === 5); continue } s.dark[c] = 0;
          const can = Math.min(calls[c], s.at[c] * 50), pages = Math.round(can * .2), ok = keys[c] ? can : can - pages; good += ok; miss(calls[c] - can, `beat ${b}: ${calls[c]} calls came to the ${COASTS[c]} coast, but ${s.at[c]} balloon${s.at[c] === 1 ? '' : 's'} can answer only ${can}`, calls[c] - can > L * .3 && ++s.short > 10); if (keys[c]) s.miss[1 - c] += pages; else miss(pages, `beat ${b}: ${calls[c]} calls still came to the ${COASTS[c]} coast, which had no writing key. ${pages} pages could not be written`, ++s.mute > 8);
        }
        r.good += good; s.spent += s.at[0] + s.at[1] + [...s.coming[0], ...s.coming[1]].reduce((a: number, q: any) => a + q[1], 0); keep(s.hist, good, 70); keep(s.sent, L, 70); s.last = L; s.on = on; s.b++;
        const next = [up(0), up(1)]; for (const c of [0, 1]) if (next[c] !== on[c]) for (let i = 0; i < 20; i += 3) r.emit(next[c] ? 'light' : 'dark', { road: c * 20 + i }); if (!on[0] || !on[1]) { if (b % 3 === 0) r.emit('strike') } r.emit(good < L * .9 ? 'lost' : 'send', { road: s.sign.c * 20 + b % 20, late: false });
      };
      const catchBeats = () => { while (w().b < w().n && (w().b + 1) * 100 <= r.vm.now) pass() };
      return {
        is_open: () => r.left > 0, beat: () => w().b, load: () => w().last, spent: () => new Flt(Math.round(w().spent * 10) / 10),
        next_beat: () => { rest(r, (Math.floor(r.vm.now / 100) + 1) * 100); catchBeats(); return null },
        wind: (_v, [x]) => { const c = coast(x, 'wind'); r.spend(2); catchBeats(); const b = w().b, j = w().jump[Math.min(b, w().n)]; return w().gusts.some((g: any) => g.c === c && b >= g.from && b < g.to) ? 5 + j[c] + (j[2] > 2 ? 1 : 0) : j[c] },
        probe: (_v, [x]) => { const c = coast(x, 'probe'); r.spend(2); catchBeats(); return r.rnd() > .04 && up(c) },
        ready: (_v, [x]) => { const c = coast(x, 'ready'); r.spend(2); catchBeats(); return w().at[c] },
        rent: (_v, [x, k]) => {
          const c = coast(x, 'rent'), want = Math.floor(num(k, 'the number of balloons')); if (!(want >= 0 && want <= 500)) raise('ValueError', `you can rent from 0 to 500 balloons, not ${want}`); r.spend(2); catchBeats(); const s = w(); let have = s.at[c] + s.coming[c].reduce((a: number, q: any) => a + q[1], 0);
          if (want > have) s.coming[c].push([s.b + s.WARM, want - have]); while (have > want) { const q = s.coming[c].pop(), cut = Math.min(have - want, q ? q[1] : s.at[c]); have -= cut; if (!q) s.at[c] -= cut; else if (q[1] > cut) s.coming[c].push([q[0], q[1] - cut]) } return null;
        },
        sign: (_v, [x, t]) => { const c = coast(x, 'sign'), ttl = int(t, 'the beats on the sign', 1, 1e6); r.spend(2); catchBeats(); w().sign = { c, ttl }; return null },
        lend_key: (_v, [x, t]) => {
          const c = coast(x, 'lend_key'), k = int(t, 'the beats of the key', 0, 1e6); r.spend(2); catchBeats(); const s = w(); if (!up(c)) return false; s.key[c] = k ? s.b + k : 0;
          if (k && s.miss[c]) { const m = Math.min(s.miss[c], r.good); s.lostPages += m; r.good -= m; r.lost += m; s.miss[c] = 0; s.miss[1 - c] += m; if (s.lostPages > s.PAGES) r.blame(`the ${COASTS[c]} coast got the key in beat ${s.b}, but it had not copied ${m} pages yet. Now ${s.lostPages} are lost`) } return true;
        },
        behind: (_v, [x]) => { const c = coast(x, 'behind'); r.spend(2); catchBeats(); return up(c) ? w().miss[c] : null },
      };
    },
    judge: r => { const s = r.world; return s.two ? `two coasts had a key at the same time, for ${s.two} beat${s.two === 1 ? '' : 's'}` : s.lostPages > s.PAGES ? `${s.lostPages} pages were lost, and at most ${s.PAGES} may be` : s.spent > s.BUDGET ? `the bill is ${Math.round(s.spent)} coins, and the budget was ${s.BUDGET}` : '' },
    score: r => Math.round(r.world.spent), unit: 'coins',
    view: r => {
      const s = r.world, b = Math.max(0, s.b - 1), on = s.on ?? [true, true], key = COASTS.filter((_, c) => s.key[c] > s.b).join(' and ');
      return [
        { kind: 'line', label: `Calls in each beat (dashed) and calls answered. Beat ${b}, ${Math.round(s.spent)} of ${s.BUDGET} coins`, v: s.hist.slice(), v2: s.sent.slice() },
        { kind: 'cells', label: `Which coast each village calls. Red: nobody answers. Writing key: ${key || 'nobody'}`, v: s.vill.map((v: any) => v.c ? 'W' : 'E'), bad: s.vill.flatMap((v: any, i: number) => on[v.c] ? [] : [i]), dim: s.vill.flatMap((v: any, i: number) => v.c ? [i] : []) },
        { kind: 'bars', label: `Balloons. Pages not copied: ${s.miss[0] + s.miss[1]}. Lost: ${s.lostPages}, and ${s.PAGES} may be. Red: silent`, v: [0, 1].flatMap(c => [s.at[c], s.coming[c].reduce((a: number, q: any) => a + q[1], 0)]), names: ['east, ready', 'east, on the way', 'west, ready', 'west, on the way'], max: 12, bad: [0, 1].filter(c => !on[c]).map(c => c * 2) },
      ];
    },
    hints: [
      'In the second panel, watch the red villages after a coast goes dark. The sign already says something else. Why do they still call the old coast? And who could answer them on the other side, if no balloon is ready there?',
      'You lose time in four places: noticing it, the memory of the villages, the key that has not ended, and balloons that are not ready. Which of them can you make short before anything happens, and what does each one cost? One silent beat is not a storm. How many in a row are?',
      'Lend the key for a few beats only and renew it on every beat. Then it ends soon after the coast goes silent, and you can safely lend it to the other. Keep part of the balloons ready on the other side. When the wind rises, rent the rest and move early: take the key back, wait until behind() is 0, then lend it to the other coast. The second storm comes from the other side, so write "home" and "spare" instead of "east" and "west".',
      'home, spare = \'east\', \'west\'\n# On each beat:\n#   need = balloons for the calls of now, and a bit more\n#   count how many probes of home failed in a row\n#   rent(home, need), rent(spare, a part of it. All, if there is wind)\n#\n#   silent for several beats:\n#       sign(spare, few beats)\n#       has the key of home ended?  lend it to spare, and swap the names\n#   wind at home, and spare is ready:\n#       lend_key(home, 0)\n#       nothing left to copy?  lend it to spare, sign, swap the names\n#   otherwise:\n#       sign(home, few beats), lend_key(home, few beats)\n#       remember the beat when this key ends',
    ],
    card: {
      name: 'Two regions: DNS failover, replication lag, RPO and RTO',
      plain: 'RTO is how long you may be dark. RPO is how much written work you may lose. Short memories for signs and keys make the first one small. Moving before the storm, after the last page is copied, makes the second one zero.',
      work: 'DNS services such as Route 53, Cloud DNS and Azure Traffic Manager test the regions and change the answer, but every reader keeps the old answer until its TTL is over, and some keep it longer. A small spare that is always running is called a warm standby. Both regions at full size, both at work, is active-active: the quickest and the most expensive. Never let the second region write before you are sure that the first one has stopped: that is what the key that ends by itself is for. Real regions do not send wind before they fail. Planned moves are practised anyway, because the steps are the same and a spare that nobody has tried is only a hope. Tonight the pages that were not copied are gone. In real life somebody may dig them out later and merge them by hand.',
      practise: 'On Windows, run "nslookup -debug example.com" twice, a few seconds apart, and watch the ttl go down. On Linux: "dig example.com"',
      say: 'The main region is silent. What do you check, and what must be true before the other region may write? Which of your steps decides the RTO, and which one the RPO?',
      twist: 'Now not one page may ever be lost. Then each page has to be on both coasts before you say yes. What does that do to the time of every call, and what do you do when one coast is silent?',
    },
    found: ['The bill is on the table at dawn. Anselm reads it twice, line by line. Then he folds it and puts it in his pocket, and does not say what it cost. Nobody has ever seen him do that.', 'Both coasts hang full of balloons, and all of them turn in the same wind. Far out on the water the Far Light blinks. "I have written it down every clear night," says Anselm. "I only ever got one word. The sixth word is FOR."'],
  },
];
/** A worker stands at the gate, for the first time or again. */
function arrive(r: Run, e: Errand) { e.state = 'gate'; e.at = Math.max(e.at, r.vm.now); e.h = new Host('ask', { worker: e.who, sent_by: e.by, needs: new Tuple(e.needs.map(n => new Tuple(n.slice()))), takes: e.takes }); r.world.real.set(e.h, e); r.world.gate.push(e); r.emit('arrive', { id: e.id }) }
/** A parcel reaches the crossing. */
function land(r: Run, p: Parcel) { p.at = Math.floor(r.vm.now); r.world.tray.push(p); r.emit('arrive', { id: p.id }) }
