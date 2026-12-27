import { Halt, List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { py, shuffle } from '../kit.ts';

const s1 = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`, pick = <T>(r: Run, a: T[]) => a[Math.floor(r.rnd() * a.length)];

/** Two desks with the sea between them. The player's two functions run in turns, a watch at a time, and the memory is wiped in between: only marks cross the water. */
const desks = (r: Run, pour: (n: number) => boolean) => {
  const w = r.world;
  return {
    open: () => r.left > 0,
    /** The next piece of work was done. At the end of a watch the other desk takes over, with an empty memory. */
    turn: () => { const end = Math.min(w.from + w.watch, r.total); w.i++; if (r.left > 0 && w.i >= end) { if (w.side) { w.from = end; w.side = 0 } else { w.side = 1; w.i = w.from } throw new Halt('strike') } },
    /** Burns oil. When it is gone the lamp goes out, and everything that is not across is lost. */
    burn: (n: number) => { w.sent += n; if (pour(w.sent)) return true; w.dry = true; r.lost += r.left; r.blame(`the oil was used up after ${w.i} of ${r.total}`); for (let i = 0; i < 40; i += 4) r.emit('dark', { road: i }); return false },
  };
};

// ---- one-wrong-bit: a noisy lamp ----
const BITS = 160, PER = 440, TRIES = 6;
/** What the storm does to L marks: the places that arrive turned over. */
const storm = (r: Run, L: number, wave: number): Set<number> => {
  const hit = new Set<number>(), any = () => Math.floor(r.rnd() * L), u = r.rnd(); if (!L) return hit;
  if (!wave) { if (u < .35) hit.add(any()); return hit }
  if (u < .12) { for (let i = 0; i < L; i++) if (r.rnd() < .25) hit.add(i); return hit }
  for (let i = 0; i < L; i++) if (r.rnd() < (wave === 1 ? .004 : .0018)) hit.add(i);
  if (wave === 2 && u < .8) { const len = Math.min(L, 4 + Math.floor(r.rnd() * 5)), a = Math.floor(r.rnd() * (L - len + 1)); hit.add(a); hit.add(a + len - 1); for (let i = 1; i < len - 1; i++) if (r.rnd() < .7) hit.add(a + i) }
  return hit;
};
const marksOf = (x: Val, f: string): number[] => {
  if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${f}() must return a list of 0 and 1, not ${typeName(x ?? null)}`);
  return (x.a as Val[]).map((b, i) => b === 0 || b === 1 ? b as number : b === true ? 1 : b === false ? 0 : raise('ValueError', `${f}() must return only 0 and 1, but at place ${i} there is ${typeof b === 'number' ? b : 'something of the kind ' + typeName(b)}`));
};

// ---- fewer-marks: three kinds of message ----
/** Oil: marks for each sign of the night's messages. */
const OF = [8.5, 3.5, 3.7];
const WORDS = 'the the the the and and and a a to to of of in in it it is was that for on with as his her at they you not this but from or have by one had what were all when there can an your which their if do will each about how up out them then she many some so these would other into has more two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know get through back much before go good new write our me man too any day same right look think such here take why help put different away again off went old number great tell men say small every found still between name should home big give air line set own under read last never us left end along while might next sound below saw something thought both few those always show large often together asked house world going want school important until form food keep children feet land side without boy once animal life enough took four head above kind began almost live page got earth need far hand high year mother light country father let night picture being study second soon story since white ever paper hard near sentence better best across during today however sure knew it is try told young sun thing whole hear example heard several change answer room sea against top turned learn point city play toward five himself usually money seen'.split(' ');
const SHIPS = 'Marigold,Patience,Grey Goose,Morning Star,Two Brothers,Sea Holly,Good Intent,Northern Lass'.split(','), WINDS = 'north,north by east,east,south,south by west,west'.split(','), LOGS = ['the $ passed the outer buoy, wind @, all well. ', 'the $ asked for a pilot, wind @, two lamps lit. ', 'the $ is at anchor behind the long mole, wind @, all well. '];
/** 0: a letter. 1: a tide table, long runs of one sign. 2: a harbour log, the same sentences again and again. */
const message = (r: Run, kind: number, n: number) => {
  let t = '';
  if (kind === 0) { let cap = 0; while (t.length < n) { t += pick(r, WORDS); t += ++cap > 6 && r.rnd() < .3 ? (cap = 0, '. ') : r.rnd() < .06 ? ', ' : ' ' } }
  else if (kind === 1) { let last = ''; while (t.length < n) { const c = pick(r, [...'~=-^_'].filter(x => x !== last)); t += c.repeat(8 + Math.floor(r.rnd() * 50)); last = c } }
  else { const mine = shuffle(SHIPS.slice(), r.rnd).slice(0, 3), said = shuffle(LOGS.slice(), r.rnd).slice(0, 2); while (t.length < n) t += pick(r, said).replace('$', pick(r, mine)).replace('@', pick(r, WINDS)) }
  return t;
};

// ---- the-far-light: START, 126 marks, START ----
const START = [...'1110001000101101'].map(Number), BODY = 126, BLOCKS = 18, LOOKS = 8;
const WHO = 'FOG,ICE,RAIN,SNOW,GALE,CALM,SWELL,HIGH TIDE,LOW TIDE,TWO SHIPS,A SAIL,NO WIND,WHALES,A PILOT'.split(','), WHEN = 'AT DAWN,AT SIX,AT NOON,NORTH,SOUTH,EAST,WEST,TONIGHT,SOON,AHEAD,BY NINE,GONE,NEAR,OFF THE MOLE'.split(',');
/** The table of the Far Light: sign -> marks. Common signs are short, and '.' ends a report. */
const CODE = (() => {
  const n = new Map<string, number>(); for (const a of WHO) for (const b of WHEN) for (const c of `${a} ${b}.`) n.set(c, (n.get(c) ?? 0) + 1);
  let q = [...n].map(([c, k]) => ({ k, s: [[c, '']] as string[][] })); while (q.length > 1) { q.sort((a, b) => a.k - b.k || (a.s[0][0] < b.s[0][0] ? -1 : 1)); const [a, b] = q.splice(0, 2); q.push({ k: a.k + b.k, s: [...a.s.map(([c, m]) => [c, '0' + m]), ...b.s.map(([c, m]) => [c, '1' + m])] }) }
  return new Map((q[0].s as [string, string][]).sort((a, b) => a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1)));
})();
const REPORTS = WHO.flatMap(a => WHEN.map(b => `${a} ${b}`)).filter(t => [...t, '.'].reduce((n, c) => n + CODE.get(c)!.length, 0) <= 60);
/** Twelve marks that the Far Light puts after the 60 marks of a report: the remainder of a division, x^12 + x^11 + x^3 + x^2 + x + 1. */
const sealOf = (bits: number[]) => { let x = 0; for (const b of [...bits, ...Array(12).fill(0)]) { x = x << 1 | b; if (x & 4096) x ^= 0x180F } return Array.from({ length: 12 }, (_, i) => x >> (11 - i) & 1) };
const bell = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(6.283185 * r.rnd());
type Roll = { text: string | null; looks: number[]; body: number[]; first: number; step: number; lamp: number[]; cloud: number[] };
const record = (r: Run, wave: number, empty: boolean): Roll => {
  const text = empty ? null : pick(r, REPORTS), bits = text === null ? [] : [...text, '.'].flatMap(c => [...CODE.get(c)!].map(Number)); while (bits.length < 60) bits.push(r.rnd() < .5 ? 1 : 0); bits.push(...sealOf(bits));
  const blocks = Array.from({ length: BLOCKS }, (_, i) => { const [a, b, c, d] = bits.slice(i * 4, i * 4 + 4); return [a ^ b ^ d, a ^ c ^ d, a, b ^ c ^ d, b, c, d] }), body = Array.from({ length: BODY }, (_, i) => blocks[i % BLOCKS][Math.floor(i / BLOCKS)]), all = [...START, ...body, ...START];
  const step = LOOKS * (1 + [0, .013, .015][wave] * (r.rnd() < .5 ? -1 : 1) * (.7 + .3 * r.rnd())), first = 40 + r.rnd() * 110, n = 1500 + Math.floor(r.rnd() * 100);
  const wide = wave === 2 ? (4 + r.rnd() * 5) * step : 0, from = first + (START.length + r.rnd() * (BODY - 10)) * step, sway = [0, 16, 40][wave], turn = 500 + r.rnd() * 500, ph = r.rnd() * 6.28, noise = [5, 14, 15][wave];
  const lamp = Array.from({ length: n }, (_, i) => { const k = Math.floor((i + .5 - first) / step), t = i + .5; return !empty && k >= 0 && k < all.length && all[k] && !(t >= from && t < from + wide) ? 1 : 0 });
  const looks = lamp.map((on, i) => Math.max(0, Math.round(70 + sway * Math.sin(ph + i * 6.283 / turn) + 60 * on + noise * bell(r))));
  return { text, looks, body, first, step, lamp, cloud: body.flatMap((_, i) => { const t = first + (START.length + i + .5) * step; return wide && t >= from && t < from + wide ? [i] : [] }) };
};

/** A list of 0 and 1 that the player hands to one of our calls. */
const marksIn = (x: Val, f: string, most: number): number[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${f}() needs a list of 0 and 1, not ${typeName(x ?? null)}`); if (x.a.length > most) raise('ValueError', `${f}() takes at most ${most} marks, not ${x.a.length}`); return (x.a as Val[]).map((b, i) => b === 0 || b === 1 ? b as number : b === true ? 1 : b === false ? 0 : raise('ValueError', `${f}() takes only 0 and 1. At place ${i} there is something else`)) };

/** Which signs of a text belong to a piece of 4 or more that stood in it before. */
const said = (t: string) => { const seen = new Map<string, number>(), g: boolean[] = Array(t.length).fill(false); for (let i = 0; i + 4 <= t.length; i++) { const k = t.slice(i, i + 4); if (seen.has(k)) for (let j = i; j < i + 4; j++) g[j] = true; else seen.set(k, i) } return g };
/** The commonest signs of a text. */
const count = (t: string) => { const m = new Map<string, number>(); for (const c of t) m.set(c, (m.get(c) ?? 0) + 1); const a = [...m].sort((x, y) => y[1] - x[1]).slice(0, 28); return { many: m.size, v: a.map(x => x[1]), names: a.map(x => x[0] === ' ' ? 'gap' : x[0]) } };

export const sigB: Night[] = [
  {
    id: 'one-wrong-bit', title: 'One wrong mark', job: 'Send reports through a storm', place: 'network', storm: .5, need: [1, .97, .97], sizes: ['12 reports', '80 reports', '240 reports, gusts'], par: 348, words: ['Read right', 'Wrong or lost', 'Still to send'],
    brief: ['Tonight the reports go over the sea by lamp: a flash is 1, a dark moment is 0. "A few marks in a thousand are wrong," says Mirela. "I hear that. I do not hear which ones."',
      'Write two functions. pack(report) runs on this side, gets a list of BITS marks, and returns the list of marks to send. unpack(marks) runs on the far side and gives the report back. The two desks share no memory. If unpack returns None, the same marks are sent again, at most 6 times in all. Every mark that is sent burns oil, the repeated ones too.',
      'The storm does three things. It turns over single marks, anywhere. A gust turns over marks inside a stretch of at most 8, and there is at most one gust in a sending. And now and then a squall ruins a whole sending. At most one report in a hundred may be believed with wrong marks in it, because ships steer by them.'], calls: [
      ['pack(report)', 'you write this', 'report is a list of BITS marks, each 0 or 1. Return the marks to send, a list of 0 and 1, at most 640'],
      ['unpack(marks)', 'you write this', 'marks is the list from pack(), but the storm has turned some of them over. Return the report, a list of BITS marks, or None to ask again'],
      ['BITS', 'free', 'How many marks a report has: 160'],
      ['OIL', 'free', 'How many marks the lamp can send in the whole night, repeats too: 440 for each report'],
    ],
    driver: 'while _open():\n    if _far():\n        _said(unpack(_seen()))\n    else:\n        _send(pack(_report()))\n',
    start: `# One extra mark, so that the number of ones is always even.
def pack(report):
    return report + [sum(report) % 2]

def unpack(marks):
    if sum(marks) % 2 == 1:
        return None
    return marks[:-1]
`,
    setup(r, w) {
      const N = [12, 80, 240][w]; r.total = N; r.dawn = N * 1e6;
      r.world = { w, N, OIL: N * PER, allow: Math.ceil(N / 100), watch: [4, 10, 20][w], from: 0, i: 0, side: 0, sent: 0, tries: 0, wrong: 0, reports: Array.from({ length: N }, () => Array.from({ length: BITS }, () => r.rnd() < .5 ? 1 : 0)), packed: [] as number[][], hist: [] as { n: number; bad: boolean }[], wire: null, got: null };
    },
    consts: r => ({ BITS, OIL: r.world.OIL }),
    api: r => {
      const w = r.world, d = desks(r, n => n <= w.OIL);
      return {
        _open: d.open, _far: () => w.side === 1, _report: () => new List(w.reports[w.i].slice()),
        _send: (_v, [x]) => { const m = marksOf(x, 'pack'); if (m.length > 4 * BITS) raise('ValueError', `pack() returned ${m.length} marks for ${BITS}. The lamp cannot take more than ${4 * BITS} for one report`); r.spend(10); w.packed[w.i] = m; d.turn(); return null },
        _seen: () => { const m: number[] = w.packed[w.i]; r.spend(10); w.tries++; if (!d.burn(m.length)) return new List([]); const hit = storm(r, m.length, w.w); w.wire = { v: m.map((b, i) => hit.has(i) ? 3 : b), hit: hit.size, i: w.i }; w.live = true; return new List(m.map((b, i) => hit.has(i) ? 1 - b : b)) },
        _said: (_v, [x]) => {
          const want: number[] = w.reports[w.i], road = w.i % 40, over = (bad: boolean) => { w.hist.push({ n: w.tries * w.packed[w.i].length, bad }); if (w.hist.length > 40) w.hist.shift(); w.tries = 0 }; r.spend(10);
          if (x === null || x === undefined) { w.got = { v: want.map(() => 5), say: `refused, try ${w.tries} of ${TRIES}` }; r.emit('knock'); if (w.tries < TRIES) return null; r.lost++; r.blame(`report ${w.i + 1} was refused ${TRIES} times, and there was no time for another`); r.emit('lost', { road }); over(true); d.turn(); return null }
          const m = marksOf(x, 'unpack'), off = want.filter((b, i) => m[i] !== b).length; w.got = { v: want.map((b, i) => m[i] === b ? b : 3), say: off || m.length !== BITS ? `${off} marks wrong` : 'all right' };
          if (off || m.length !== BITS) { r.lost++; w.wrong++; r.blame(m.length !== BITS ? `unpack() gave ${m.length} marks for report ${w.i + 1}, but a report has ${BITS}` : `report ${w.i + 1} was believed with ${s1(off, 'wrong mark')} in it`); r.emit('lost', { road }); over(true) } else { r.good++; r.emit('link', { road: 0, n: 1 + w.i % 39 }); over(false) }
          d.turn(); return null;
        },
      };
    },
    judge: r => { const w = r.world; return w.wrong > w.allow ? `${w.wrong} reports were believed with wrong marks in them. ${w.allow ? `At most ${w.allow} may be` : 'None may be'}` : '' },
    score: r => Math.round(r.world.sent / r.total), unit: 'marks for each report',
    view: r => {
      const w = r.world, e = w.wire ?? { v: w.reports[0], hit: 0, i: 0 }, g = w.got ?? { v: w.reports[0].map(() => 0), say: 'nothing yet' };
      return [
        { kind: 'grid', label: `Report ${e.i + 1} on its way, ${e.v.length} marks. Red: turned over by the storm (${e.hit})`, w: 40, v: e.v.slice(0, 1200) },
        { kind: 'grid', label: `The report after unpack(): ${g.say}. Red: wrong marks`, w: 40, v: g.v },
        { kind: 'bars', label: `Marks for each report. Line: the oil for one. Red: lost or wrong. Oil left: ${Math.max(0, Math.round(100 - 100 * w.sent / w.OIL))}%`, v: w.hist.map((h: any) => h.n), max: Math.max(2 * PER, ...w.hist.slice(-40).map((h: any) => h.n)), limit: PER, bad: w.hist.flatMap((h: any, i: number) => h.bad ? [i] : []) },
      ];
    },
    hints: ['Look at the two pictures one after the other. Red marks in the first one are the storm. Red marks in the second one are what you believed. And the bars show what it costs to ask again and again.',
      'One extra mark can tell you that something is wrong, but not where. Which marks would you count together so that the answer also tells you the place? And two wrong marks look like none: who notices that?',
      'Take blocks of 7 and count the places from 1. Places 1, 2 and 4 are yours, the other four carry the report. Choose yours so that the places of all ones, joined with ^, give 0. Turn over any single mark and look at the joined number again. A block can repair one mark, but a gust hits up to 8 neighbours. Must the neighbours on the wire be neighbours in a block?',
      '# pack: bits = report + a check over the whole report\n#       blocks = 4 marks of bits and 3 of yours, each\n#       return [block[i] for i in range(7) for block in blocks]\n# unpack: many = len(marks) // 7\n#       block = marks[b::many]\n#       place = 0\n#       for i, bit in enumerate(block, 1): if bit: place ^= i\n#       if place: ...\n#       and at the end: does the check still fit?\n# A good check mixes every mark in. A remainder does that:\n# rest = (rest * 2 + bit) % 251 or a larger number'],
    card: { name: 'Hamming code, interleaving and CRC', plain: 'A few extra marks, each over a different group, name the place of one wrong mark. Weaving the blocks together turns one long gust into many single mistakes. A remainder over the whole message shows when the repair was not enough.', work: 'Server memory (ECC) repairs one flipped bit in a word and notices two, with a code of this family. Ethernet, zip files and disks carry a CRC: division without carrying, so that every burst up to its own length is noticed. A network card throws away a frame whose CRC is wrong and tells nobody but its own counter, which is one reason why packets go missing. CDs and mobile phones weave their blocks. Newer systems use stronger codes, such as Reed-Solomon and LDPC. Simplified here: a mark can be wrong, but none is ever missing or doubled.', practise: 'LeetCode 136 Single Number (the same trick with ^), 191 Number of 1 Bits, 461 Hamming Distance. In Python, change one byte of a text and compare zlib.crc32() before and after', say: 'When do you repair at the far end, and when do you ask again? Think of a phone call, a file copy and a ship near Mars.', twist: 'Send fewer marks: blocks of 15 with 4 of yours carry 11. What gets worse? And with a CRC of 32 marks you can even search for the one gust that explains it, with no blocks at all. How many gusts would you have to try, and how often would a wrong one fit?' },
    found: ['The far desk sends back its last sheet, and it is the same as yours, mark for mark. Mirela holds both against the lamp to be sure.', 'On the wall behind her hangs a page from the first dark winter. It is one report, written down forty times, each time a little different. Under it stands: "All of these are true somewhere."'],
  },
  {
    id: 'fewer-marks', title: 'Fewer marks', job: 'Send long messages with little oil', place: 'office', storm: .2, need: [1, .97, .97], sizes: ['6 messages', '20 messages, many tide tables', '30 messages, many harbour logs'], par: 336, words: ['Read right', 'Wrong or lost', 'Still to send'],
    brief: ['The storm is over, but the oil is not cheap. "Everybody writes to the far side as if light cost nothing," says Mirela. Sending is safe tonight: no mark is ever wrong. But the messages are long.',
      'Write press(text), which turns a message into a text of 0 and 1, and unpress(marks), which gives the same message back, sign for sign. The two desks share no memory: what unpress must know has to be in the marks, or in your program. Every mark burns oil, and when the oil is gone the rest of the messages stay here.',
      'Some messages are letters. Some are tide tables, where one sign stands thirty times in a row. And the harbour logs say the same sentences again and again, with another ship in them.'], calls: [
      ['press(text)', 'you write this', "text is a message of about 120 signs at dusk, later 480 to 800. Return a text of '0' and '1'"],
      ['unpress(marks)', 'you write this', 'marks is exactly what press() returned. Return the message'],
      ['OIL', 'free', 'How many marks the lamp can send in the whole night: 8.5 for each sign at dusk, 3.5 at midnight, 3.7 in the rush'],
      ['ord(sign), chr(number)', 'part of Python', 'The number of a sign, below 128 tonight, and back'],
      ["f'{n:08b}', int(marks, 2)", 'part of Python', 'A number as 8 marks, and back. A text of more than 64 signs costs 1 tick for each sign you read'],
    ],
    driver: 'while _open():\n    if _far():\n        _said(unpress(_seen()))\n    else:\n        _send(press(_text()))\n',
    start: `# Every sign has a number below 256. Eight marks for each of them.
def press(text):
    return ''.join(f'{ord(sign):08b}' for sign in text)

def unpress(marks):
    text = []
    for i in range(0, len(marks), 8):
        text.append(chr(int(marks[i:i + 8], 2)))
    return ''.join(text)
`,
    setup(r, w) {
      const N = [6, 20, 30][w], kinds = Array.from({ length: N }, (_, i) => w === 0 ? i % 2 : w === 1 ? [0, 1, 0, 1, 2][i % 5] : [0, 2, 0, 2, 0, 1, 2, 0, 2, 0][i % 10]); if (w) shuffle(kinds, r.rnd); const texts = kinds.map(k => message(r, k, w ? 480 + Math.floor(r.rnd() * 240) : 120));
      const signs = texts.reduce((n, t) => n + t.length, 0); r.total = N; r.dawn = signs * 4000 + 1e6;
      r.world = { w, N, OIL: Math.round(signs * OF[w]), signs, rate: OF[w], watch: [3, 10, 15][w], from: 0, i: 0, side: 0, sent: 0, wrong: 0, texts, kinds, packed: [] as string[], hist: [] as { n: number; bad: boolean; kind: string }[], last: null };
    },
    consts: r => ({ OIL: r.world.OIL }),
    api: r => {
      const w = r.world, d = desks(r, n => n <= w.OIL);
      return {
        _open: d.open, _far: () => w.side === 1, _text: () => w.texts[w.i],
        _send: (_v, [x]) => { if (typeof x !== 'string') raise('TypeError', `press() must return a text of 0 and 1, such as '0110', not ${typeName(x ?? null)}. ''.join(pieces) makes one text of many`); const t: string = x, i = t.search(/[^01]/); if (i >= 0) raise('ValueError', `press() must return only the signs 0 and 1, but at place ${i} there is '${t[i]}'`); r.spend(10); w.packed[w.i] = t; d.turn(); return null },
        _seen: () => { r.spend(10); const t: string = w.packed[w.i]; return d.burn(t.length) ? t : '' },
        _said: (vm, [x]) => {
          const want: string = w.texts[w.i], ok = x === want, road = w.i % 40; r.spend(10); let at = 0; if (!ok && typeof x === 'string') while (at < want.length && x[at] === want[at]) at++;
          w.last = { want, got: typeof x === 'string' ? x : null, at, ok, i: w.i }; w.hist.push({ n: Math.round(100 * w.packed[w.i].length / want.length) / 100, bad: !ok, kind: 'LTH'[w.kinds[w.i]] }); if (w.hist.length > 40) w.hist.shift();
          if (ok) { r.good++; r.emit('link', { road: 0, n: 1 + w.i % 39 }) } else { r.lost++; w.wrong++; r.blame(typeof x === 'string' ? `message ${w.i + 1} came out different from sign ${at + 1} on` : `unpress() gave ${vm.repr(x ?? null).slice(0, 30)} for message ${w.i + 1}, not a text`); r.emit('lost', { road }) }
          d.turn(); return null;
        },
      };
    },
    score: r => Math.round(100 * r.world.sent / r.world.signs), unit: 'marks for 100 signs',
    view: r => {
      const w = r.world, l = w.last, i = w.side && l ? l.i : Math.min(w.i, r.total - 1), text: string = w.texts[i], bad = w.side && l && !l.ok; if (w.seen !== i) { w.seen = i; w.grey = said(text); w.top = count(text) }
      const from = bad ? Math.max(0, l.at - 12) : Math.min(120, text.length >> 1), v = [...(bad ? l.got ?? '' : text).slice(from, from + 60)], left = Math.max(0, Math.round(100 - 100 * w.sent / w.OIL));
      return [
        { kind: 'cells', label: bad ? l.got === null ? `Message ${i + 1}: unpress() gave no text` : `Message ${i + 1} as it came out. From the red signs on it is wrong` : `A piece of message ${i + 1}. Grey: the same 4 signs or more stood there before`, v, bad: bad ? v.flatMap((_, k) => from + k >= l.at ? [k] : []) : [], dim: bad ? [] : v.flatMap((_, k) => w.grey[from + k] ? [k] : []) },
        { kind: 'bars', label: `How often each sign stands in message ${i + 1}. It has ${w.top.many} different signs`, v: w.top.v, names: w.top.names },
        { kind: 'bars', label: `Marks for one sign. L letter, T tide, H log. Line: the oil. Red: wrong. Oil left: ${left}%`, v: w.hist.map((h: any) => h.n), names: w.hist.map((h: any) => h.kind), max: Math.max(9, ...w.hist.map((h: any) => h.n)), limit: w.rate, bad: w.hist.flatMap((h: any, k: number) => h.bad ? [k] : []) },
      ];
    },
    hints: ['The last panel has a bar for each message, with its kind below. On average the bars must stay under the line. Which kind stands above it, and what is special about that kind in the first two panels?',
      'In a letter, e and the gap stand on every line, and q hardly ever. Why do they all cost 8 marks? In a tide table and in a harbour log, most signs are grey: the far side has seen them already. What could you send in their place?',
      'If common signs get short codes and rare signs long ones, how does the far side know where a code ends? No code may be the beginning of another one. Joining the two rarest again and again gives such codes. And the far side does not have your table, so it must travel too, or be the same for ever. For the grey signs: "go 47 back and copy 30". A long run is also a copy, from 1 back.',
      '# press:\n#   pieces = signs, and copies (how far back, how many)\n#   count the pieces, with one name for all copies\n#   heap of (count, tie, names); take the two smallest,\n#   put one more mark before every code in them, push the sum\n#   out = the table + the code of each piece + an end sign\n#\n# unpress:\n#   code += marks[at]\n#   if code in names: write the sign, or copy\n#   for _ in range(n): text.append(text[-back])\n#   (one at a time, then a copy may overlap itself)'],
    card: { name: 'Huffman codes, run lengths and LZ77', plain: 'Give common things short codes and rare things long ones, so that no code begins another. And when something was said before, point back to it. Both together are called DEFLATE.', work: 'gzip, zip and PNG are LZ77 plus Huffman codes. HTTP/2 packs its headers with one fixed Huffman table that both sides know. Zstandard, used in Kafka, Linux packages and databases, is a modern child of the same two ideas. LZ4 leaves the short codes out, because it wants speed more than size. A run is only the simplest copy. Simplified here: real formats use much longer look-back, cut long texts into blocks, and store a block as it is when nothing helps.', practise: 'LeetCode 443 String Compression, 394 Decode String. In Python, compare len(zlib.compress(x)) for a letter, a log file and os.urandom(10000)', say: 'Why can no program make every message shorter? And what happens when you press something twice?', twist: 'Your table costs 300 to 400 marks. For a message of 40 signs that is more than it saves. What would you do for a million very short messages of the same kind?' },
    found: ['The last message is across, and there is still oil in the can. Mirela lights a second lamp with it, only to read by.', 'One old message is so short that she shows it to everybody. It is from the far side, sent on the day when the oil there ran out: one mark. "They told us before what it would mean," she says. "It means: still here."'],
  },
  {
    id: 'the-far-light', title: 'The Far Light', job: 'Read what the lighthouse says through the storm', place: 'river', storm: 1, boss: true, need: [1, .85, .75], sizes: ['6 rolls, a calm night', '20 rolls, wind', '40 rolls, storm'], par: 547823, words: ['Read right', 'Missed or false', 'Rolls to read'],
    brief: ['Every clear night the Far Light blinks a great message that nobody can read. But in a storm the same lamp sends small reports about ice, tide and ships. Mirela has them on rolls: one number for the brightness at each look. "That is not noise," she says. "That is somebody talking in a noisy room."',
      'A roll begins with at most 160 looks of darkness. Then come the 16 marks of START, 126 marks of a report, and START again. A bright mark is 1. A mark lasts about LOOKS looks, but the clock of the lamp runs up to 2 in 100 too fast or too slow, different on each roll and steady within it. Every look trembles, fog makes the whole picture slowly brighter and darker, and one cloud may hide the lamp for up to 9 marks.',
      'The 126 marks are 18 blocks of 7, woven: first the first mark of every block, then the second mark of every block, and so on. Count the places in a block from 1. In a whole block, the places of all ones, joined with ^, give 0. Places 3, 5, 6 and 7 carry the report. From 18 blocks that makes 72 marks: 60 of text, written with CODE up to its full stop, and then the 12 of seal().',
      'Return the text of each roll, or None if it cannot be read. A few rolls hold only storm, and there None is right. A false report turns a ship the wrong way. Mirela forgives one in a night.'], calls: [
      ['read_roll(roll)', 'you write this', 'roll is a list of whole numbers, 1,500 to 1,600 looks. Return the report as a text without the full stop, or None. The night has 1,000,000 ticks for each roll'],
      ['START', 'free', 'The list of 16 marks that stands before and after each report. It looks like itself only when it lies exactly on itself'],
      ['LOOKS', 'free', 'How many looks one mark lasts when the clock is right: 8'],
      ['CODE', 'free', "A dict from marks to signs, such as '1100' to 'E'. The sign '.' ends the text. What follows it is filler"],
      ['seal(marks)', 'free', 'The 12 marks that belong to these 60 marks, as a list. If they are not the ones on the roll, something is still wrong'],
      ['show(marks)', 'free', 'Put your list of 126 marks on the board, before any repair, to compare them with what the lamp sent'],
    ],
    driver: 'while _open():\n    _said(read_roll(_roll()))\n',
    start: `# The first bright look is the beginning. Then one look in the middle of every mark.
def read_roll(roll):
    first = 0
    while first < len(roll) - 1 and roll[first] < 100:
        first += 1
    marks = []
    for n in range(126):
        place = first + (len(START) + n) * LOOKS + LOOKS // 2
        marks.append(1 if place < len(roll) and roll[place] > 100 else 0)
    show(marks)
    bits = []
    for b in range(18):
        block = marks[b::18]
        bits += [block[2], block[4], block[5], block[6]]
    text = code = ''
    for bit in bits[:60]:
        code += str(bit)
        if code in CODE:
            if CODE[code] == '.':
                return text
            text += CODE[code]
            code = ''
    return None
`,
    setup(r, w) {
      const N = [6, 20, 40][w], none = new Set(shuffle(Array.from({ length: N }, (_, i) => i), r.rnd).slice(0, [0, 2, 6][w])); r.total = N; r.dawn = N * 1e6;
      r.world = { w, N, i: 0, rolls: Array.from({ length: N }, (_, i) => record(r, w, none.has(i))), allow: 1, wrong: 0, missed: 0, said: [] as { t: string; bad: boolean; none: boolean }[], shown: null, cur: null };
    },
    consts: r => ({ START: new List(START.slice()), LOOKS, CODE: py(new Map([...CODE].map(([c, m]) => [m, c]))) }),
    api: r => {
      const w = r.world;
      return {
        _open: () => r.left > 0,
        _roll: () => { r.spend(10); w.cur = w.rolls[w.i]; w.shown = null; return new List(w.cur.looks.slice()) },
        seal: (_v, [x]) => new List(sealOf(marksIn(x, 'seal', 4 * BITS))),
        show: (_v, [x]) => { w.shown = marksIn(x, 'show', 4 * BITS); return null },
        _said: (vm, [x]) => {
          const c: Roll = w.cur, road = w.i % 40, none = x === null || x === undefined; r.spend(10); if (!none && typeof x !== 'string') raise('TypeError', `read_roll() must return the report as a text, or None. It returned ${vm.repr(x).slice(0, 40)}`);
          const ok = none ? c.text === null : x === c.text; w.said.push({ t: none ? 'None' : String(x).slice(0, 16) || '(empty)', bad: !ok, none }); if (w.said.length > 40) w.said.shift(); w.i++;
          if (ok) { r.good++; r.emit('link', { road: 0, n: 1 + w.i % 39 }) } else { r.lost++; if (none) w.missed++; else w.wrong++; r.blame(none ? `roll ${w.i} said '${c.text}', and you gave None` : `roll ${w.i} ${c.text === null ? 'held only storm' : `said '${c.text}'`}, and you read '${String(x).slice(0, 24)}'`); r.emit('lost', { road }) }
          return null;
        },
      };
    },
    judge: r => { const w = r.world; return w.wrong > w.allow ? `${w.wrong} false reports went out. At most ${w.allow} may` : '' },
    view: r => {
      const w = r.world, c: Roll = w.cur ?? w.rolls[0], n = Math.min(w.i, r.total - 1) + (w.shown || !w.i ? 1 : 0), from = Math.max(0, Math.floor(c.first) - 12), cloud = new Set(c.cloud), none = c.text === null, last = w.said.slice(-8);
      const v = Array.from({ length: BODY }, (_, i) => w.shown ? none ? w.shown[i] ? 1 : 0 : w.shown[i] === c.body[i] ? c.body[i] : 3 : none ? 0 : cloud.has(i) ? 3 : c.body[i]);
      return [
        { kind: 'line', label: `Looks around the first START of a roll, and the lamp behind the storm`, v: c.looks.slice(from, from + 78), v2: c.lamp.slice(from, from + 78).map(x => none ? 70 : 70 + 60 * x) },
        { kind: 'grid', label: none ? 'This roll holds only storm. There is nothing to compare your marks with' : w.shown ? `Your marks, one block in each column. One red heals, two do not. A mark here is ${c.step.toFixed(2)} looks` : 'The marks the lamp sent, one block in each column. Red: under a cloud. show(marks) shows yours', w: BLOCKS, v },
        { kind: 'cells', label: `Your last reports. Red: missed or false. ${w.missed} missed, ${w.wrong} false so far`, v: last.map((x: any) => x.t), bad: last.flatMap((x: any, i: number) => x.bad ? [i] : []) },
      ];
    },
    hints: ['Call show(marks) and look at the columns. Red marks all over: single looks tremble too much. Red from some row on: you and the lamp do not count the same time. A short red piece in one row: that is only a cloud.',
      'You know 16 marks at the start and the same 16 at the end. How could you find the place where the roll looks most like START, even when no single look can be trusted? And when you have both places, what do you know about the clock?',
      'Average 8 looks at every place first. Then add the averages where START has a 1, take away those where it has a 0, and keep the place with the largest sum. Do it again near the expected end. Share the distance between the two into 142 equal marks. Is a mark bright? Compare it with the average of the light around it, some 80 looks on each side, because the fog moves. Then unweave, repair, check with seal(), and read.',
      '# smooth = averages of 8 looks, from running sums\n# first = max(range(160), key=likeness)\n# last  = max(range(near the end), key=likeness)\n# step  = (last - first) / 142\n# for n in range(16, 142):\n#     mean(first + n * step, one step long) > mean(around it)\n# show(marks)\n# for b in range(18):\n#     block = marks[b::18]\n#     # places of all ones, joined with ^ ... turn it over\n# if seal(bits[:60]) != bits[60:]:\n#     return None\n# then CODE, sign by sign, up to the full stop'],
    card: { name: 'A digital receiver: matched filter, clock recovery, error correction', plain: 'Find a known pattern to learn when the message starts and how fast the sender counts. Average before you decide. Unweave, repair, prove, and only then read. Each step may fail a little, because the next one is there to catch it.', work: 'Wi-Fi, GPS, phones, satellites and hard disks all do this chain, millions of times a second. The known pattern is called a preamble or sync word, and comparing with it at every place is correlation, or a matched filter. The same slide-and-compare finds the delay between two price feeds or two microphones. Simplified here: real receivers follow the clock while they listen, keep a number for how sure they are of each mark, and use stronger codes.', practise: 'Write a short text as two tones into a sound file with the wave module of Python, play it, record it with your phone, and read it back. LeetCode 1004 Max Consecutive Ones III and 643 Maximum Average Subarray I train the running sums', say: 'Your receiver returns nothing. In which order do you check its steps, and what would you draw to see which one is broken?', twist: 'Do not throw away how far a mark was from the border. If two marks in a block are doubtful, which pair of changes makes the block whole and costs the least? And why does that rescue rolls that are lost now?' },
    found: ['By morning the storm is gone, and forty rolls lie in a row on the floor of the listening post. The ones with only storm on them Mirela keeps too. "Somebody was silent there," she says. "That is also a report."', 'She turns off every machine in the room, one after another. Then she opens the window, and you hear the sea, and far away a bell on a buoy. "Now," she says.', 'The sky is clear, and the Far Light begins its great message. You know its START by heart now. The marks run through you faster than you can write, and one word stays. The fifth word is LIT.'],
  },
];
