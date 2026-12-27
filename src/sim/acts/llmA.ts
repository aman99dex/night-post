import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { gap, int, num, method, js, py, W, Flt, Host, shuffle } from '../kit.ts';

const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const gauss = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
const items = (x: Val, what: string, f: string): Val[] => x instanceof List || x instanceof Tuple ? x.a : raise('TypeError', `${f}() needs a list of ${what}, not ${typeName(x ?? null)}`);

// ---- in pieces ----
const STEMS = 'lamp harbour light boat mill stone river winter bread window letter keep turn paint build sail wash count mend wait ring hand work door night salt rope bell cart herring anchor lantern'.split(' ');
const ENDS = ',,s,er,ers,ing,ed,less,house,man,ward,yard'.split(','), GLUE = 'the of and to a in is it for on was by with at from not'.split(' ');
/** Names from over the sea. No book in Lowmere has these signs. */
const FAR = 'Ærøby,Žižka,Þórfell,Łódka,Çeşme,Ğazel,Œuvrard,Ñandú,Čapkov,Øystein,☂,☃,♜'.split(',');
const bytes = (s: string) => [...new TextEncoder().encode(s)], decode = (b: number[]) => new TextDecoder().decode(new Uint8Array(b));
const zipf = (r: Run, n: number, s: number) => { let t = 0; for (let i = 1; i <= n; i++) t += i ** -s; let u = r.rnd() * t; for (let i = 1; i < n; i++) if ((u -= i ** -s) < 0) return i - 1; return n - 1 };
const merge = (a: number[], x: number, y: number, z: number) => { const o: number[] = []; for (let i = 0; i < a.length; i++) if (a[i] === x && a[i + 1] === y) { o.push(z); i++ } else o.push(a[i]); return o };
/** The fair measure for the room in the drum: join the most common neighbours again and again, words with the space in front. */
const bestCut = (words: Map<string, number>, joins: number) => {
  const all = [...words].map(([w, n]) => ({ a: bytes(' ' + w), n })), made: [number, number][] = [];
  while (made.length < joins) { const c = new Map<number, number>(); for (const { a, n } of all) for (let i = 1; i < a.length; i++) { const k = a[i - 1] * 1000 + a[i]; c.set(k, (c.get(k) ?? 0) + n) } let b = -1, m = 1; for (const [k, n] of c) if (n > m) { m = n; b = k } if (b < 0) break; const x = Math.floor(b / 1000), y = b % 1000, z = 256 + made.length; made.push([x, y]); for (const w of all) w.a = merge(w.a, x, y, z) }
  return (text: string) => made.reduce((a, [x, y], i) => merge(a, x, y, 256 + i), bytes(text)).length;
};

// ---- how bold ----
/** The hidden language of the mill: in each place of a sentence, the words that a reader accepts, and what comes after them. */
type Spot = { words: string[]; next: (w: string) => string };
const sp = (s: string) => s.split(' '), after: Record<string, string> = { lit: 'LIGHT', mended: 'MEND', opened: 'OPEN', carried: 'LOAD', left: 'PLACE', reached: 'PLACE', crossed: 'PLACE', remembered: 'PLACE' };
const ADJ = sp('old young tired quiet tall small lame cheerful stubborn lonely clever polite'), PEOPLE = sp('keeper baker sailor miller widow captain child clerk ferryman stranger piper doctor');
const SPOTS: Record<string, Spot> = {
  WHO: { words: [...ADJ, ...PEOPLE], next: w => ADJ.includes(w) ? 'PERSON' : 'VERB' }, PERSON: { words: PEOPLE, next: () => 'VERB' },
  VERB: { words: Object.keys(after), next: w => 'the ' + after[w] },
  LIGHT: { words: sp('lamp lantern candle stove torch'), next: () => 'JOIN' }, MEND: { words: sp('net roof boat clock boot'), next: () => 'JOIN' }, OPEN: { words: sp('door window letter gate box'), next: () => 'JOIN' }, LOAD: { words: sp('basket barrel sack ladder trunk'), next: () => 'JOIN' },
  PLACE: { words: sp('harbour river mill chapel market bridge hill garden station cellar orchard lighthouse'), next: () => 'JOIN' },
  JOIN: { words: sp('. and because until'), next: w => w === '.' ? 'OPENING' : w === 'and' ? 'VERB' : 'the REASON' }, OPENING: { words: sp('then soon later meanwhile suddenly finally'), next: () => 'the WHO' },
  REASON: { words: sp('wind rain snow fog frost storm tide moon'), next: () => 'HOW' }, HOW: { words: sp('came turned fell stopped changed passed began returned'), next: () => 'JOIN' },
  FERRY: { words: sp('six seven eight nine ten'), next: () => 'from PIER' }, PIER: { words: sp('north south east west'), next: () => 'pier CARGO' }, CARGO: { words: sp('with without after before'), next: () => 'CARRIES' }, CARRIES: { words: sp('salt coal bread mail tar'), next: () => 'END' }, END: { words: sp('. today daily only'), next: () => 'FERRY' },
};
for (const s of ['the LIGHT', 'the MEND', 'the OPEN', 'the LOAD', 'the PLACE', 'the REASON', 'the WHO', 'from PIER', 'pier CARGO']) { const [w, n] = s.split(' '); SPOTS[s] = { words: [w], next: () => n } }
const VOCAB = [...new Set(Object.values(SPOTS).flatMap(s => s.words))], HOME = new Map<string, Spot>(); for (const s of Object.values(SPOTS)) for (const w of s.words) if (!HOME.has(w)) HOME.set(w, s);
/** Words that a reader might still accept in a spot. The mill does not offer them there, so that a strange word is always really strange. */
const NEAR: Record<string, string> = { WHO: 'THING PLACE REASON', PERSON: 'THING PLACE REASON WHO', VERB: 'HOW', JOIN: 'OPENING END', OPENING: 'the LIGHT', REASON: 'THING PLACE WHO', HOW: 'VERB' };
const THING = 'LIGHT MEND OPEN LOAD PLACE WHO', kin = (k: string) => new Set((k in NEAR ? NEAR[k] : THING.includes(k) ? THING : k.startsWith('the ') ? 'JOIN OPENING END' : '').replace('THING', THING).split(/ (?=[A-Z]|the)/).filter(Boolean).flatMap(x => SPOTS[x === 'the' ? 'the LIGHT' : x]?.words ?? []));
const TALES = ['one evening the', 'last winter the', 'long ago the', 'before dawn the', 'in Lowmere the'], NOTICE = 'the next ferry leaves at', AGAIN = 4, SAME = 10;
type Told = { id: number; words: string[]; bad: number[]; why: string; notice: boolean };
/** Which spot comes next after these words, and the first word that no reader accepts. A strange word is read as if it stood where it belongs. */
const readTale = (start: number, notice: boolean, words: string[]) => { let at = notice ? 'FERRY' : 'WHO', mad = -1; for (let i = start; i < words.length; i++) { const w = words[i], s = SPOTS[at]; if (s.words.includes(w)) at = s.next(w); else { if (mad < 0) mad = i; at = (HOME.get(w) ?? SPOTS.HOW).next(w) } } return { at, mad } };

// ---- where it stands ----
const WIDE = 16, SHARP = 4, SAID = sp('lamp boat rope bell coal salt bread net crate door key mast tar cork nail lens wheel brush glass wool flag pump oar bucket hinge chain drum hook plank stove sail anchor letter ladder barrel candle cup saw belt map');
/** A word of a telegram, by its number in the list of words. pointed: about where the question says it stands. spot: where it stands. */
type Wire = { words: number[]; what: number; pointed: number; spot: number; at: number; due: number; order: number[] };
type Look = { t: Wire; n: number; share: number[]; top: number; ok: boolean };
/** Rows in which every pair of neighbours, and every pair of i and i + 8, has length 1. So all common ways to pair the numbers work equally well. */
const makeRows = (r: Run, n: number) => {
  const out: number[][] = [], dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
  for (let tries = 0; out.length < n; tries++) { const a = Array.from({ length: 4 }, () => 2 * Math.PI * r.rnd()), b = a.map(x => (r.rnd() < .5 ? 1 : -1) * x + (r.rnd() < .5 ? 1 : -1) * Math.PI / 2), row = [...a, ...b].flatMap(x => [dp(Math.cos(x), 4), dp(Math.sin(x), 4)]); if (tries > 9000 || out.every(o => dot(o, row) < 4.5)) out.push(row) }
  return out;
};
const long8 = (b: number[]) => { const big = Math.max(...b.map(Math.abs)), a = big > 0 && Number.isFinite(big) ? b.map(x => x / big) : b.map(() => 0); let s = 0; for (const x of a) s += x * x; const k = s > 0 ? Math.sqrt(8 / s) : 0; return a.map(x => x * k) };
const fitOf = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < WIDE; i++) s += a[i] * b[i]; return s };
const rowOf = (x: Val, f: string): number[] => { const a = x === null || x === undefined ? raise('TypeError', `${f} is None. It must be a list of ${WIDE} numbers`) : x instanceof List || x instanceof Tuple ? x.a : raise('TypeError', `${f} must be a list of ${WIDE} numbers, not ${typeName(x)}`); if (a.length !== WIDE) raise('ValueError', `${f} must have ${WIDE} numbers, but it has ${a.length}`); return a.map((v: Val, i: number) => num(v, `number ${i} of ${f}`)) };

// ---- small change ----
/** A table of numbers, row after row. */
class Tab { h: number; w: number; v: number[]; constructor(h: number, w: number, v: number[] = new Array(h * w).fill(0)) { this.h = h; this.w = w; this.v = v } }
const timesTab = (a: Tab, b: Tab) => { const A = a.v, B = b.v, O: number[] = [], n = a.h, m = a.w, w = b.w; for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { let t = 0; for (let k = 0, p = i * m, q = j; k < m; k++, p++, q += w) t += A[p] * B[q]; O.push(t) } return new Tab(n, w, O) };
const randTab = (r: Run, h: number, w: number, size: number) => { const t = new Tab(h, w); for (let i = 0; i < t.v.length; i++) t.v[i] = gauss(r) * size; return t };
const plusTab = (a: Tab, b: Tab, by: number) => { const A = a.v, B = b.v, O: number[] = []; for (let i = 0; i < A.length; i++) O.push(A[i] + by * B[i]); return new Tab(a.h, a.w, O) };
/** n rows of d numbers whose columns do not lean on each other, so that every step of learning works equally well for all of them. */
const balanced = (r: Run, n: number, d: number) => { const t = randTab(r, n, d, 1); for (let j = 0; j < d; j++) { const at = (i: number, k: number) => t.v[i * d + k]; for (let k = 0; k < j; k++) { let s = 0; for (let i = 0; i < n; i++) s += at(i, j) * at(i, k); for (let i = 0; i < n; i++) t.v[i * d + j] -= s / n * at(i, k) } let s = 0; for (let i = 0; i < n; i++) s += at(i, j) ** 2; const m = Math.sqrt(n / s); for (let i = 0; i < n; i++) t.v[i * d + j] *= m } return t };
/** An accent: a few patterns, each one column of numbers times one row of numbers. */
const accent = (r: Run, d: number, rank: number) => { let sum = new Tab(d, d); const used: number[][][] = [[], []]; for (let k = 0; k < rank; k++) { const [u, v] = used.map(old => { const a = Array.from({ length: d }, () => gauss(r) ** 3); for (const o of old) { const s = a.reduce((t, x, i) => t + x * o[i], 0); a.forEach((x, i) => a[i] = x - s * o[i]) } const l = Math.sqrt(a.reduce((t, x) => t + x * x, 0)); const x = a.map(y => y / l); old.push(x); return x }); const s = 1.05 * 1.35 ** k * (1 + .05 * r.rnd()); sum = plusTab(sum, timesTab(new Tab(d, 1, u), new Tab(1, d, v)), s) } return sum };
type Town = { name: string; real: Tab; kept: Tab | null; numbers: number; right: number; wrong: number; h: Host };
const FINE = .1;

export const llmA: Night[] = [
  {
    id: 'in-pieces', place: 'river', storm: .2, words: ['Ground', 'Did not fit', 'On the stairs'], unit: 'pieces',
    title: 'In pieces', job: 'Cut every letter into few pieces', need: [1, .92, .92], sizes: ['12 letters, 20 joins', '40 letters, 50 joins', '100 letters, 80 joins'], par: 1978,
    brief: ['On the quay of Lowmere stands a mill that grinds words instead of corn. You pour a text in at the top, and below, one more word drops out. Its keeper is Caspian Lorne. He collects the endings of words and has a small drawer for each. "Beginnings are easy," he says. "Everybody has one."', 'The mill knows no words. It takes pieces, and every piece is a number. The pieces 0 to 255 are plain marks, and every text in the world can be spelled with them. join(a, b) makes one new piece out of two old ones. You can do this JOINS times in one night, and a new piece can be used for all letters.', 'BOOK holds lines that people used to write here. Learn from it. Then send each letter as a list of pieces that spells its text exactly, with no more than letter.room pieces, before letter.due. The letters use words that never stood in the book, and now and then a name from over the sea.'], calls: [...W, ['BOOK', 'free', 'The old lines, a list of texts. Each has at most 63 letters'], ['JOINS', 'free', 'How many new pieces the mill has room for tonight'], ['marks(text)', '1 tick a mark', 'The plain marks of a text, a list of numbers from 0 to 255. A space is 32. A sign such as é or ☂ takes two or three marks'], ['join(a, b)', '20 ticks', 'Make a new piece that means a and then b. Gives its number. The same pair again gives the same number and uses no room'], ['spell(piece)', 'free', 'The text of a piece, to look at'], ['letter.text, letter.room', 'part of a letter, free', 'What it says, and how many pieces fit into the drum'], ['send(letter, pieces)', '1 tick a piece', 'Pour the letter in, as a list of pieces']],
    start: `# Every mark is a piece. Nothing can go wrong with that.
while is_open():
    wait()
    letter = take()
    send(letter, marks(letter.text))
`,
    setup(r, w) {
      const L = [40, 160, 420][w], N = [12, 40, 100][w], J = [20, 50, 80][w], S = [8, 14, 20][w], stems = shuffle(STEMS.slice(), r.rnd).slice(0, S), ends = ENDS.slice(0, [6, 8, 10][w]);
      const word = (fresh: boolean) => r.rnd() < .4 ? GLUE[zipf(r, GLUE.length, 1)] : fresh ? pick(r, stems) + pick(r, ends) : stems[zipf(r, S, .7)] + ends[zipf(r, ends.length, .8)];
      const line = (n: number, fresh: number) => Array.from({ length: n }, () => word(r.rnd() < fresh)).join(' '), short = (s: string) => { while (s.length > 63) s = s.slice(0, s.lastIndexOf(' ')); return s };
      const book = Array.from({ length: L }, () => short(line(8, 0))), count = new Map<string, number>(); for (const l of book) for (const x of l.split(' ')) count.set(x, (count.get(x) ?? 0) + 1);
      const cut = bestCut(count, J), span = [4000, 250000, 1200000][w];
      for (let i = 0; i < N; i++) { const at = span * i / N; let text = short(line(w ? 9 : 6, .5)); if (w && r.rnd() < .3) { const a = text.split(' '); a[Math.floor(r.rnd() * a.length)] = pick(r, FAR); text = a.join(' ') } const b = bytes(text).length; r.letter(at, at + [400000, 700000, 900000][w], i % 40, { text, room: w ? Math.ceil(cut(text) * 1.1) + 1 : b + 5 }) }
      r.world = { book: new List(book), J, made: [] as { a: number; b: number }[], spell: Array.from({ length: 256 }, (_, i) => [i]), cur: null, full: [] as number[], used: 0 }; r.dawn = span + [420000, 720000, 950000][w];
    },
    consts: r => ({ BOOK: r.world.book, JOINS: r.world.J }),
    api: r => {
      const w = r.world, piece = (x: Val, f: string): number => { const n = int(x, `a piece in ${f}()`); if (n < 0 || n >= w.spell.length) raise('ValueError', `there is no piece ${n}. The marks are 0 to 255${w.spell.length > 256 ? `, your joins are 256 to ${w.spell.length - 1}` : ', and you have not joined anything yet'}`); return n };
      const text = (x: Val, f: string): string => typeof x === 'string' ? x : raise('TypeError', `${f}() needs a text, not ${typeName(x ?? null)}`);
      return {
        marks: (_v, [t]) => { const s = text(t, 'marks'); r.spend(s.length); const b = bytes(s); r.spend(b.length - s.length > 0 ? b.length - s.length : 0); return new List(b) },
        spell: (_v, [p]) => decode(w.spell[piece(p, 'spell')]),
        join: (_v, [a, b]) => { const x = piece(a, 'join'), y = piece(b, 'join'), old = w.made.findIndex((m: any) => m.a === x && m.b === y); r.spend(20); if (old >= 0) return 256 + old; if (w.made.length >= w.J) raise('RuntimeError', `the mill has room for ${w.J} joins, and you have used all of them`); w.made.push({ a: x, b: y }); w.spell.push([...w.spell[x], ...w.spell[y]]); if (w.made.length % 5 === 0) r.emit('link', { road: w.made.length % 40, n: (w.made.length * 7) % 40 }); return w.spell.length - 1 },
        send: (_v, [h, p]) => {
          const l = r.held(h), a = items(p, 'pieces', 'send').map(x => piece(x, 'send')), room: number = l.h.at.room; r.spend(Math.max(1, a.length)); const out = a.flatMap(x => w.spell[x]), want = bytes(l.h.at.text), same = out.length === want.length && out.every((x, i) => x === want[i]);
          w.cur = { id: l.h.at.id, a, room, same }; w.used += a.length; w.full.push(same ? Math.round(100 * a.length / room) : -1);
          if (!same) { r.blame(`letter ${l.h.at.id}: your pieces spell '${decode(out).slice(0, 34)}', but the letter says '${l.h.at.text.slice(0, 34)}'`) } else if (a.length > room) r.blame(`letter ${l.h.at.id} came in ${a.length} pieces, but the drum has room for ${room}`);
          if (!same || a.length > room) { l.state = 'gone'; r.lost++; r.emit('lost', { road: l.road }) } else r.deliver(l, l.road); return null;
        },
      };
    },
    score: r => r.world.used,
    view: r => {
      const w = r.world, c = w.cur, show = (p: number) => decode(w.spell[p]).replaceAll(' ', '_'), over = c && c.a.length > c.room, at = over ? Math.max(0, Math.min(c.a.length - 20, c.room - 8)) : 0, a: number[] = c ? c.a.slice(at, at + 20) : [], from = Math.max(0, w.full.length - 24), full: number[] = w.full.slice(from), made = w.made.slice(-8);
      return [
        { kind: 'cells', label: c ? `Letter ${c.id}: ${many(c.a.length, 'piece')}, room for ${c.room}${c.a.length > 20 ? `, seen from number ${at + 1}` : ''}. _ is a space${!c.same ? '. Red: wrong text' : over ? '. Red: does not fit' : ''}` : 'No letter ground yet', v: a.map(show), bad: c && (!c.same || over) ? a.map((_, i) => i).filter(i => !c.same || at + i >= c.room) : [] },
        { kind: 'cells', label: `Your newest joins, ${w.made.length} of ${w.J} made`, v: made.map((m: any) => show(m.a) + ' + ' + show(m.b)) },
        { kind: 'bars', label: 'How full the drum was, in percent, for the last letters. Red: over 100, or wrong text', v: full.map(x => x < 0 ? 0 : x), limit: 100, bad: full.flatMap((x, i) => x < 0 || x > 100 ? [i] : []) },
      ] as Panel[];
    },
    hints: ['One mark, one piece: that is always right and always long. Look at the first panel. Which neighbours do you see again and again?', 'You could make a piece for each common word. Count what that costs: a word of seven marks needs six joins, and a new word made of known parts still falls into single marks. Is there something smaller than a word that many words share?', 'Join the two neighbours that stand together most often in the book. Now the book looks different, so count again, with the new piece in it, and join again. Look at the spaces too: nearly every word brings one, and a piece can begin with it. You do not have to read the whole book for each join. The word "the" stands there hundreds of times: count it once, and remember how often.', 'often = Counter(...)               # \' lamp\' -> how often, with its space\nwords = [(marks(word), n) for word, n in often.items()]\norder = []\nfor _ in range(JOINS):\n    pairs = Counter()\n    # for each word: each pair of neighbours counts n times\n    a, b = max(pairs, key=pairs.get)\n    order.append((a, b, join(a, b)))\n    words = [...]                  # put the new piece in\n\n# a letter: take its marks and do the same joins again,\n# in the same order'],
    card: { name: 'Byte pair encoding (BPE)', plain: 'Start with single bytes. Again and again, join the most common pair of neighbours into a new piece. Common words end up as one piece, rare words as a few known parts, and a sign that nobody has seen before still works, because it falls back to bytes.', work: 'The GPT and Llama models read text this way. GPT-2 made 50,000 joins on top of 256 bytes, newer models have 100,000 to 200,000 pieces. They learn on many gigabytes of text, first cut it with a pattern so that no piece crosses from one word into the next, and glue the space to the front of the word as you did. You pay for models by the piece, called a token, and the context window is counted in tokens. A language that was rare in the learning text needs more tokens for the same letter.', practise: 'Write the learning and the cutting in 60 lines of plain Python for any text file. Then install tiktoken, cut the same sentence, and compare. Try a word with a spelling mistake and a line of Hindi', say: 'Why is it hard for a language model to count the letters in a word? And why can a space at the end of a prompt change the answer?', twist: 'You counted all pairs again after each join. Only the words with the new piece in them changed. Keep the counts and repair just those: how much faster is it with 50,000 joins? Real tokenisers do this. And cutting by the longest known piece gives almost the same number of pieces here, but not always the same ones. A model that learned with one way of cutting is confused by the other.' },
    found: ['The last letter goes in, and below a small wooden word drops into the tray: "home". Caspian turns it over. "It says that a lot in the evening," he says.', 'He opens a new drawer for you and writes on it: "ward". Harbourward, riverward, homeward. "You found that one by counting," he says. "I needed thirty years and a ladder."'],
  },
  {
    id: 'how-bold', place: 'office', storm: .3, words: ['Well told', 'Nobody liked it', 'Still waiting'],
    title: 'How bold', job: 'Choose the next word, again and again', need: [.85, .78, .8], sizes: ['8 short texts', '30 longer texts', '60 long texts'], par: 364117,
    brief: ['The mill does not drop one word. It drops a whole list, with a score for each: how well it would fit next. Somebody must choose. People come to the window of the mill house for two kinds of text, and until now Caspian has chosen by hand. He is tired.', 'A notice must be true. The mill knows the ferries, and what it finds most likely is what is so. A tale must please. Every word has to make sense where it stands. Readers forgive one line that comes twice, that is four words in a row which already stood in the tale. They do not forgive a second one. And if a tale begins with the same ten words as an earlier tale tonight, they know it already and go home.', 'Begin with request.start, choose word after word until the text has request.length words, and tell() it before request.due. OLD holds 40 old choices with the words that readers liked at that place. It may show you how far down the list one can go.'], calls: [...W, ['scores(words)', '10 ticks', 'What could come after these words: a list of (word, score), the best first. A score that is 1 higher means 2.718 times as likely, so math.exp(score) compares them'], ['tell(request, words)', '10 ticks', 'Hand over the finished text, a list of words with request.start at the front'], ['request.kind', 'part of a request, free', '\'notice\' or \'tale\''], ['request.start, request.length', 'part of a request, free', 'The first words, a tuple, and how many words the whole text must have'], ['OLD', 'free', '40 old choices. old.scores is a list as from scores(), old.liked holds the words that readers accepted there'], ['import random', 'free', 'random.random() and random.choices(words, weights)']],
    start: `# The mill knows best, so always take its best word.
while is_open():
    wait()
    request = take()
    words = list(request.start)
    while len(words) < request.length:
        best = scores(words)[0]
        words.append(best[0])
    tell(request, words)
`,
    setup(r, w) {
      const N = [8, 30, 60][w], len = [9, 26, 36][w], like: Record<string, Map<string, number>> = {};
      for (const [k, s] of Object.entries(SPOTS)) {
        const notice = ['FERRY', 'PIER', 'CARGO', 'CARRIES', 'END'].includes(k), tail = .065 + .023 * r.rnd(), g = shuffle(s.words.slice(), r.rnd).map((x, i) => [x, notice ? [1, .5, .3, .2, .1][i] : Math.exp(gauss(r) * .35)] as [string, number]), near = kin(k), b = VOCAB.filter(x => !s.words.includes(x) && !near.has(x)).map(x => [x, Math.exp(gauss(r) * 1.5)] as [string, number]), sum = (a: [string, number][]) => a.reduce((t, x) => t + x[1], 0), sg = sum(g), sb = sum(b);
        const m = like[k] = new Map<string, number>(), lift = r.rnd() * 6 - 2; for (const [x, v] of g) m.set(x, Math.log(v / sg * (1 - tail)) + lift); const low = .18 * (1 - tail) * Math.min(...g.map(x => x[1])) / sg; for (const [x, v] of b) m.set(x, Math.log(Math.min(low, v / sb * tail)) + lift);
      }
      const spots = Object.keys(SPOTS), list = (m: Map<string, number>) => new List([...m].sort((a, b) => b[1] - a[1]).map(([x, v]) => new Tuple([x, new Flt(dp(v, 3))])));
      // Only some places are shown, so that looking a place up in OLD is no way around the shares.
      const rest = shuffle(spots.filter(x => !['WHO', 'JOIN', 'FERRY', 'PIER', 'CARGO', 'CARRIES', 'END'].includes(x)), r.rnd).slice(0, 8), old = Array.from({ length: 40 }, (_, i) => { const k = ['WHO', 'JOIN', ...rest][i % 10]; return new Host('old choice', { scores: list(like[k]), liked: new Tuple(SPOTS[k].words.slice()) }) });
      const gapT = [5000, 20000, 30000][w]; const bill = shuffle(Array.from({ length: N }, (_, i) => w ? i < N * .3 : i % 2 === 1), w ? r.rnd : () => .999); let t = 500, tale = 0; for (let i = 0; i < N; i++) { const notice = bill[i], start = sp(notice ? NOTICE : TALES[w ? Math.floor(r.rnd() * TALES.length) : tale++ % 5]); r.letter(t, t + [60000, 120000, 200000][w], i % 40, { kind: notice ? 'notice' : 'tale', start: new Tuple(start), length: start.length + (notice ? 7 : len) }, 'request'); t += 1 + gap(r, gapT) }
      r.world = { like, list, old: new List(old), begun: new Map<string, number>(), told: [] as Told[], now: null, words: [] as string[] }; r.dawn = t + [65000, 130000, 220000][w];
    },
    consts: r => ({ OLD: r.world.old }),
    api: r => {
      const w = r.world, texts = (x: Val, f: string): string[] => { const a = items(x, 'words', f); if (a.length > 400) raise('ValueError', `${f}() reads at most 400 words`); return a.map((v: Val) => typeof v === 'string' ? v : raise('TypeError', `every word in ${f}() must be a text, not ${typeName(v)}`)) };
      return {
        scores: (_v, [x]) => {
          const a = texts(x, 'scores'); r.spend(10); const notice = a.slice(0, 5).join(' ') === NOTICE, from = notice ? 5 : 3; const { at } = readTale(from, notice, a), m: Map<string, number> = new Map(w.like[at]);
          // What stood after the same two words before looks better each time. This is how loops begin.
          const n = a.length; for (let i = 2; i < n; i++) if (a[i - 2] === a[n - 2] && a[i - 1] === a[n - 1] && m.has(a[i])) m.set(a[i], m.get(a[i])! + 1.6);
          w.now = { m, at, notice }; w.words = a; return w.list(m);
        },
        tell: (_v, [h, x]) => {
          const l = r.held(h, 'tell'), a = texts(x, 'tell'), o = l.h.at, start: string[] = o.start.a, notice = o.kind === 'notice', fail = (why: string, bad: number[], short: string) => { w.told.push({ id: o.id, words: a, bad, why: short, notice }); r.blame(`${o.kind} ${o.id}: ${why}`); l.state = 'gone'; r.lost++; r.emit('lost', { road: l.road }); return null }; r.spend(10);
          if (start.some((v, i) => a[i] !== v)) raise('ValueError', `the ${o.kind} must begin with '${start.join(' ')}'`); if (a.length !== o.length) raise('ValueError', `this ${o.kind} needs ${o.length} words, but you gave ${a.length}`); const odd = a.slice(start.length).find(v => !VOCAB.includes(v)); if (odd !== undefined) raise('ValueError', `the mill has no word '${odd.slice(0, 20)}'. Use the words from scores()`);
          if (notice) { let at = 'FERRY'; for (let i = start.length; i < a.length; i++) { const top = [...w.like[at] as Map<string, number>].reduce((m, e) => e[1] > m[1] ? e : m)[0]; if (a[i] !== top) return fail(`it says '${a[i]}', but the truth is '${top}'`, [i], 'not true'); at = SPOTS[at].next(top) } w.told.push({ id: o.id, words: a, bad: [], why: '', notice }); r.deliver(l, l.road); return null }
          const { mad } = readTale(start.length, false, a); if (mad >= 0) return fail(`'${a.slice(Math.max(0, mad - 3), mad + 1).join(' ')}' makes no sense`, [mad], 'mad: ' + a[mad]);
          const seen = new Set<string>(); let line = ''; for (let i = AGAIN - 1; i < a.length; i++) { const k = a.slice(i - AGAIN + 1, i + 1).join(' '); if (seen.has(k)) { if (line) return fail(`it says '${line}' again, and then '${k}' again`, Array.from({ length: AGAIN }, (_, q) => i - q), 'in circles'); line = k } seen.add(k) }
          const k = a.slice(0, SAME).join(' '), was = w.begun.get(k); if (was !== undefined) return fail(`it begins with the same ${SAME} words as tale ${was}`, Array.from({ length: SAME }, (_, q) => q), 'known already'); w.begun.set(k, o.id); w.told.push({ id: o.id, words: a, bad: [], why: '', notice }); r.deliver(l, l.road); return null;
        },
      };
    },
    view: r => {
      const w = r.world, told: Told[] = w.told, last = [...told].reverse().find(t => t.why), now = w.now, top = now ? [...now.m as Map<string, number>].sort((a, b) => b[1] - a[1]) : [], sum = top.reduce((s, e) => s + Math.exp(e[1]), 0) || 1, fine = (x: string, i: number) => now.notice ? i === 0 : SPOTS[now.at].words.includes(x), odd = top.filter((e, i) => !fine(e[0], i)), row = top.slice(0, 7), a = last ? Math.max(0, Math.min(...last.bad) - 4) : 0, part = last ? last.words.slice(a, a + 8) : [], pct = (a: [string, number][]) => dp(100 * a.reduce((s, e) => s + Math.exp(e[1]), 0) / sum, 1);
      return [
        { kind: 'bars', label: now ? `Chance after '${w.words.slice(-2).join(' ')}', in percent. Bright: ${now.notice ? 'true' : 'makes sense'}. Red: all wrong ones together` : 'No word chosen yet', v: now ? [...row.map(e => pct([e])), pct(odd)] : [], names: now ? [...row.map(e => e[0]), many(odd.length, 'wrong one')] : [], mark: now ? row.flatMap((e, i) => fine(e[0], i) ? [i] : []) : [], bad: now && odd.length ? [7] : [] },
        { kind: 'cells', label: last ? `${last.notice ? 'Notice' : 'Tale'} ${last.id} failed: ${last.why}. Red: the words that did it` : 'No text has failed yet', v: part, bad: last ? last.bad.map(i => i - a).filter(i => i >= 0 && i < part.length) : [] },
        { kind: 'cells', label: 'What people said about the last texts. Red: they went home', v: told.slice(-8).map(t => t.why || (t.notice ? 'true' : 'liked')), bad: told.slice(-8).flatMap((t, i) => t.why ? [i] : []) },
      ];
    },
    hints: ['Read the red line on the board. When you always take the best word, the tale walks in circles. The mill likes what it has already said, and more so each time. And two tales with the same start are the same tale.', 'So let chance decide. Now the harbour master lights the salt. Turn the scores into shares that add up to 1 and look at OLD. How much do all the words together get that no reader liked? Each of them is rare. How many words do you draw for one tale?', 'The good words are always at the top, but not always equally many: sometimes one, sometimes twenty. A fixed number is too many in one place and too few in another. What stays the same from place to place is their share of the whole. Cut there, and draw among the rest. For the circles, remember which word already followed which three words. And ask yourself whether a notice should be drawn at all.', 'row = scores(words)\nweight = [math.exp(score) for word, score in row]\ngoal = ... * sum(weight)\nkeep = []\n# go down the list until the kept weights reach the goal\n# leave out a word that would make the same four words again\nword = random.choices(...)[0]'],
    card: { name: 'Sampling: temperature, top-k, top-p, repetition', plain: 'A language model gives a score for every possible next word, and the program around it chooses. Always the best is safe, dull, and runs in circles. Drawing from everything is lively and sometimes mad. Top-p keeps the smallest group of words that holds, say, 90 percent of the chance, and draws only there.', work: 'Every model API has these settings. Top-k keeps a fixed number of words. Top-p, also called nucleus sampling, lets the number change from place to place. Temperature divides the scores before they become shares: below 1 the best words win more often, above 1 the rare ones do. Facts, code and forms want little freedom, stories want more. Penalties for repeated words help against circles, but a strong one also forbids "the". In the game the scores come from a small set of sentence rules, not from learning, and the pull towards circles is a fixed bonus. A real mill has a hundred thousand words, and its best word is not always true.', practise: 'LeetCode 528 Random Pick with Weight. Then write softmax with temperature, top_k and top_p for a list of ten scores in numpy, and draw 1,000 times with each setting', say: 'A support bot invents a wrong phone number now and then. Which sampling settings would you look at, and why can they not solve the problem alone?', twist: 'Half the temperature without any cut, but with your guard against circles, also works tonight. Compare: which tales become more alike? And there is a third way, min-p: keep each word that has at least a tenth of the chance of the best one. In which places does it choose differently from top-p?' },
    found: ['At midnight there is a queue at the window. A child wants the tale of the widow who carried a ladder to the moon. "Not that one," says Caspian. "Nobody has carried a ladder that far. But she did cross the bridge."', 'He looks at the pile of notices. All true, all dull. "That is how a ferry should be," he says.'],
  },
  {
    id: 'where-it-stands', place: 'network', storm: .35, words: ['Found', 'Looked elsewhere', 'On the wire'],
    title: 'Where it stands', job: 'Tell the mill where each word stands', need: [1, .9, .9], sizes: ['12 telegrams of 24 words', '24 telegrams of 160 words', '24 telegrams of 500 words'], par: 524574,
    brief: ['The mill reads all words of a telegram in the same moment. That makes it quick and a little stupid. "The boat waits for Ada" and "Ada waits for the boat" are the same telegram to it. It knows which words are there. It does not know where.', 'Every word is a row of 16 numbers. Write place(row, at). It gives back a row of 16 numbers that still says which word it is, and also says that it stands at place at. There is one question for each telegram, for example: the lamp, at about place 40. The mill calls place() for every word and for the question too, all mixed up. Then it makes all rows equally long and compares the question with each word: multiply number by number, add up. The better the fit, the more of its look a word gets.', 'At least half of the look must fall on the right lamp. From midnight on the same word stands in a telegram many times, but never two of them closer than 5 places. And people count badly: the question may be one place off. Long telegrams come later. The same place() must do for all of them.'], calls: [['place(row, at)', 'you write this', 'Return a list of 16 numbers: this word, at this place'], ['row', 'part of place()', 'A tuple of 16 numbers between -1 and 1'], ['at', 'part of place()', 'The place in the telegram: 0, 1, 2 and so on. Tonight\'s longest has 500 words'], ['fit(row, other)', '16 ticks', 'How well two rows fit after the mill has made them equally long. A row fits itself with 8. A fit that is 1 higher gets about 55 times the look'], ['LAMP', 'free', 'The row of the word lamp, to try things with print()'], ['import math', 'free', 'math.sin(x), math.cos(x) and friends']],
    driver: 'for _i in range(61):\n    _try(_i, place(_lamp(), _i))\nwhile _next():\n    _read([place(_row, _at) for _row, _at in _rows()])\n',
    start: `# A row says what a word means. Is that not enough?
def place(row, at):
    return row
`,
    setup(r, w) {
      const N = [12, 24, 24][w], n = [24, 160, 500][w], step = [1500, 9000, 34000][w], rows = makeRows(r, SAID.length), wires: Wire[] = [];
      for (let i = 0; i < N; i++) {
        const what = Math.floor(r.rnd() * SAID.length), others = SAID.map((_, j) => j).filter(j => j !== what), words = w ? Array.from({ length: n }, () => pick(r, others)) : shuffle(others.slice(), r.rnd).slice(0, n), copies = w ? [0, 7, 14][w] : 0, spot = 1 + Math.floor(r.rnd() * (n - 2)), spots = [spot];
        for (let c = 0, tries = 0; c < copies && tries < 999; tries++) { const q = c < 2 ? spot + (r.rnd() < .5 ? -1 : 1) * (5 + Math.floor(r.rnd() * 25)) : Math.floor(r.rnd() * n); if (q >= 0 && q < n && spots.every(o => Math.abs(o - q) >= 5)) { spots.push(q); c++ } }
        for (const q of spots) words[q] = what; wires.push({ words, what, pointed: spot + (w ? Math.floor(r.rnd() * 3) - 1 : 0), spot, at: i * step, due: i * step + step * 8, order: shuffle(Array.from({ length: n + 1 }, (_, k) => k), r.rnd) });
      }
      r.total = N; r.dawn = N * step + step * 10; r.world = { rows, list: rows.map(row => new Tuple(row.map(x => new Flt(x)))), wires, i: -1, probe: [] as number[][], look: null, done: [] as number[], step };
    },
    consts: r => ({ LAMP: r.world.list[0] }),
    api: r => {
      const w = r.world, now = (): Wire => w.wires[w.i] ?? raise('RuntimeError', 'no telegram has come yet');
      return {
        fit: (_v, [a, b]) => { r.spend(16); return new Flt(dp(fitOf(long8(rowOf(a, 'the first row')), long8(rowOf(b, 'the second row'))), 4)) },
        _lamp: () => w.list[0], _try: (_v, [i, x]) => { w.probe[i as number] = long8(rowOf(x, 'the row from place()')); return null },
        _next: vm => { if (r.left <= 0 || w.i + 1 >= w.wires.length) return false; const d = w.wires[++w.i].at - vm.now; if (d > 0) { r.waited += d; vm.sleep(d) } r.emit('arrive', { id: w.i + 1 }); return true },
        /** The words and the question in mixed order, so that place() cannot tell which call is the question. */
        _rows: () => { const t = now(), n = t.words.length; return new List(t.order.map(k => new Tuple(k < n ? [w.list[t.words[k]], k] : [w.list[t.what], t.pointed]))) },
        _read: (vm, [m]) => {
          const t = now(), marked: number[][] = []; (m as List).a.forEach((x, k) => marked[t.order[k]] = long8(rowOf(x, 'the row from place()'))); const ask = marked.pop()!; if (w.look?.t === t) raise('RuntimeError', 'that telegram was read already'); r.spend(20);
          const f = marked.map(x => SHARP * fitOf(ask, x)), top = Math.max(...f), e = f.map(x => Math.exp(x - top)), sum = e.reduce((a, b) => a + b, 0), share = e.map(x => x / sum), ok = share[t.spot] >= .5, road = w.i % 40, late = vm.now > t.due; let best = t.spot === 0 ? 1 : 0; share.forEach((x, i) => { if (i !== t.spot && x > share[best]) best = i });
          w.look = { t, n: w.i + 1, share, top: best, ok }; w.done.push(ok ? late ? 3 : 4 : 3);
          if (!ok) { r.lost++; r.blame(`telegram ${w.i + 1}: '${SAID[t.what]}' at place ${t.spot} got ${Math.round(100 * share[t.spot])}% of the look. ${share[best] < .1 ? `No word got more than ${dp(100 * share[best], 1)}%, so many places look alike` : `'${SAID[t.words[best]]}' at place ${best} got ${Math.round(100 * share[best])}%`}`); r.emit('lost', { road }) } else if (late) { r.late++; r.blame(`telegram ${w.i + 1} was read ${vm.now - t.due} ticks too late`); r.emit('send', { road, late: true }) } else { r.good++; r.emit('send', { road, late: false }) } return null;
        },
      };
    },
    view: r => {
      const w = r.world, k: Look | null = w.look, t: Wire = k?.t ?? w.wires[0], from = Math.max(0, Math.min(t.words.length - 9, t.spot - 4)), at = t.words.flatMap((x, i) => x === t.what || (k && !k.ok && i === k.top) ? [i] : []).slice(0, 20), share = at.map(i => k ? dp(100 * k.share[i], 1) : 0), hill: number[] = w.probe[30] ? w.probe.map((x: number[]) => dp(fitOf(w.probe[30], x))) : [0];
      return [
        { kind: 'line', label: 'How well a lamp at place 30 fits a lamp at each place from 0 to 60, through your place()', v: hill, max: 8 },
        { kind: 'bars', label: `Telegram ${k?.n ?? 1}: percent of the look for '${SAID[t.what]}' by place. Bright: the right one${k && !k.ok ? '. Red: too much' : ''}`, v: share, names: at.map(i => t.words[i] === t.what ? String(i) : `${SAID[t.words[i]]} ${i}`), max: 100, mark: at.flatMap((i, j) => i === t.spot ? [j] : []), bad: k && !k.ok ? at.flatMap((i, j) => i !== t.spot && k.share[i] > .05 ? [j] : []) : [] },
        { kind: 'cells', label: `Places ${from} to ${from + 8}. The question was: '${SAID[t.what]}', about place ${t.pointed}`, v: t.words.slice(from, from + 9).map(x => SAID[x]), mark: [t.spot - from] },
      ];
    },
    hints: ['Look at the bars. Every copy of the word gets the same share, because every copy has the same row. The line on the board shows it too: a lamp at place 30 fits a lamp anywhere equally well.', 'What should that line look like? High at place 30, nearly as high one place beside it, and lower everywhere else, also 400 places away. Adding the place to the numbers does not do it: far down the telegram the place is all that is left of the row. What do you know that always changes, never grows, and still tells you where you are in a whole day?', 'A clock. One hand comes round again: after a full turn, two places look the same. A very slow hand never comes round, but it hardly moves between neighbours. So use several hands, from quick to very slow. A row has 16 numbers: that is 8 pairs, and each pair can be the point of a hand. Turning a hand does not change its length, so the word is not lost.', 'def place(row, at):\n    out = []\n    for i in range(8):\n        x, y = row[2 * i], row[2 * i + 1]\n        angle = at * ...        # quick for i = 0, very slow for i = 7\n        # turn the point (x, y) by this angle:\n        # x * cos - y * sin,  and for y: ...\n        out += [..., ...]\n    return out'],
    card: { name: 'Positional encoding: sinusoidal and rotary (RoPE)', plain: 'Attention compares all words at once, so it sees a bag of words without order. The place must be written into the numbers. Rotary encoding turns each pair of numbers like a clock hand, every pair at its own speed. The fit of two words then depends on how far apart they stand, not on where the text begins.', work: 'The first transformer in 2017 added waves of many lengths to each row. That works tonight as well. Llama and many newer models turn the rows instead, with speeds from 1 down to almost 1/10,000. They do it in every layer, and only to the rows that are compared (query and key), not to the one that carries the meaning. In the game nothing is learned: the question already knows its place. In a real model the network learns for itself to look, say, one word back, and rotary encoding makes that easy, because one word back is the same turn everywhere.', practise: 'In numpy, turn a query at place p and a key at place q, and check that the product is the same for (5, 2) and (1005, 1002). Then plot the fit against the distance for the base 100 and the base 10,000', say: 'What does a transformer without any positions make of the sentences "dog bites man" and "man bites dog"? And why does turning keep the length of a row?', twist: 'A model learned with texts of 4,000 words and now gets 32,000. The slow hands reach angles that it has never seen. One repair is to divide every place by eight. What becomes easier, and what becomes harder to tell apart? This is called position interpolation, and it usually needs a little more training.' },
    found: ['The mill reads the longest telegram of the year and stops at the right lamp. "Place 412," says Caspian, and counts with his finger. It takes him a while. "Yes."', 'Over the door hangs a clock with eight hands. Seven of them move. "The eighth one also moves," he says. "My grandfather saw it."'],
  },
  {
    id: 'small-change', place: 'yard', storm: .45, words: ['Understood', 'Misheard', 'At the counter'], unit: 'numbers kept',
    title: 'Small change', job: 'Teach one mill many accents', need: [.95, .9, .9], sizes: ['1 village, table of 8 x 8', '4 villages, 16 x 16', '8 villages, 24 x 24'], par: 864,
    brief: ['The mill speaks the plain language of Lowmere. Along the coast every village bends it a little: here an ending is swallowed, there two words change places. People from the villages stand at the counter, and the mill mishears them.', 'What the mill knows lies in one big TABLE. A word comes in as a row of numbers, times(row, TABLE) is what it understands. Caspian\'s grandmother needed thirty winters for this table, and nobody touches it. But you may put changes on a shelf, each under a name. When you answer a letter with that name, the mill adds the change to its table for this one letter. A change is one table as big as TABLE, or two tables whose product, left times right, is the change. The shelf holds ROOM numbers in all, and Caspian locks it when the first letter is answered.', 'For each village there are examples: village.heard has one word in each row, village.right has in the same row what the people there meant, with a little noise. Learn from them, keep() what you learned, and answer all letters. Some letters are written in plain words. They need no change.'], calls: [...W, ['VILLAGES', 'free', 'A tuple of villages. Each has .name, .heard and .right'], ['TABLE', 'free', 'The big table. Every table has .high and .wide'], ['ROOM', 'free', 'How many numbers the shelf can hold. A table of 8 x 24 takes 192'], ['keep(name, left, [right])', '20 ticks', 'Put a change on the shelf: one full table, or two whose product it is. The same name again replaces it. Not possible after the first answer()'], ['answer(letter, name=None)', '10 ticks', 'Answer with the change of this name, or with the plain table. letter.village is a name, or None for plain words'], ['times(a, b)', '1 tick for 256 products', 'The matrix product. a must be as wide as b is high'], ['plus(a, b, by=1)', '1 tick for 64 numbers', 'a + by * b, number by number'], ['size(a)', '1 tick for 64 numbers', 'The usual size of a number in the table: the root of the mean square'], ['flip(a)', 'free', 'Rows become columns'], ['part(a, first, last)', 'free', 'Only the rows from first up to, but not with, last'], ['zeros(high, wide)', 'free', 'A new table with zeros'], ['noise(high, wide, size=0.1)', 'free', 'A new table with small random numbers'], ['numbers(a)', '1 tick a number', 'A table as a list of rows, to look at'], ['table(rows)', '1 tick a number', 'A table from a list of rows']],
    start: `# One table of changes, and every village adds what it needs.
wide = TABLE.wide
change = zeros(wide, wide)
for village in VILLAGES:
    heard = village.heard
    missing = plus(village.right, times(heard, TABLE), -1)
    for step in range(60):
        wrong = plus(times(heard, change), missing, -1)
        slope = times(flip(heard), wrong)
        change = plus(change, slope, -0.2 / heard.high)
keep('all villages', change)

while is_open():
    wait()
    letter = take()
    answer(letter, 'all villages' if letter.village else None)
`,
    setup(r, w) {
      const D = [8, 16, 24][w], ranks = shuffle([[2], [1, 2, 2, 3], [1, 1, 2, 2, 2, 3, 3, 4]][w].slice(), r.rnd), n = [48, 64, 96][w], N = [20, 80, 160][w], base = randTab(r, D, D, 1 / Math.sqrt(D)), names = shuffle(['Tarn', 'Brack', 'Quill', 'Sedge', 'Umber', 'Gullet', 'Drumlin', 'Vexley', 'Windle', 'Oxbow'], r.rnd);
      const hosts = new Map<Host, Tab>(), box = (t: Tab) => { const h = new Host('table', { high: t.h, wide: t.w }); hosts.set(h, t); return h };
      const towns: Town[] = ranks.map((k, i) => { const real = accent(r, D, k), heard = balanced(r, n, D), right = plusTab(timesTab(heard, plusTab(base, real, 1)), randTab(r, n, D, 1), .08); return { name: names[i], real, kept: null, numbers: 0, right: 0, wrong: 0, h: new Host('village', { name: names[i], heard: box(heard), right: box(right) }) } });
      const span = [8000, 500000, 900000][w], X = new Map<Letter, Tab>(); for (let i = 0; i < N; i++) { const at = span * i / N, town = w && r.rnd() < .12 ? null : towns[Math.floor(r.rnd() * towns.length)], l = r.letter(at, at + [400000, 1500000, 3000000][w], i % 40, { village: town?.name ?? null }); X.set(l, randTab(r, 1, D, 1)) }
      r.world = { D, w, towns, hosts, box, base, baseHost: box(base), X, shelf: new Map<string, { t: Tab; n: number }>(), room: [80, 300, 1008][w], cur: 0, from: new Map(towns.map((t, i) => [t.h.at.heard, i])), work: null, tall: null, flat: null, steps: 0, curve: [] as number[], seen: 0 }; r.dawn = span + [410000, 1550000, 3050000][w];
    },
    consts: r => ({ VILLAGES: new Tuple(r.world.towns.map((t: Town) => t.h)), TABLE: r.world.baseHost, ROOM: r.world.room }),
    api: r => {
      const w = r.world, tab = (x: Val, f: string): Tab => w.hosts.get(x) ?? raise('TypeError', x instanceof List ? `${f}() needs a table, not a list. table(rows) makes one from a list of rows` : `${f}() needs a table, not ${typeName(x ?? null)}`), shape = (t: Tab) => `${t.h} x ${t.w}`, out = (t: Tab) => w.box(t);
      const dims = (h: Val, k: Val): [number, number] => [int(h, 'high', 1, 200), int(k, 'wide', 1, 200)], real = (x: Val, what: string) => { const n = num(x, what); return Number.isFinite(n) ? n : raise('ValueError', `${what} must be a finite number`) };
      /** Tables that come from the examples of a village, so that the board knows which accent is being learned. */
      const kin = (a: Val, o: Host) => { if (w.from.has(a)) w.from.set(o, w.from.get(a)); return o };
      /** Follows the change that the player is building, for the board: a full table, or a tall and a flat one. */
      const learned = (t: Tab) => { const D: number = w.D; if (t.h === D && t.w === D) w.work = t; else if (t.h === D && t.w < D) w.tall = t; else if (t.w === D && t.h < D) w.flat = t; else return t; if (++w.steps % 2) return t; if ((t.w < D || t.h < D) && w.tall && w.flat && w.tall.w === w.flat.h) w.work = timesTab(w.tall, w.flat); if (w.work) { const a: Tab = w.towns[w.cur].real, far = Math.sqrt(plusTab(w.work, a, -1).v.reduce((x, y) => x + y * y, 0) / a.v.reduce((x, y) => x + y * y, 0)); w.curve.push(Number.isFinite(far) ? Math.min(200, dp(100 * far, 1)) : 200); if (w.curve.length > 70) w.curve.shift(); if (w.steps % 60 === 0) r.emit('link', { road: w.steps / 60 % 40, n: w.cur }) } return t };
      const used = () => [...w.shelf.values()].reduce((s: number, x: any) => s + x.n, 0);
      return {
        times: (_v, [a, b]) => { const x = tab(a, 'times'), y = tab(b, 'times'); if (x.w !== y.h) raise('ValueError', `times() needs the first table as wide as the second is high, but these are ${shape(x)} and ${shape(y)}`); r.spend(Math.ceil(x.h * x.w * y.w / 256)); if (w.from.has(a)) w.cur = w.from.get(a); return out(timesTab(x, y)) },
        plus: (_v, [a, b, by]) => { const x = tab(a, 'plus'), y = tab(b, 'plus'); if (x.h !== y.h || x.w !== y.w) raise('ValueError', `plus() needs two tables of the same shape, but these are ${shape(x)} and ${shape(y)}`); r.spend(Math.ceil(x.v.length / 64)); return out(learned(plusTab(x, y, by === undefined ? 1 : real(by, 'by')))) },
        flip: (_v, [a]) => { const x = tab(a, 'flip'), o = new Tab(x.w, x.h); for (let i = 0; i < x.h; i++) for (let j = 0; j < x.w; j++) o.v[j * x.h + i] = x.v[i * x.w + j]; return kin(a, out(o)) },
        part: (_v, [a, f, l]) => { const x = tab(a, 'part'), i = int(f, 'first', 0, x.h - 1), j = int(l, 'last', i + 1, x.h); return kin(a, out(new Tab(j - i, x.w, x.v.slice(i * x.w, j * x.w)))) },
        size: (_v, [a]) => { const x = tab(a, 'size'); r.spend(Math.ceil(x.v.length / 64)); return new Flt(Math.sqrt(x.v.reduce((t, y) => t + y * y, 0) / x.v.length)) },
        zeros: (_v, [h, k]) => out(new Tab(...dims(h, k))), noise: (_v, [h, k, s]) => out(randTab(r, ...dims(h, k), s === undefined ? .1 : real(s, 'size'))),
        numbers: (_v, [a]) => { const x = tab(a, 'numbers'); r.spend(x.v.length); return new List(Array.from({ length: x.h }, (_, i) => new List([...x.v.slice(i * x.w, (i + 1) * x.w)].map(y => new Flt(y))))) },
        table: (_v, [a]) => { const rows = items(a, 'rows', 'table').map(q => items(q, 'numbers', 'table')); const h = int(rows.length, 'the number of rows', 1, 200), k = int(rows[0].length, 'the number of columns', 1, 200); if (rows.some(q => q.length !== k)) raise('ValueError', 'table() needs rows of the same length'); r.spend(h * k); return out(new Tab(h, k, rows.flat().map(x => real(x, 'every number in table()')))) },
        keep: (_v, [name, a, b]) => {
          if (typeof name !== 'string' || !name || name.length > 40) raise('TypeError', 'keep() needs a short name first, as text'); if (w.seen) raise('RuntimeError', 'the shelf is locked since the first answer(). Learn and keep() the changes for all villages before that'); const x = tab(a, 'keep'), two = b !== undefined && b !== null, y = two ? tab(b, 'keep') : null, D: number = w.D; r.spend(20);
          if (y ? x.h !== D || y.w !== D || x.w !== y.h : x.h !== D || x.w !== D) raise('ValueError', y ? `left must be ${D} high and right ${D} wide, and left as wide as right is high. These are ${shape(x)} and ${shape(y)}` : `a table of changes must be ${D} x ${D}, not ${shape(x)}`);
          const t = y ? timesTab(x, y) : x, n = x.v.length + (y?.v.length ?? 0); if (!t.v.every(Number.isFinite)) raise('ValueError', 'these numbers have run away and are no longer finite. The steps were too big'); const old = w.shelf.get(name)?.n ?? 0; if (used() - old + n > w.room) raise('RuntimeError', `the shelf has room for ${w.room} numbers. ${used() - old} are taken, and '${name}' needs ${n} more`);
          w.shelf.set(name, { t, n }); const i = w.towns.findIndex((q: Town) => q.name === name); if (i >= 0) w.cur = i; r.emit('link', { road: (w.shelf.size * 5) % 40, n: (w.shelf.size * 11) % 40 }); return null;
        },
        answer: (_v, [h, name]) => {
          const l = r.held(h, 'answer'), v = l.h.at.village, i = w.towns.findIndex((q: Town) => q.name === v), town: Town | undefined = w.towns[i], x: Tab = w.X.get(l); if (name !== undefined && name !== null && typeof name !== 'string') raise('TypeError', `answer() needs a name from the shelf, not ${typeName(name)}`); const s = name === undefined || name === null ? null : w.shelf.get(name) ?? raise('ValueError', `there is nothing called '${String(name).slice(0, 30)}' on the shelf`); r.spend(10);
          const zero = new Tab(w.D, w.D), diff = plusTab(s?.t ?? zero, town?.real ?? zero, -1), e = timesTab(x, diff).v.reduce((t, y) => t + y * y, 0), ok = e <= FINE; w.seen++; if (town) { town.kept = s?.t ?? null; town[ok ? 'right' : 'wrong']++; if (!ok || w.seen % 4 === 0) w.cur = i }
          if (ok) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(town ? `letter ${l.h.at.id} from ${town.name} was misheard: the answer was off by ${dp(e)}, and ${FINE} is allowed` : `letter ${l.h.at.id} was written in plain words, but you answered with '${name}'`); r.emit('lost', { road: l.road }) } return null;
        },
      };
    },
    score: r => [...r.world.shelf.values()].reduce((s: number, x: any) => s + x.n, 0),
    view: r => {
      const w = r.world, D: number = w.D, t: Town = w.towns[w.cur], real = t.real.v, kept: Tab | null = w.seen ? w.shelf.get(t.name)?.t ?? t.kept : w.work, big = Math.max(...real.map(Math.abs)), tone = (x: number) => Math.abs(x) > big * .25 ? 2 : Math.abs(x) > big * .06 ? 1 : 0, v: number[] = [], shelf = [...w.shelf].slice(0, 10) as [string, { n: number }][];
      for (let i = 0; i < D; i++) { for (let j = 0; j < D; j++) v.push(tone(real[i * D + j])); v.push(5); for (let j = 0; j < D; j++) { const x = kept?.v[i * D + j] ?? 0; v.push(kept && Math.abs(x - real[i * D + j]) > big * .12 ? 3 : tone(x)) } }
      return [
        { kind: 'grid', label: `Left: what the accent of ${t.name} changes. Right: ${kept ? 'what you learned. Red: far off' : 'nothing yet'}`, w: 2 * D + 1, v },
        { kind: 'bars', label: `The shelf: ${shelf.reduce((s, x) => s + x[1].n, 0)} numbers on it, room for ${w.room}`, v: shelf.map(x => x[1].n), names: shelf.map(x => x[0]) },
        w.seen ? { kind: 'bars', label: 'Letters misheard so far, in percent, for each village', v: w.towns.map((q: Town) => Math.round(100 * q.wrong / (q.right + q.wrong || 1))), names: w.towns.map((q: Town) => q.name), max: 100, bad: w.towns.flatMap((q: Town, i: number) => q.wrong > q.right * .1 ? [i] : []) } : { kind: 'line', label: 'How far your change is from this accent, in percent of it, step by step', v: w.curve.length ? w.curve : [100] },
      ];
    },
    hints: ['All villages learn into the same table, and each one rubs out what the one before had written. The last village is understood best. Look at the red squares.', 'So each village gets a table of its own, and the shelf is full after the first few. Now look at the left half of the picture on the board, what an accent really changes. Whole rows and columns look alike. How many numbers do you need to describe a picture like that?', 'A few patterns, each one column times one row. So keep a thin tall table and a thin wide one, and learn these two instead of their product. If wrong is the error, the step for left is flip(heard) times wrong times flip(right), and the step for right is flip(left) times flip(heard) times wrong. Look at what happens when both begin at zero. And the villages do not all need equally many patterns: keep back some examples and see when one more no longer helps.', 'def learn(heard, missing, k):\n    left = ...      # heard.wide high, k wide\n    right = ...     # k high, heard.wide wide\n    for _ in range(80):\n        wrong = plus(times(times(heard, left), right), missing, -1)\n        # one small step for each of the two, by -0.2 / heard.high\n    return left, right\n\nfor village in VILLAGES:\n    # k = 1, 2, 3 ... : learn on most of the examples,\n    # measure size() of the error on the others,\n    # stop when it hardly falls\n    keep(village.name, *learn(heard, missing, k))'],
    card: { name: 'LoRA: low-rank adaptation', plain: 'Leave the big table frozen and learn only a small change beside it. Write the change as a tall thin table times a wide flat one. The number of patterns between them is called the rank. One of the two begins at zero, so at first nothing changes. If both did, neither would ever get a slope.', work: 'This is the usual cheap way to teach a language model a style, a language or a task. A table of 4,096 x 4,096 has 16.8 million numbers. With rank 16 the change has 131,072, less than one percent. One server keeps one big model and many small changes, one per customer. For speed you can also merge a change into the table and subtract it later. But merge many into the same table and they disturb each other, as you may have seen. In the game the accents have an exact small rank and the examples are neatly balanced. Real changes are only nearly low-rank, and there are many tables, one or more in each layer.', practise: 'In numpy: make a random 64 x 64 table, add a change of rank 2, and recover it from 200 examples, once with a full table and once with two thin ones. Then read the config of any adapter in the PEFT library: r, lora_alpha, target_modules', say: 'Why does one of the two thin tables begin at zero, and what would happen if both began with random numbers? What do you gain and lose when you choose a higher rank?', twist: 'Learn first the full change, then find its strongest column and row, take them away, and repeat. That gives two thin tables as well, without learning them. When would you prefer that, and what does it cost while learning? Think of a table with 16.8 million numbers and the memory for its slopes.' },
    found: ['A woman from the farthest village says three words at the counter. The mill answers at once, and she laughs, because it swallowed the ending exactly as her mother did.', 'Caspian puts eight thin strips of paper on the shelf beside his grandmother\'s table. "Thirty winters," he says, and holds one strip up against the lamp. "And this is all that makes a home."'],
  },
];
