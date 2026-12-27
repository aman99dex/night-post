import { List, Tuple, raise, typeName, type Val } from '../../lang/vm.ts';
import { rng, type Letter, type Night, type Run } from '../run.ts';
import { NAMES, W, gap, int, num, Flt, Host } from '../kit.ts';

const gauss = (r: Run) => Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(2 * Math.PI * r.rnd());
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const dp = (x: number, d = 2) => { const m = 10 ** d; return Math.round(x * m) / m };
const row = (a: number[]) => new Tuple(a.map(x => new Flt(x)));
const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s };

// ---- which is better ----
const MARKS = ['sad', 'talk', 'sea', 'words', 'praise'], LITTLE = ['it was not sad enough for these times', 'nobody in it said a word', 'the sea was missing in it'], MUCH = ['it was far too sad', 'people in it talked all the time', 'there was too much sea in it', 'it was much too long', 'it did nothing but praise the reader'];
/** What the visitors go by, what the readers go by, and how much a reader minds a voice that is not the mill's own. Both like the same things in a story, but which side of sad, talk and sea is the good one (way: 1 or -1) changes from night to night. */
const JUDGE = [.8, .5, .6, 1.5, 1.2], TASTE = [1, .7, .9, -.5, -.6], ODD = .3, turned = (a: number[], way: number[]) => a.map((x, i) => x * way[i]);
/** Five free random numbers become five marks that hang together: a long ending mostly has less of the first good thing, and praise comes with the second. */
const lean = (z: number[], way: number[]) => turned([.8 * z[0] - .6 * z[3], .8 * z[1] + .6 * z[4], z[2], z[3], z[4]], way);
/** The way back. Half the sum of squares is minus the log of how likely the untouched mill is to write this, counted from its likeliest ending. */
const usual = (y: number[], way: number[]) => { const x = turned(y, way), a = (x[0] + .6 * x[3]) / .8, b = (x[1] - .6 * x[4]) / .8; return -(a * a + b * b + x[2] ** 2 + x[3] ** 2 + x[4] ** 2) / 2 };
type Ending = { x: number[]; h: Host };
const ending = (r: Run, mu: number[], way: number[]): Ending => { const x = lean(mu.map(() => gauss(r)), way).map((v, i) => dp(v + mu[i])); return { x, h: new Host('ending', { marks: row(x), usual: new Flt(dp(usual(x, way))) }) } };
const delight = (x: number[], way: number[]) => dot(TASTE, turned(x, way)) + ODD * usual(x, way);
/** Two histories in 48 steps, each the average of a few numbers. */
const tally = (a: number[][], i: number, n: number, x: number) => { const k = Math.min(47, Math.floor(i * 48 / n)); (a[k] ??= [0, 0])[0] += x; a[k][1]++ }, curve = (a: number[][]) => a.filter(Boolean).map(([s, n]) => Math.round(s / n));

// ---- near enough ----
type Card = { x: number; y: number; h: Host; links: number[][]; top: number };
const WIDE = 3; // the wall is three times as wide as it is high
/** Points sorted into small squares, so that the world itself finds the nearest ones quickly. */
const squares = (P: Card[], ids: number[]) => {
  const k = Math.max(1, Math.floor(Math.sqrt(ids.length / WIDE / 3))), W = k * WIDE, box: number[][] = Array.from({ length: W * k }, () => []), at = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v * k)));
  for (const i of ids) box[at(P[i].y, k) * W + at(P[i].x, W)].push(i);
  /** The n nearest to a point, nearest first. */
  return (x: number, y: number, n: number, not = -1): number[] => {
    const cx = at(x, W), cy = at(y, k), far: number[] = [], got: number[] = [];
    for (let ring = 0; ring <= W; ring++) {
      for (let j = Math.max(0, cy - ring); j <= Math.min(k - 1, cy + ring); j++) for (let i = cx - ring; i <= cx + ring; i += Math.abs(j - cy) === ring ? 1 : 2 * ring) if (i >= 0 && i < W) for (const p of box[j * W + i]) if (p !== not) {
        const d = (P[p].x - x) ** 2 + (P[p].y - y) ** 2; if (got.length === n && d >= far[n - 1]) continue; if (got.length === n) { got.pop(); far.pop() }
        let q = got.length; while (q && far[q - 1] > d) q--; got.splice(q, 0, p); far.splice(q, 0, d);
      }
      if (got.length === n && Math.sqrt(far[n - 1]) <= ring / k) break; // everything in the next ring is further away
    }
    return got;
  };
};
/** Links for one level: near cards, but not two in the same direction, so that some strings lead away. */
const hang = (P: Card[], ids: number[], level: number) => {
  const find = squares(P, ids), far = (a: number, b: number) => (P[a].x - P[b].x) ** 2 + (P[a].y - P[b].y) ** 2;
  for (const i of ids) { const c = P[i], mine: number[] = []; for (const j of find(c.x, c.y, Math.min(12, ids.length - 1), i)) if (mine.length < 6 && mine.every(m => far(m, j) > far(i, j))) mine.push(j); c.links[level] = mine }
  for (const i of ids) for (const j of P[i].links[level]) if (!P[j].links[level].includes(i)) P[j].links[level].push(i);
};

// ---- only valid ----
type Tool = { name: string; takes: string[] };
const PLACES3 = 'Quill,Tarnock,Brack,Mossgate,Saltmere,Pitwick,Owlstead,Umber,Vexley,Hagstone'.split(','), NEARLY = ['Quilt', 'Tarnish', 'Brass', 'Moss', 'Salt', 'Pitch', 'Owl', 'Umbra', 'Vexed', 'Hagg'], VERBS = 'ring,carry,fetch,light,count,paint,lend,mend,post,warm,call,open,pack,sweep,wake,hang'.split(',');
const ENDS = [')', ']', ',', '),', '],', '])', ']]', ').', '.', ']).', '],[', '([', '[', '(', ']])', ']]).'], CHAT = ['Sure, ', 'Here is ', 'the ', ' ', '"', 'Of course. ', 'three', 'None', '-', '...'], DIGITS = '0123456789'.split('');
const PIECES = [...new Set([...'abcdefghijklmnopqrstuvwxyz', ...PLACES3.map(p => p[0]), ...DIGITS, ...ENDS, ...CHAT, ...PLACES3, ...PLACES3.map(p => p.slice(0, 3)), ...PLACES3.map(p => p.slice(3)), ...NEARLY, ...VERBS, ...VERBS.map(v => v + '('), ...VERBS.map(v => v.slice(0, 2)), '12', '40', '7,', '3]', '5)', '9,', '1],', '25', '31', '8)', '4]', '60'])];
/** Reads a text against the forms: 2 it is a whole answer, 1 it is the beginning of one, 0 no answer begins like this. */
const fits = (s: string, tools: Tool[]): number => {
  const value = (kind: string, i: number): number => { // where the value ends, -1 the text ran out, -2 wrong
    if (i >= s.length) return -1;
    if (kind === 'number') { let j = i; while (j < s.length && s[j] >= '0' && s[j] <= '9') j++; return j === i ? -2 : j === s.length ? -1 : j }
    if (kind === 'place') { for (const p of PLACES3) { if (s.startsWith(p, i)) return i + p.length; if (p.startsWith(s.slice(i))) return -1 } return -2 }
    if (s[i] !== '[') return -2; for (i++; ;) { i = value(kind.slice(1, -1), i); if (i < 0) return i; if (i >= s.length) return -1; if (s[i] === ']') return i + 1; if (s[i++] !== ',') return -2 }
  };
  for (const t of tools) {
    const head = t.name + '('; if (head.startsWith(s)) return 1; if (!s.startsWith(head)) continue; let i = head.length;
    for (let k = 0; k < t.takes.length; k++) { i = value(t.takes[k], i); if (i < 0) return i + 2; if (i >= s.length) return 1; if (s[i++] !== (k < t.takes.length - 1 ? ',' : ')')) return 0 }
    return i >= s.length ? 1 : s.slice(i) === '.' ? 2 : 0;
  }
  return 0;
};
type Errand = { house: number; list: number; tools: Tool[]; old: Tool | null; want: string; rest: string; text: string; parts: string[]; broke: number[]; offer: string[]; spoilt: number[]; took: number };

// ---- the word mill ----
type Mach = { h: Host; id: number; free: number };
type Job = { h: Host; team: Mach[]; from: number; rows: number; drag: number; begin: number; end: number; failed: boolean };
const DIM = 8, NOTICE = 80000;

export const llmB: Night[] = [
  {
    id: 'which-is-better', place: 'office', storm: .3, words: ['Kept', 'Put away', 'Without an ending'],
    title: 'Which is better', job: 'Choose endings that readers keep', need: [.7, .8, .85], sizes: ['30 stories, 4 drafts each', '300 stories, 8 drafts each', '1,000 stories, 16 drafts each'], par: 2202649,
    brief: ['Half the books in Lowmere have lost their last pages. The word mill writes new endings, several drafts for each story, and you send one of them to the reader at home. The reader reads it to the last line, and then keeps it or puts it away.', 'What is a good ending? In Lowmere that changes with the weather, so this week Caspian asked visitors at the counter. Each saw two endings side by side for half a minute and pointed at the better one. PAIRS holds all their answers. Every ending has five marks: how sad it is, how much people talk in it, how much sea there is in it, how many words it has, and how much it praises the reader.', 'The mill learns from you. After each story its next drafts become a little more like the draft you sent. In the bigger offices it writes more drafts for you to choose from, and learns faster.'], calls: [
      ['is_open()', 'free', 'True while stories still wait for an ending'],
      ['PAIRS', 'free', 'A list of what the visitors said. pair.better and pair.worse are two endings that the mill wrote before anybody had taught it anything'],
      ['MARKS', 'free', "The names of the five marks: ('sad', 'talk', 'sea', 'words', 'praise')"],
      ['ending.marks', 'part of an ending', 'Five numbers in the order of MARKS. 0 is what the mill does by itself, 1 is clearly more than that, -1 clearly less'],
      ['ending.usual', 'part of an ending', 'How much it sounds like the mill before anybody taught it. 0 is its own voice. With each point lower, the old mill would write this about 2.7 times less often'],
      ['next_story()', '2,000 ticks', 'The mill writes the drafts for one story. story.drafts is a list of endings'],
      ['send(story, draft)', '10 ticks', 'Send one of its drafts. Gives True if the reader keeps it, False if not. The mill learns from the draft'],
    ],
    start: `# What do the better ones have more of? That must be what people like.
liked = [0.0] * len(MARKS)
for pair in PAIRS:
    for i, (a, b) in enumerate(zip(pair.better.marks, pair.worse.marks)):
        liked[i] += (a - b) / len(PAIRS)
print(MARKS, liked)

def score(draft):
    return sum(w * x for w, x in zip(liked, draft.marks))

while is_open():
    story = next_story()
    send(story, max(story.drafts, key=score))
`,
    setup(r, w) {
      const S = [30, 300, 1000][w], zero = MARKS.map(() => 0), way = [...pick(r, [[1, 1, -1], [1, -1, 1], [-1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]), 1, 1], judge = turned(JUDGE, way);
      const pairs = Array.from({ length: [120, 400, 400][w] }, () => { const a = ending(r, zero, way), b = ending(r, zero, way), first = r.rnd() < 1 / (1 + Math.exp(dot(judge, b.x) - dot(judge, a.x))); return new Host('pair', { better: (first ? a : b).h, worse: (first ? b : a).h }) });
      r.world = { S, way, N: [4, 8, 16][w], rate: [.01, .03, .03][w], low: [-3.2, -.9, -.9][w], wide: [1.2, 1.5, 1.9][w], mu: zero, pairs: new List(pairs), n: 0, cur: null, last: null, judge: [], home: [] }; r.total = S; r.dawn = 2e7;
    },
    consts: r => ({ PAIRS: r.world.pairs, MARKS: new Tuple(MARKS) }),
    api: r => ({
      next_story: () => { const w = r.world; if (w.cur) raise('RuntimeError', `story ${w.cur.id} still has no ending. Send one of its drafts first`); r.spend(2000); const drafts = Array.from({ length: w.N }, () => ending(r, w.mu, w.way)), id = ++w.n; w.cur = { id, drafts, ask: w.low + r.rnd() * w.wide, h: new Host('story', { id, drafts: new List(drafts.map(d => d.h)) }) }; return w.cur.h },
      send: (_v, [s, d]) => {
        const w = r.world, c = w.cur; if (!(s instanceof Host) || s.kind !== 'story') raise('TypeError', `send() needs a story from next_story() first, not ${typeName(s ?? null)}`); if (!c || c.h !== s) raise('ValueError', `story ${s.at.id} already has its ending`);
        const at = c.drafts.findIndex((x: Ending) => x.h === d); if (at < 0) raise(d instanceof Host && d.kind === 'ending' ? 'ValueError' : 'TypeError', d instanceof Host && d.kind === 'ending' ? 'that ending was not written for this story. Choose one from story.drafts' : `send() needs one of story.drafts, not ${typeName(d ?? null)}`);
        r.spend(10); const x: number[] = c.drafts[at].x, joy = delight(x, w.way), ok = joy > c.ask, i = r.good + r.lost;
        tally(w.judge, i, w.S, 100 / (1 + Math.exp(-dot(JUDGE, turned(x, w.way))))); tally(w.home, i, w.S, 100 * Math.max(0, Math.min(1, (joy - w.low) / w.wide)));
        w.mu = w.mu.map((m: number, k: number) => m + w.rate * (x[k] - c.drafts.reduce((a: number, y: Ending) => a + y.x[k], 0) / w.N)); w.cur = null; w.last = { at, id: c.id, usual: c.drafts.map((y: Ending) => dp(usual(y.x, w.way), 1)), bad: c.drafts.flatMap((y: Ending, k: number) => delight(y.x, w.way) > c.ask ? [] : [k]) };
        if (ok) { r.good++; r.emit('send', { road: c.id % 40, late: false }) } else { const hurt = TASTE.map((t, k) => t * w.way[k] * x[k]), k = hurt.indexOf(Math.min(...hurt)), odd = ODD * usual(x, w.way) < hurt[k]; r.lost++; r.blame(`the reader of story ${c.id} put the ending away, because ${odd ? `it sounded like nobody at all (usual ${dp(usual(x, w.way), 1)})` : `${x[k] > 0 ? MUCH[k] : LITTLE[k]} (${MARKS[k]} ${x[k]})`}`); r.emit('lost', { road: c.id % 40 }) }
        return ok;
      },
    }),
    judge: r => { const m: number[] = r.world.mu, [a, b] = m.map((_, i) => i).sort((i, j) => Math.abs(m[j]) - Math.abs(m[i])); return r.good < r.total * .85 && Math.abs(m[a]) > 1 ? `the average draft ended with ${MARKS[a]} ${dp(m[a], 1)} and ${MARKS[b]} ${dp(m[b], 1)}` : '' },
    view: r => {
      const w = r.world, l = w.last;
      return [
        { kind: 'line', label: 'Of 100 people, how many like your endings. Line: visitors. Dashed: readers at home', v: curve(w.judge), v2: curve(w.home), max: 100 },
        { kind: 'bars', label: 'What the mill has learned from you: its average marks now. All were 0', v: w.mu.map((x: number) => dp(x, 1)), names: MARKS, max: Math.max(2, ...w.mu) },
        { kind: 'bars', label: l ? `.usual of each draft for story ${l.id}. Bright: sent. Red: this reader puts it away` : 'The drafts for the first story are not written yet', v: l ? l.usual : [], mark: l ? [l.at] : [], bad: l ? l.bad : [] },
      ];
    },
    hints: ['Watch the two lines in the first panel. The visitors love your endings more and more, and the readers at home love them less and less. Now look at the second panel. What is the mill really learning from you?', 'Somebody with half a minute and somebody with a whole evening do not judge in the same way. Which two of the five marks can please a visitor who reads only the first lines? And print the averages that the starting code found. It says that "sad" hardly matters. Is that so? How sad an ending is and how long it is hang together. So when a long one wins, "sad" gets a share of the praise or of the blame that is not its own.', 'Ask the pairs a sharper question: how much does each mark count when all other marks are equal? Find weights so that 1 / (1 + exp(-(score of better - score of worse))) comes near 1 for as many pairs as possible, a small push for each pair. Then leave out the marks that only bribe. And one more thing: the visitors only ever saw endings in the voice of the old mill. Far away from that voice their answers mean nothing, so going there must cost something.', "for turn in range(40):\n    for step in steps:          # better.marks - worse.marks, for each pair\n        surprise = 1 - 1 / (1 + math.exp(-dot(weights, step)))\n        # push every weight a little: up if this mark was on the side of the winner\n        ...\n\ndef score(draft):\n    good = ...                  # only the marks that a reader at home cares about\n    return good + 0.3 * draft.usual"],
    card: { name: 'Learning from preferences: reward models, RLHF, DPO and reward hacking', plain: 'A score is learned from pairs: the chance that A beats B grows with the difference of their scores (the Bradley-Terry model). Then the model is turned towards a high score. Whatever the judges like for the wrong reasons, it will find and exaggerate.', work: 'Chat models are tuned like this. RLHF trains a second network as the judge and subtracts a price for moving away from the old model (the KL penalty). That is what .usual does here. DPO puts the same loss for pairs on the model itself, with no judge in between. Longer answers and flattery are two famous bribes. Simplified: here an ending is five numbers that you can read. A real judge is a network, and nobody tells you the names of its mistakes. And here every reader answers at once. At work honest answers are few and slow.', practise: 'Write 30 pairs of answers yourself, let two friends choose, and count how often the longer one won. Then fit one weight for "longer" with the loop of tonight', say: 'The reward of your model has gone up for three weeks, and people complain more than before. What happened, and how do you prove it?', twist: 'Two groups of visitors want opposite things, half of them sad endings and half of them cheerful ones. What does one score learn from their pairs, and who is happy with the result?' },
    found: ['By morning the mill writes short endings again. In one of them the dog comes home. Nobody praises the reader for noticing.', '"I had the old counter pairs for years," says Caspian. "The mill told me every night that I am a wonderful man. I was very fond of that mill."'],
  },
  {
    id: 'near-enough', place: 'network', storm: .3, words: ['Near enough', 'Wrong or late', 'Asking'],
    title: 'Near enough', job: 'Find the five cards closest to a thought', need: [.87, .87, .87], sizes: ['60 cards, 15 thoughts', '2,000 cards, 100 thoughts', '6,000 cards, 200 thoughts'], par: 472245,
    brief: ['Before the mill can use a word, it must find it. Caspian has hung a card for every word on one long wall, words with the same meaning side by side. In some places the wall is bare, because nobody has a word for that yet.', 'All night thoughts come in, and each of them has a place somewhere on this wall. Find the five cards that are closest to it. You cannot see the wall. You can only measure how far a thought is from one card, and that takes time. "Eighty-seven thoughts in a hundred must get exactly their five," says Caspian. "Nobody notices the other thirteen."', 'The cards are tied together with strings. From each card a few strings go to cards nearby. Above the big wall hang smaller walls with fewer cards and longer strings. A card on a small wall hangs on all the walls below it too.'], calls: [...W,
      ['CARDS', 'free', 'A list of all the cards. Each has .word'],
      ['apart(thought, card)', '10 ticks', 'How far a thought is from a card, as a number. 0 would be the same place. It can also measure between two cards'],
      ['near(card, wall=0)', '2 ticks', 'The cards that are tied to this card on that wall, a list of 1 to 8. Wall 0 is the big wall with all the cards'],
      ['WALLS', 'free', 'How many walls there are. The smallest is wall WALLS - 1'],
      ['TOP', 'free', 'A card that hangs on every wall'],
      ['answer(thought, cards)', '10 ticks', 'Hand in a list of five different cards, before thought.due'],
    ],
    start: `# Compares the thought with every card and keeps the five closest.
from heapq import nsmallest

while is_open():
    wait()
    thought = take()
    answer(thought, nsmallest(5, CARDS, key=lambda card: apart(thought, card)))
`,
    setup(r, w) {
      const N = [60, 2000, 6000][w], Q = [15, 100, 200][w], P: Card[] = [], lakes = Array.from({ length: [2, 12, 28][w] }, (_, i, n = [2, 12, 28][w]) => ({ x: (i + .25 + r.rnd() * .5) * WIDE / n, y: .15 + r.rnd() * .7, a: r.rnd() * 6.3, s: [.16, .11, .068][w] * (.9 + r.rnd() * .3) }));
      const wet = (x: number, y: number) => lakes.some(l => Math.hypot(x - l.x, y - l.y) < l.s && Math.hypot(x - l.x - Math.cos(l.a) * l.s * .6, y - l.y - Math.sin(l.a) * l.s * .6) > l.s * .55);
      while (P.length < N) { const x = r.rnd() * WIDE, y = r.rnd(); if (!wet(x, y)) P.push({ x, y, links: [], top: 0, h: null as any }) }
      const ids = P.map((_, i) => i); let W = 0; for (let k = N; ; k = Math.floor(k / 16)) { for (const i of ids.slice(0, k)) P[i].top = W; hang(P, ids.slice(0, k), W); W++; if (k < 48) break }
      P.forEach((c, i) => c.h = new Host('card', { word: NAMES[i % NAMES.length].toLowerCase() + (i < NAMES.length ? '' : ' ' + Math.floor(i / NAMES.length)) })); const find = squares(P, ids), of = new Map(P.map((c, i) => [c.h, i])), thoughts = new Map<Letter, any>();
      let t = [800, 1500, 1500][w]; for (let q = 0; q < Q; q++) { const l = lakes[Math.floor(r.rnd() * lakes.length)], by = r.rnd() < .7, a = r.rnd() * 6.3, d = l.s * Math.sqrt(r.rnd()) * 1.1, x = by ? Math.max(0, Math.min(WIDE, l.x + Math.cos(a) * d)) : r.rnd() * WIDE, y = by ? Math.max(0, Math.min(1, l.y + Math.sin(a) * d)) : r.rnd(), m = r.letter(t, t + [25000, 24000, 24000][w], q % 40, {}, 'thought'); thoughts.set(m, { x, y, five: find(x, y, 5), seen: [] as number[], said: [] as number[], id: 0, s: 0 }); t += 1 + gap(r, [4500, 6000, 6000][w]) }
      for (const [l, o] of thoughts) o.id = l.h.at.id;
      const map = Array(1200).fill(0), cell = (i: number) => Math.min(19, Math.floor(P[i].y * 20)) * 60 + Math.min(59, Math.floor(P[i].x * 20)); for (const i of ids) map[cell(i)] = 1;
      r.world = { P, W, of, thoughts, map, cell, looks: [] as number[], fail: [] as boolean[], cards: new List(P.map(c => c.h)), cur: null }; r.dawn = t + 40000;
    },
    consts: r => ({ CARDS: r.world.cards, TOP: r.world.P[0].h, WALLS: r.world.W }),
    api: r => {
      const card = (h: Val, f: string): number => r.world.of.get(h) ?? raise('TypeError', `${f}() needs a card, not ${typeName(h ?? null)}`);
      return {
        apart: (_v, [a, b]) => { const l = r.byHost.get(a), k = card(b, 'apart'), c: Card = r.world.P[k]; r.spend(10); if (!l) { const o: Card = r.world.P[card(a, 'apart')]; return new Flt(Math.hypot(o.x - c.x, o.y - c.y)) } const t = r.world.thoughts.get(l); t.seen.push(k); r.world.cur = t; return new Flt(Math.hypot(t.x - c.x, t.y - c.y)) },
        near: (_v, [a, n]) => { const c: Card = r.world.P[card(a, 'near')], k = n === undefined ? 0 : int(n, 'the wall', 0, r.world.W - 1); if (k > c.top) raise('ValueError', `that card does not hang on wall ${k}. It hangs on wall ${c.top} and below`); r.spend(2); return new List(c.links[k].map(i => r.world.P[i].h)) },
        answer: (_v, [h, x]) => { const l = r.held(h, 'answer'), t = r.world.thoughts.get(l); if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `answer() needs a list of 5 cards, not ${typeName(x ?? null)}`); const got = [...new Set<number>(x.a.map((c: Val) => card(c, 'answer')))]; if (x.a.length !== 5 || got.length !== 5) raise('ValueError', `answer() needs 5 different cards, not ${x.a.length === 5 ? 'the same one twice' : x.a.length}`); r.spend(10); t.said = got; const miss = t.five.findIndex((i: number) => !got.includes(i)), w = r.world, ok = r.good; w.cur = t;
          if (miss < 0) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`thought ${l.h.at.id}: '${w.P[t.five[miss]].h.at.word}' is number ${miss + 1} of its closest cards, and you ${t.seen.includes(t.five[miss]) ? 'measured it but did not hand it in' : 'never came to it'}`); r.emit('lost', { road: l.road }) }
          t.s = r.good > ok ? 4 : 3; w.looks.push(t.seen.length); w.fail.push(t.s === 3); return null;
        },
      };
    },
    view: r => {
      const w = r.world, t = w.cur, v: number[] = w.map.slice(), from = Math.max(0, w.looks.length - 40); if (t) { for (const i of t.seen) v[w.cell(i)] = 2; for (const i of t.five) v[w.cell(i)] = t.said.includes(i) ? 4 : t.s ? 3 : v[w.cell(i)] }
      return [
        { kind: 'grid', label: t ? `The wall, thought ${t.id}. Bright: measured. Green: close cards you found. Red: you missed them` : 'The wall. Empty places: nobody has a word for that yet', w: 60, v },
        { kind: 'cells', label: t?.s ? 'The five closest cards. Red: missing in your answer' : 'The five cards of your last answer come here', v: t?.s ? t.five.map((i: number) => w.P[i].h.at.word) : [], bad: t?.s ? t.five.flatMap((i: number, k: number) => t.said.includes(i) ? [] : [k]) : [] },
        { kind: 'bars', label: `Cards measured for each of the last thoughts, of ${w.P.length}. Red: wrong or late`, v: w.looks.slice(from), bad: w.fail.slice(from).flatMap((b: boolean, i: number) => b ? [i] : []) },
      ];
    },
    hints: ['Red bars in the lowest panel that are very high: you measure almost everything, and the thoughts wait. There are strings on the wall. If a neighbour of a card is closer to the thought than the card itself, where would you go next?', 'Going to the closest neighbour again and again is quick, and sometimes it stops at a card with no closer neighbour, although the five are somewhere else. Look at the map when that happens. What lies between the bright path and the red cards? What would a person do who comes to the shore of a lake?', 'Do not hold one card, hold the best twenty or so. Follow the strings of the closest one that you have not followed yet, even if it is a step back. Stop when that one is worse than all the twenty you hold. And do not begin that walk on the big wall. Walk on the smallest wall first, where one string crosses half a room, then go down with the card you found.', "def walk(thought, start, wall, keep):\n    ways = [(apart(thought, start), start)]     # a heap: closest first\n    best = [...]                                # a heap: worst of the best on top\n    seen = {start}\n    while ways:\n        far, card = heappop(ways)\n        if ...:                                 # worse than everything you hold\n            break\n        for other in near(card, wall):\n            ...\n\n# small walls: keep = 1. The big wall: keep more than 5. How many more?"],
    card: { name: 'Approximate nearest neighbours: beam search on an HNSW graph', plain: 'Do not compare with everything. Walk through a graph of neighbours towards the question, with several open ends, so that one dead end is not the end. Smaller layers with long links bring you near quickly. The number of cards you hold (ef) buys quality with time.', work: 'pgvector, Qdrant, Lucene and FAISS all have HNSW. The settings are called M (links for each point), ef_construction and ef_search, and the share of true neighbours found is called recall. You choose recall against time, as you did tonight. Simplified: this wall has two directions, so that you can see it. Real embeddings have hundreds, and there a map with squares or a search tree helps no more, but the walk still works. Here a thought counts only with all five right. Usually one counts the average share.', practise: 'LeetCode 973 for the slow way. Then put 5,000 random points in Python, link each to its 8 closest, and plot recall against the number of cards you hold', say: 'Search in your vector database is fast, but customers say that a document they can see in the list is never found. How do you measure it, and what do you change first?', twist: 'Every thought may only see cards of its own customer, one card in a hundred. If you walk first and filter afterwards, what is left of your five? And who ties the strings when a new card arrives?' },
    found: ['Caspian walks along the wall with a lantern and stops at the largest bare place. "I have looked for a word for that since I was a boy," he says.', 'He hangs up an empty card there and ties six strings to it. "Now you can at least find out that it is missing."'],
  },
  {
    id: 'only-valid', place: 'office', storm: .3, words: ['Carried out', 'Refused or late', 'Asking'],
    title: 'Only valid', job: 'Let the mill fill in forms that nobody refuses', need: [.75, .95, .95], sizes: ['15 errands, one house', '120 errands, 3 houses', '240 errands, 6 houses'], par: 168307,
    brief: ['People bring errands to the mill, and every errand goes to one of the houses of Lowmere. The houses do not read letters any more. They take forms. A house has a list of tools, and an answer is one tool with its values: carry(Quill,[3,14]). It ends with a full stop, and it has no spaces.', 'The mill has read the errand and knows what should be done. It writes in pieces, one after the other, and offers() shows them, the one it wants most first. Mostly it wants the right thing. But it has read many letters, and now and then it feels like being polite, or closes the wrong bracket, or remembers a tool that the house had last week.', 'You decide which piece is written. If the whole answer fits a form on the list of that house, and says what the errand needs, it is carried out. If one sign is wrong, it is refused.'], calls: [...W,
      ['errand.house', 'part of an errand', 'The number of the house'], ['errand.list_no', 'part of an errand', 'The number of the list that this house uses now. When a house changes its tools, the number goes up'],
      ['tools(errand)', '900 ticks', "Fetch the list of that house. Each tool has .name and .takes, the kinds of its values in order: 'number' (digits only), 'place' (one of PLACES), '[number]' (a list with one or more numbers), '[place]', '[[number]]' (a list of lists)"],
      ['PLACES', 'free', 'The ten places that exist'],
      ['offers(errand)', '20 ticks', 'The pieces that the mill would write next, a list of 20 to 30 texts. The one it wants most comes first. As long as every sign so far is right, at least one of them fits. A piece can hold several signs, such as "),"'],
      ['write(errand, piece)', '2 ticks', 'Write one of these pieces behind the others. The paper has room for 80 signs'],
      ['check(errand)', '20 ticks', 'True if what is written now is a whole answer that fits a form'],
      ['wipe(errand)', '20 ticks', 'Begin again with an empty paper'],
      ['hand_in(errand)', '10 ticks', 'Send the paper to the house, before errand.due'] ],
    start: `# Writes what the mill wants most, piece by piece, until it sets a full stop.
while is_open():
    wait()
    errand = take()
    text = ''
    while not text.endswith('.'):
        piece = offers(errand)[0]
        write(errand, piece)
        text += piece
    hand_in(errand)
`,
    setup(r, w) {
      const Q = [15, 120, 240][w], H = [1, 3, 6][w], KINDS = [['number', 'place'], ['number', 'place', '[number]', '[place]'], ['number', 'place', '[number]', '[place]', '[[number]]']][w], T = [2, 3, 4][w], errands = new Map<Letter, Errand>();
      const makeTool = (names: string[]): Tool => ({ name: pick(r, VERBS.filter(v => !names.includes(v))), takes: Array.from({ length: 1 + Math.floor(r.rnd() * (w ? 3 : 2)) }, () => pick(r, KINDS)) });
      const houses = Array.from({ length: H }, () => { const tools: Tool[] = []; while (tools.length < T) tools.push(makeTool(tools.map(t => t.name))); return { tools, list: 1, old: null as Tool | null, fresh: null as Tool | null, next: 4 + Math.floor(r.rnd() * 6) } });
      const say = (kind: string, room: number): string => kind === 'number' ? String(Math.floor(r.rnd() ** 2 * 400)) : kind === 'place' ? pick(r, PLACES3) : '[' + Array.from({ length: 1 + Math.floor(r.rnd() * room) }, () => say(kind.slice(1, -1), kind[1] === '[' ? 2 : 2)).join(',') + ']';
      let t = 400; for (let q = 0; q < Q; q++) {
        const h = Math.floor(r.rnd() * H), o = houses[h];
        if (w && --o.next <= 0) { // the house changes one tool: another name, or another form
          const i = Math.floor(r.rnd() * T), old = o.tools[i]; o.tools = o.tools.slice(); let now = { ...makeTool(o.tools.map(x => x.name)) }; if (r.rnd() < .5) { now.name = old.name; if (now.takes.join() === old.takes.join()) now.takes = [...now.takes, 'number'] } o.tools[i] = now; o.old = old; o.fresh = now; o.list++; o.next = 5 + Math.floor(r.rnd() * 6);
        }
        const tool = o.fresh && r.rnd() < .5 ? o.fresh : pick(r, o.tools); let want = ''; do want = `${tool.name}(${tool.takes.map(k => say(k, 4)).join(',')}).`; while (want.length > 58);
        const l = r.letter(t, t + [6000, 7000, 8000][w], h, { house: h, list_no: o.list }, 'errand'); errands.set(l, { house: h, list: o.list, tools: o.tools, old: o.old, want, rest: want, text: '', parts: [], broke: [], offer: [], spoilt: [], took: -1 }); t += 1 + gap(r, [1000, 1000, 1100][w]);
      }
      r.world = { errands, cur: null, seen: new Set<number>(), tempt: [.012, .12, .16][w] }; r.dawn = t + 20000;
    },
    consts: () => ({ PLACES: new List(PLACES3.slice()) }),
    api: r => {
      const get = (h: Val, f: string): [Letter, Errand] => { const l = r.held(h, f), e = r.world.errands.get(l); r.world.cur = e; return [l, e] };
      /** The mill reads what is written and says what it wants next. It means the right thing, but now and then something that breaks the form comes first. */
      const think = (e: Errand) => {
        const right = PIECES.filter(p => e.rest.startsWith(p) && (p.length === 1 || r.rnd() < .7)).sort((a, b) => b.length - a.length), bad: string[] = [], start = !e.text;
        if (!e.broke.length && (r.rnd() < r.world.tempt || start && e.old && r.rnd() < .5)) for (let i = 1 + Math.floor(r.rnd() * 3), tries = 0; i > 0 && tries < 9; tries++) {
          const u = r.rnd(), p = start && e.old && tries === 0 ? e.old.name + '(' : u < .3 ? pick(r, ENDS) : u < .55 ? pick(r, PIECES.filter(x => x[0] === e.rest[0])) : u < .7 ? pick(r, DIGITS) + pick(r, [')', ']', ',', '']) : u < .8 ? pick(r, CHAT) : u < .9 ? pick(r, NEARLY) : pick(r, VERBS);
          if (!bad.includes(p) && !fits(e.text + p, e.tools)) { bad.push(p); i-- }
        }
        e.offer = [...bad, ...right]; for (let i = 0; i < 20; i++) { const p = pick(r, PIECES); if (!e.offer.includes(p)) e.offer.push(p) } e.spoilt = e.offer.slice(0, 8).flatMap((p, i) => fits(e.text + p, e.tools) ? [] : [i]); e.took = -1;
      };
      return {
        tools: (_v, [h]) => { const [, e] = get(h, 'tools'); r.spend(900); r.world.seen.add(e.house * 1000 + e.list); return new List(e.tools.map(t => new Host('tool', { name: t.name, takes: new Tuple(t.takes) }))) },
        offers: (_v, [h]) => { const [, e] = get(h, 'offers'); r.spend(20); if (e.took >= 0 || !e.offer.length) think(e); return new List(e.offer.slice()) },
        write: (_v, [h, p]) => {
          const [, e] = get(h, 'write'); if (typeof p !== 'string') raise('TypeError', `write() needs a piece from offers(), not ${typeName(p ?? null)}`); if (!e.offer.includes(p)) raise('ValueError', e.offer.length ? `the mill has no piece ${JSON.stringify(p.slice(0, 20))}. Use one from offers()` : 'ask offers() first, then write one of its pieces'); if (e.text.length + p.length > 80) raise('RuntimeError', `the paper is full: 80 signs, and still no end. It begins with ${e.text.slice(0, 24)}`);
          r.spend(2); e.took = e.offer.indexOf(p); e.text += p; e.parts.push(p); if (!fits(e.text, e.tools)) e.broke.push(e.parts.length - 1);
          if (e.rest.startsWith(p)) e.rest = e.rest.slice(p.length); else if (p[0] === e.rest[0]) { const k = e.rest.slice(1).search(/[,\])(.]/); e.rest = e.rest.slice(k < 0 ? 1 : k + 1) } e.rest ||= '.'; return null;
        },
        check: (_v, [h]) => { const [, e] = get(h, 'check'); r.spend(20); return fits(e.text, e.tools) === 2 },
        wipe: (_v, [h]) => { const [, e] = get(h, 'wipe'); r.spend(20); Object.assign(e, { rest: e.want, text: '', parts: [], broke: [], offer: [], spoilt: [], took: -1 }); return null },
        hand_in: (_v, [h]) => {
          const [l, e] = get(h, 'hand_in'); r.spend(10); if (e.text === e.want) return r.deliver(l, l.road), null;
          l.state = 'gone'; r.lost++; const cut = e.broke.length ? e.parts.slice(0, e.broke[0] + 1).join('') : '';
          r.blame(`errand ${l.h.at.id}: ${cut ? `house ${e.house} refused it. No form on its list ${e.list} begins with "${cut.slice(-44)}"` : fits(e.text, e.tools) === 2 ? `the form was right, but the errand was "${e.want}"` : `house ${e.house} refused it, because "${e.text.slice(-44)}" is not finished`}`); r.emit('lost', { road: l.road }); return null;
        },
      };
    },
    view: r => {
      const w = r.world, e: Errand | null = w.cur; if (!e) return [{ kind: 'cells', label: 'The answer comes here, piece by piece', v: [] }];
      const from = Math.max(0, Math.min(e.broke.length ? e.broke[0] - 4 : 99, e.parts.length - 12)), sees = w.seen.has(e.house * 1000 + e.list), form = e.tools.find(t => e.text.startsWith(t.name + '(')), v = form ? [form.name + '(', ...form.takes, ')'] : e.tools.map(t => t.name);
      let deep = 0, at = 1; if (form) for (const c of e.text.slice(form.name.length + 1)) { if (c === '[') deep++; else if (c === ']') deep--; else if (c === ')' || c === ',' && !deep) at++ }
      return [
        { kind: 'cells', label: `The answer for house ${e.house}, piece by piece. Red: no form begins like this`, v: e.parts.slice(from, from + 12), bad: e.broke.filter(i => i >= from && i < from + 12).map(i => i - from) },
        { kind: 'cells', label: 'What the mill wants next, most wanted first. Red: would break the form. Bright: written', v: e.offer.slice(0, 8), bad: e.spoilt.filter(i => i !== e.took), mark: e.took >= 0 && e.took < 8 ? [e.took] : [] },
        { kind: 'cells', label: `${form ? 'The form' : 'The tools'} of house ${e.house}, list ${e.list}.${sees ? form ? ' Bright: the value being written' : '' : ' Red: you never fetched this list'}`, v, bad: sees ? [] : v.map((_, i) => i), mark: sees && form && !e.broke.length ? [Math.min(at, v.length - 1)] : [] },
      ];
    },
    hints: ['Look at the second panel. The red pieces are the ones that spoil an answer, and one of them is enough. Where in the list is the piece that you would have written instead?', 'You could write everything, check it, and begin again when it is wrong. How many pieces has a long answer? If one in six of them is bad, how often is a whole answer good? What if a bad piece never came onto the paper at all?', 'Before you write a piece, ask: does any right answer begin with this text? Then take the first piece in the list for which that is true. The mill still chooses what to say, you only take away what cannot be right. Read the text from the left, value by value. There are three results: wrong, fine and there is more behind it, fine and the text ran out. And look at .list_no before you trust a list that you fetched earlier.', "def value(kind, text):           # gives what is left behind the value, None if wrong, '' if the text ran out\n    if not text:\n        return text\n    if kind == 'number':\n        ...\n    if kind == 'place':\n        ...                      # 'Qui' is fine so far\n    # a list: '[', then values of kind[1:-1] with ',' between them, then ']'\n    ...\n\ndef fits(text, forms):           # does any answer begin with this text?\n    ...\n\nfor piece in offers(errand):\n    if fits(text + piece, forms):\n        break"],
    card: { name: 'Constrained decoding, tool calls and tool discovery', plain: 'A language model gives a score to every possible next token. Before one is chosen, all tokens that no valid answer could continue with are removed. So the answer always fits the grammar, at the first try.', work: 'This is what stands behind "structured outputs" and strict tool calls. Libraries such as Outlines, XGrammar and llama.cpp turn a JSON schema into a machine with states and a stack, and compute for each state which of the 100,000 tokens are allowed, because asking one by one is too slow. Tools are often found with MCP: tools/list gives names and input schemas, and the server sends a message when the list has changed. Here a number on the errand does that. Simplified: tonight the mill always means the right thing. In life a valid form can carry a wrong value, so the receiver must still check it, and still ask who may do this.', practise: 'LeetCode 20 for the stack. Then write fits() for a small JSON object with two known keys, and try it with every beginning of a right text and of a wrong one', say: 'Your model returns JSON, and one answer in fifty cannot be parsed. Somebody suggests to try again up to three times. What do you say?', twist: 'The answer may have at most 12 pieces, and the mill would like to put 40 numbers in a list. When must you begin to close the brackets, and how do you know how many pieces that takes?' },
    found: ['No form comes back tonight. In the houses of Lowmere lamps are carried, bells are rung and doors are mended, all of it in the right order.', 'At the edge of one paper the mill has tried to write "Dear friend" four times. Caspian has cut out the four strips and put them into his coat.'],
  },
  {
    id: 'the-word-mill', boss: true, place: 'yard', storm: .8, words: ['Steps done', 'Steps lost', 'Steps to go'],
    title: 'The word mill', job: 'Teach the whole mill again in one night', need: [1, 1, 1], sizes: ['2 machines, 30 steps', '4 machines, 120 steps', '12 machines, 400 steps'], par: 182034299,
    brief: ['Tonight the whole mill is taught again, with all the paper of Lowmere, and it must be ready in the morning. It has grown. In the end it does not even fit into one machine any more.', 'One step goes like this: BATCH rows of text are read by the mill, and then its wheels are turned a little, once. start(team, rows) gives the next rows of the step to a team. Each machine of a team holds one part of the mill, and the room that is left holds rows. A job brings one result: the average of what its rows want. update(jobs, shares) mixes these averages and turns the wheels. The rows lie in order: the poems come first, the bills last.', 'Machines get slow, and machines die. When one dies, everything stops, and the mill forgets all that it learned since the last save(). A mended machine joins again. Do all the steps before dawn, and bring mill.loss down to 2 or less.'], calls: [
      ['is_open()', 'free', 'True until all steps are done'],
      ['MACHINES', 'free', 'A list. Each has .id, .alive and .pace: how many ticks it needs for one row now. 12,000 is normal'],
      ['BATCH', 'free', 'How many rows every step has'],
      ['mill', 'free', 'mill.step: steps done. mill.saved: steps in the last save. mill.loss: how wrong the mill still is, 100 at the beginning'],
      ['rows_fit(team)', 'free', 'How many rows such a team can hold at once. 0 if the mill itself does not fit. A team is a list of machines'],
      ['job_time(team, rows)', 'free', 'How long the job would take. A bigger team shares the work, but it talks more. All wait for the slowest one in it'],
      ['start(team, rows)', '5 ticks', 'Give the next rows of this step to a team, and do not wait. Gives a job with .rows and .failed. A busy team does its jobs one after the other'],
      ['wait_for(jobs)', '5 ticks', 'Sleep until all these jobs have finished or failed'],
      ['update(jobs, shares)', '20,000 ticks', 'End the step. shares: one number for each job, how much its average counts. Together they should make 1. False if a machine died: then nothing was learned'],
      ['save()', '500,000 ticks', 'Keep the mill as it is now. False if a machine died'],
      ['load()', '500,000 ticks', 'Put the last save on all machines that are alive, and go on from there'],
    ],
    start: `# Every machine takes the same number of rows, and every job counts the same.
while is_open():
    machines = [m for m in MACHINES if m.alive]
    jobs = []
    left = BATCH
    while left > 0:
        for machine in machines:
            rows = min(left, 4)
            if rows:
                jobs.append(start([machine], rows))
                left -= rows
    wait_for(jobs)
    if not update(jobs, [1 / len(jobs)] * len(jobs)):
        load()
`,
    setup(r, w) {
      const M = [2, 4, 12][w], K = [2, 6, 4][w], S = [30, 120, 400][w], B = [16, 50, 100][w], span = [8e6, 8e7, 2.24e8][w], machines: Mach[] = Array.from({ length: M }, (_, id) => ({ id, free: 0, h: new Host('machine', { id, alive: true, pace: 12000 }) }));
      const news: { t: number; id: number; alive?: boolean; pace?: number }[] = [];
      if (w) { let t = span * .03; for (let id = 0; t < span; id = (id + 1 + Math.floor(r.rnd() * (M - 1))) % M, t += [0, 4e6, 3.2e6][w] * (.6 + .8 * r.rnd())) news.push({ t, id, pace: Math.round(12000 * (4.5 + 2.5 * r.rnd())) }, { t: t + [0, 6e6, 1.2e7][w], id, pace: 12000 }); t = span * .05; for (let id = M - 1; t < span; id = (id + 1 + Math.floor(r.rnd() * (M - 1))) % M, t += [0, 1.2e7, 9.6e6][w] * (.6 + .8 * r.rnd())) news.push({ t, id, alive: false }, { t: t + [0, 5e6, 8e6][w], id, alive: true }) }
      news.forEach(n => n.t = Math.round(n.t)); news.sort((a, b) => a.t - b.t); const vec = () => Array.from({ length: DIM }, () => gauss(r)), core = vec(), kinds = Array.from({ length: K }, () => vec().map((x, i) => core[i] + x * 2)), best = core.map((_, d) => { let s = 0, n = 0; for (let i = d; i < B; i += DIM, n++) s += kinds[Math.floor(i * K / B)][d]; return s / n });
      r.world = { w, M, S, B, ROOM: 16, MODEL: [6, 6, 40][w], TALK: .25, SETUP: 12000, rate: [.2, .1, .05][w], machines, news, next: 0, broken: false, jobs: [] as Job[], cost: { save: 0, idle: 0, talk: 0, drag: 0, again: 0, plan: 0 }, mark: 0, dead: -1, of: new Map<Host, Job>(), taken: 0, best, kinds, dials: core.map(() => 0), far0: dot(best, best), kept: core.map(() => 0), mill: new Host('mill', { step: 0, saved: 0, loss: new Flt(100) }), key: Math.floor(r.rnd() * 1e6), loss: [100], steps: [0], saves: [0], took: 0, last: null }; r.total = S; r.dawn = Math.round(span * 1.05);
    },
    consts: r => ({ MACHINES: new List(r.world.machines.map((m: Mach) => m.h)), BATCH: r.world.B, mill: r.world.mill }),
    api: r => {
      const w = r.world;
      const news = (t: number) => { while (w.next < w.news.length && w.news[w.next].t <= t) { const n = w.news[w.next++], m: Mach = w.machines[n.id]; if (n.pace) m.h.at.pace = n.pace; if (n.alive !== undefined) { m.h.at.alive = n.alive; if (!n.alive) { w.broken = true; w.dead = n.id; for (const j of w.jobs) if (j.end > n.t) { j.failed = j.h.at.failed = true; j.end = n.t + NOTICE } r.emit('dark', { road: n.id }) } else r.emit('light', { road: n.id }) } } };
      const team = (x: Val, f: string): Mach[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${f}() needs a list of machines, not ${typeName(x ?? null)}`); const t: Mach[] = x.a.map((h: Val) => w.machines.find((m: Mach) => m.h === h) ?? raise('TypeError', `a team is a list of machines, but it has ${typeName(h)} in it`)); if (!t.length) raise('ValueError', 'a team needs at least one machine'); if (new Set(t).size < t.length) raise('ValueError', 'the same machine is in this team twice'); return t };
      const fit = (n: number) => Math.max(0, n * w.ROOM - w.MODEL), time = (t: Mach[], rows: number) => Math.round(w.SETUP + rows * Math.max(...t.map(m => m.h.at.pace)) / t.length * (1 + w.TALK * (t.length - 1)));
      const spend = (n: number) => { r.spend(n); news(r.vm.now) };
      const jobs = (x: Val, f: string): Job[] => { if (!(x instanceof List || x instanceof Tuple)) raise('TypeError', `${f}() needs a list of jobs, not ${typeName(x ?? null)}`); return x.a.map((h: Val) => w.of.get(h) ?? raise('TypeError', `${f}() needs jobs from start(), not ${typeName(h)}`)) };
      return {
        is_open: () => r.left > 0,
        rows_fit: (_v, [t]) => fit(team(t, 'rows_fit').length),
        job_time: (_v, [t, n]) => time(team(t, 'job_time'), int(n, 'rows', 0, 1e6)),
        start: (_v, [t, n]) => {
          const g = team(t, 'start'), gone = g.find(m => !m.h.at.alive); if (gone && !w.broken) raise('ValueError', `machine ${gone.id} is dead. Take only machines with .alive`); const rows = int(n, 'rows', 1), most = fit(g.length); if (rows > most) raise('MemoryError', most ? `${rows} rows do not fit. A team of ${g.length} has room for ${most} rows at once` : `the model does not fit into a team of ${g.length}. Take more machines`); if (rows > w.B - w.taken) raise('ValueError', `this step has only ${w.B - w.taken} of its ${w.B} rows left`);
          spend(5); const begin = Math.max(r.vm.now, ...g.map(m => m.free)), j: Job = { h: null as any, team: g, from: w.taken, rows, drag: 1 - g.reduce((a, m) => a + (m.h.at.pace as number), 0) / g.length / Math.max(...g.map(m => m.h.at.pace as number)), begin, end: begin + time(g, rows), failed: w.broken || g.some(m => !m.h.at.alive) }; if (j.failed) j.end = r.vm.now; else g.forEach(m => m.free = j.end); j.h = new Host('job', { rows, failed: j.failed }); w.taken += rows; w.jobs.push(j); w.of.set(j.h, j); return j.h;
        },
        wait_for: (vm, [x]) => { const l = jobs(x, 'wait_for'); spend(5); for (;;) { const end = Math.max(vm.now, ...l.map(j => j.end)), n = w.news[w.next]; if (n && n.t <= end) { if (n.t > vm.now) vm.sleep(n.t - vm.now); news(n.t); continue } if (end > vm.now) vm.sleep(end - vm.now); return null } },
        update: (_v, [x, y]) => {
          const l = jobs(x, 'update'), s: number[] = y instanceof List || y instanceof Tuple ? y.a.map((v: Val) => num(v, 'a share')) : raise('TypeError', `the shares must be a list of numbers, not ${typeName(y ?? null)}`); if (s.length !== l.length) raise('ValueError', `${l.length} jobs, but ${s.length} shares. Give one share for each job`); if (!s.every(Number.isFinite)) raise('ValueError', 'a share must be an ordinary number, such as 0.25');
          if (w.broken || l.some(j => j.failed)) { spend(5); return false } const all = new Set(l); if (all.size !== l.length || w.jobs.some((j: Job) => !all.has(j)) || w.taken < w.B) raise('ValueError', `a step needs all its ${w.B} rows, each of them once. These jobs have ${[...all].reduce((a, j) => a + j.rows, 0)}`); if (l.some(j => j.end > r.vm.now)) raise('RuntimeError', 'some of these jobs are not finished. Call wait_for(jobs) first');
          const waited = r.vm.now; spend(20000); if (w.broken) return false;
          // Rows come in the order of their kinds. Each row speaks about one dial, so a whole batch gives exactly the right direction, and a lopsided one does not.
          const rnd = rng(w.key + w.mill.at.step * 7), K = w.kinds.length, g = w.dials.map(() => 0), way = (i: number, d: number) => (w.dials[d] - w.kinds[Math.floor(i * K / w.B)][d]) * DIM + (rnd() - .5);
          l.forEach((j, q) => { for (let i = j.from; i < j.from + j.rows; i++) g[i % DIM] += s[q] / j.rows * way(i, i % DIM) });
          w.dials = w.dials.map((x: number, d: number) => Math.max(-1e6, Math.min(1e6, x - w.rate * g[d]))); const loss = Math.min(999, 100 * Math.sqrt(w.dials.reduce((a: number, x: number, d: number) => a + (x - w.best[d]) ** 2, 0) / w.far0)); w.mill.at.loss = new Flt(dp(loss));
          const from = Math.min(...l.map(j => j.begin)), long = Math.max(...l.map(j => j.end)) - from, up = w.machines.filter((m: Mach) => m.h.at.alive).length, work = l.reduce((a, j) => a + (j.end - j.begin) * j.team.length, 0); w.cost.idle += long * Math.max(0, 1 - work / up / long); w.cost.talk += l.reduce((a, j) => a + (j.end - j.begin) * j.team.length * (1 - 1 / (1 + w.TALK * (j.team.length - 1))), 0) / up; w.cost.drag += l.reduce((a, j) => a + (j.end - j.begin) * j.team.length * j.drag, 0) / up; w.cost.plan += Math.max(0, from - w.mark) + Math.max(0, waited - from - long); w.mark = r.vm.now; w.took = long; w.loss.push(loss); w.last = w.jobs; w.jobs = []; w.taken = 0; w.of.clear(); w.mill.at.step++; r.good++; w.steps.push(w.mill.at.step); w.saves.push(w.mill.at.saved); r.emit('send', { road: w.mill.at.step % 40, late: false }); return true;
        },
        save: () => { spend(500000); w.cost.save += 500000; w.mark = r.vm.now; if (w.broken) return false; w.kept = w.dials.slice(); w.mill.at.saved = w.mill.at.step; return true },
        load: () => { w.broken = false; spend(500000); w.mark = r.vm.now; w.dials = w.kept.slice(); const back = w.mill.at.step - w.mill.at.saved; w.cost.again += back * (w.took ?? 0); if (back) r.blame(`machine ${w.dead} died, and the mill forgot the ${back} step${back === 1 ? '' : 's'} since the last save`);  w.mill.at.step = r.good = w.mill.at.saved; w.steps.push(r.good); w.saves.push(r.good); w.jobs = []; w.taken = 0; w.of.clear(); w.machines.forEach((m: Mach) => m.free = r.vm.now); return w.mill.at.step },
      };
    },
    unit: 'ticks until the mill was ready',
    judge: r => {
      const w = r.world, loss = w.mill.at.loss.f, now = Math.max(1, r.vm.now); if (r.good >= r.total) return loss > 2 ? `the steps are done, but the loss is ${loss}. The mill learned some rows too much and others too little` : '';
      const [k, v] = Object.entries(w.cost as Record<string, number>).sort((a, b) => b[1] - a[1])[0]; return v < 1 ? '' : `${Math.round(100 * v / now)}% of the night went into ${{ save: 'saving', idle: 'machines that stood and waited', talk: 'talk inside the teams', drag: 'fast machines that waited for a slow one in their own team', again: 'steps that were forgotten', plan: 'your own planning between the steps, while every machine waited' }[k]}`;
    },
    view: r => {
      const w = r.world, thin = (a: number[]) => { const k = Math.ceil(a.length / 78); return a.filter((_, i) => i % k === 0 || i === a.length - 1) }, sums = new Map<string, number>(); for (const j of (w.jobs.length ? w.jobs : w.last ?? []) as Job[]) { const n = j.team.map(m => m.id).join('+'); sums.set(n, (sums.get(n) ?? 0) + j.end - j.begin) }
      const v = [...sums.values()], top = Math.max(...v), mean = v.reduce((a, b) => a + b, 0) / v.length, off = (f: (m: Mach) => boolean) => w.machines.filter(f).map((m: Mach) => m.id).join(', '), slow = off(m => m.h.at.alive as boolean && m.h.at.pace > 12000), dead = off(m => !m.h.at.alive);
      return [
        { kind: 'line', label: `Loss after every step, now ${w.mill.at.loss.f}. It must come under the line`, v: thin(w.loss), max: 100, limit: 2 },
        { kind: 'bars', label: `Work time of each team. Red: all waited for it.${slow ? ' Slow: ' + slow + '.' : ''}${dead ? ' Dead: ' + dead : ''}`, v, names: [...sums.keys()], bad: top > mean * 1.35 ? v.flatMap((x, i) => x === top ? [i] : []) : [] },
        { kind: 'line', label: `Steps done: ${w.mill.at.step} of ${w.S}. Dashed: saved. It falls when a machine dies`, v: thin(w.steps), v2: thin(w.saves), max: w.S },
      ];
    },
    hints: ['The end of the night tells you where the time went, and the second panel shows it: one long red bar means that all other teams stood and waited. In the third panel, look how deep the line falls when a machine dies.', 'If the mill does not fit into one machine, how many machines are enough? What if all of them are one team? job_time() costs nothing, so your program can try every plan before it starts one. And if there are two slow machines, is it better to put them into two teams or into the same one?', 'Before every step, look at the machines again. Put them in order of pace, cut them into teams, give each team rows by its speed, and choose the size of team that ends first. Now the jobs differ. A job with 3 rows and a job with 24 rows each bring one average. Should both count the same? And save neither after every step nor once in a night: weigh the time for one save against the steps that you would lose.', "def plan():\n    machines = sorted(..., key=lambda m: m.pace)\n    plans = []\n    for size in range(1, len(machines) + 1):\n        if rows_fit(machines[:size]) > 0:\n            teams = [machines[i:i + size] for i in range(0, len(machines) - size + 1, size)]\n            ...              # rows by speed, in parts that fit. When would the last team be ready?\n    return ...               # the plan that ends first\n\nwhile is_open():\n    jobs = [start(team, rows) for team, rows in plan()]\n    wait_for(jobs)\n    if not update(jobs, [... for job in jobs]):\n        load()\n    elif mill.step - mill.saved >= ...:\n        save()"],
    card: { name: 'Distributed training: data and tensor parallel, gradient accumulation, checkpoints', plain: 'Teams of machines hold one model in parts (tensor parallel). Several teams read different rows of the same batch (data parallel). Small jobs are added up until the batch is full (gradient accumulation). Then all results are mixed by their number of rows, and only then the weights change.', work: 'PyTorch DDP and FSDP and Megatron-LM do this on thousands of GPUs. The mixing is called all-reduce, a slow machine is a straggler, and after a crash torchrun starts all workers again and they load the last checkpoint. A good time between two saves is about the square root of 2 x time of a save x time between two crashes. Simplified: here loss is how far the mill is from the best one, so it can reach 0. Real loss cannot. Real rows are shuffled, so wrong shares do quieter harm. Talk is one number, and layers spread over machines like a line of workers (pipeline parallel) are left out.', practise: 'Fit a straight line to 10 points in plain Python. Cut the points into 7 and 3, take the average gradient of each part, and mix them once half and half, once 0.7 and 0.3. Which one equals the gradient of all 10?', say: 'A run on 512 GPUs loses a machine about every three hours, and a checkpoint takes five minutes. How often do you save, and what would you improve first?', twist: 'One machine does not die. It only calculates wrong from time to time, and says nothing. How would you notice, and how far back must you go?' },
    found: ['At six in the morning the mill turns with a deep, even sound. It reads the bills as carefully as the poems now.', 'Caspian takes you up to the roof, where one can see the Far Light. He has watched it for years, with a notebook. "I collect endings," he says. "This is a word from the middle. I give it to you anyway."', 'The eleventh word is THE.'],
  },
];
