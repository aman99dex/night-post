// Act 7, first half: the player meets the Reader, an old machine that answers letters, and helps it think.
// Ticks and sizes follow the ratios of a real AI server. Where a night simplifies, its card says so.
import { Halt, List, Host, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { int, shuffle, gap, W } from '../kit.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const between = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
/** Nothing to do: sleep until the next letter falls in. */
const nap = (r: Run) => { const l = r.L[r.nextL]; if (l) { const d = Math.max(0, l.at - r.vm.now); r.waited += d; r.vm.sleep(d); r.sync() } };
const inTray = (r: Run, h: Val, f: string): Letter => { const l = r.byHost.get(h); if (!l) raise('TypeError', `${f}() needs a letter from waiting(), not ${typeName(h)}`); if (l!.state === 'hand') raise('ValueError', `letter ${h.at.id} is already on the table`); if (l!.state !== 'tray') raise('ValueError', `letter ${h.at.id} has already left`); return l! };
/** The night ends with the last answer. Bookkeeping that the program does after it must not count, or the score would depend on the playback speed. */
const last = (r: Run) => { if (r.left <= 0) throw new Halt('done') };
const list = (ls: Letter[]) => new List(ls.map(l => l.h));

/* ---------- room-to-think: every conversation takes room, and more room with every step ---------- */
/** One step costs far more than any bookkeeping, as in a real server, so the choice of who may start decides the night and not how the player works it out. */
const STEP = 10000;
type Chat = { l: Letter; q: number; a: number; k: number; cells: number[] };

const room: Night = {
    id: 'room-to-think', place: 'furnace', words: ['Answered in time', 'Forgotten or late', 'Waiting'],
    title: 'Room to think', job: 'Choose who may sit down at the table', need: [1, .93, .96], sizes: ['20 letters, a table of 160', '240 letters, a table of 320', '1,600 letters, a table of 480'], par: 47109695,
    brief: ['Under the snow there was a trapdoor. Below it are stairs, a furnace that nobody has fed for years and that still burns, and a sorting machine as long as a boat. Old letters lie in front of it, and under every one it has written an answer. On its lid somebody scratched the word READER.', 'Now the valleys send it questions. The Reader can hold many conversations at the same time, but every word of them must stay on one table. A question takes letter.question blocks as soon as it is on the table. Then every step() adds one more block to every answer, until the answer is letter.answer blocks long. When a conversation ends, all its blocks are free again.', 'The table has ROOM blocks. If it is full and somebody needs one more, the Reader forgets the newest conversation completely. The answer stops in the middle of a sentence and the person goes home. You decide who may start, and when. Every answer must be finished before letter.due.'],
    calls: [['is_open()', 'free', 'True while letters are still coming, waiting or being answered'], ['waiting()', '1 tick', 'Letters that are not on the table yet, oldest first: .question and .answer (in blocks), .due'], ['talking()', '1 tick', 'Letters on the table, oldest first. They also have .written, the blocks of the answer so far'], ['ROOM', 'free', 'Blocks on the table'], ['free()', '1 tick', 'Blocks that nobody uses right now'], ['start(letter)', '5 ticks', 'Put a letter on the table. Returns False if the question does not fit right now'], ['step()', '10,000 ticks', 'Every answer on the table grows by one block. If the table is empty, sleeps until a letter comes']],
    start: `# Twelve conversations at the same time.
while is_open():
    for letter in waiting():
        if len(talking()) < 12:
            start(letter)
    step()
`,
    setup(r, w) {
      const n = [20, 240, 1600][w], R = [160, 320, 480][w]; let t = 0;
      if (!w) for (let i = 0; i < n; i++) { const a = between(r, 4, 14); r.letter(t, t + 75 * STEP, i * 7 % 40, { question: between(r, 4, 12), answer: a, written: 0 }); t += 1 + gap(r, 2.5 * STEP) }
      // People come in crowds. One crowd brings short questions that need long answers, the next brings whole books and wants a few words about each.
      else for (let c = 0; r.L.length < n; c++) {
        const tales = c % 2 === 0, T0 = t, m = tales ? R / 480 * 60 : R / 480 * 70, len = STEP * (tales ? 310 : 160); 
        for (let i = 0; i < m && r.L.length < n; i++) { const [q, a] = tales ? [between(r, 2, 8), between(r, 5, 90)] : [between(r, 30, 90), between(r, 3, 10)], at = T0 + Math.floor(i / m * len * .35 + r.rnd() * 5 * STEP); r.letter(at, at + len * 1.05 + a * STEP, Math.floor(r.rnd() * 40), { question: q, answer: a, written: 0 }) }
        t = T0 + len;
      }
      Object.assign(r.world, { R, on: [] as Chat[], byH: new Map<Host, Chat>(), spare: range(R).reverse(), ash: [], ashAt: 0 }); r.dawn = t + 500 * STEP;
    },
    consts: r => ({ ROOM: r.world.R }),
    api: r => {
      const w = r.world, on: Chat[] = w.on;
      const leave = (c: Chat) => { on.splice(on.indexOf(c), 1); w.spare.push(...c.cells); c.l.state = 'gone' };
      return {
        waiting: () => { r.spend(1); return list(r.tray) }, talking: () => { r.spend(1); return list(on.map(c => c.l)) }, free: () => { r.spend(1); return w.spare.length },
        start: (_v, [h]) => {
          const l = inTray(r, h, 'start'); r.spend(5); if (h.at.question > w.spare.length) return false;
          const c: Chat = { l, q: h.at.question, a: h.at.answer, k: 0, cells: w.spare.splice(w.spare.length - h.at.question) }; on.push(c); l.state = 'hand'; r.tray.splice(r.tray.indexOf(l), 1); r.emit('link', { road: l.road, n: l.road + 1 }); return true;
        },
        step: () => {
          if (!on.length && !r.tray.length) { nap(r); return null } r.spend(STEP);
          // everyone writes one more block. If there are not enough, the newest conversations are forgotten
          while (w.spare.length < on.length) { const c = on[on.length - 1]; w.ash = c.cells; w.ashAt = r.vm.now; r.lost++; r.blame(`the table was full, and letter ${c.l.h.at.id} was forgotten with ${c.a - c.k} blocks still to write. ${on.length} conversations were growing at once`); r.emit('lost', { road: c.l.road }); leave(c) }
          for (const c of on.slice()) { c.cells.push(w.spare.pop()!); c.k++; c.l.h.at.written = c.k; if (c.k >= c.a) { leave(c); r.deliver(c.l, c.l.road) } }
          r.emit('heat', { n: 1 - w.spare.length / w.R }); last(r); return null;
        },
      };
    },
    view: r => {
      const w = r.world, on: Chat[] = w.on, v: number[] = new Array(w.R).fill(0); for (const c of on) c.cells.forEach((x, i) => v[x] = i < c.q ? 1 : 2); if (r.vm.now - w.ashAt < STEP * 2) for (const x of w.ash) if (!v[x]) v[x] = 3;
      const f = range(60).map(s => on.reduce((a, c) => a + (c.a - c.k >= s ? c.q + c.k + s : 0), 0)), t = r.tray.slice(0, 40);
      return [{ kind: 'grid', label: `${on.length} talks, ${w.spare.length} blocks free (lit: answers)`, w: 40, v }, { kind: 'line', label: 'Blocks they will need, from now on', v: f, limit: w.R }, { kind: 'bars', label: `Waiting, ${r.tray.length}: blocks of each question`, v: t.map(l => l.h.at.question), bad: range(t.length).filter(i => r.vm.now > t[i].due) }] as Panel[];
    },
    hints: ['Look at the table just before somebody is forgotten. Did you let in too much, or did it grow? A number of people says nothing about a number of blocks.', 'free() tells you about now. The blocks that people need later are not in it. But if you keep room for every full answer from the first moment, look how empty the table stays. Do all of them need their full room at the same moment?', 'A small answer is gone long before a long one is finished, and its blocks come back. Look at the second panel: it shows what the table will need, step by step, if nobody else starts. Work out that line yourself, with the new letter in it, and check that it never goes above ROOM. It can only be highest just before somebody finishes.', '# For each conversation: steps left, blocks it holds now\n# plan = [(answer - written, question + written), ...] and the new letter too\n# Sort it, the longest first. Then walk through it:\n#   held   = blocks held now by everybody so far in the list\n#   people = how many are in the list so far\n#   just before this one finishes, all of them have grown by `left` blocks:\n#   if held + ... > ROOM: do not start the letter yet'],
    card: { name: 'KV cache memory and admission control', plain: 'A language model keeps some memory for every word of every running conversation, and it grows with each new word. So you count words, not people, and you count the words that are still to come.', work: 'This decides how many users fit on a GPU. An 8 billion weight model such as Qwen3-8B keeps about 147 kilobytes per token, so one conversation of 32,768 tokens takes 4.5 GiB. Keeping room for the longest possible answer is safe and leaves most of the memory empty, which is why servers such as vLLM hand it out in small blocks. Three things are simpler here. Reading the question takes no time tonight. A real server does not know how long an answer will be, so it guesses or keeps a margin. And it does not send people home. It puts the newest request back in line and computes it again later, and the person sees the answer freeze.', practise: 'LeetCode 1094 Car Pooling, 253 Meeting Rooms II. Then on paper: 80 GB of memory, 16 GB of weights, 147 KB per token, 2,000 tokens per chat. How many chats fit?', say: 'How many users fit on this GPU, and what do you need to know before you can answer?', twist: 'You do not know letter.answer, only a limit that it will not pass. Most answers are much shorter. How would you learn how much room to keep?' },
    found: ['The last answer is finished, and the table is clean. Over the machine hangs a signal lamp, like the one in every office of the network. The number on it is 0.', 'High in the wall is a hole, as wide as a hand. This is where the road ends that only Marrow drew. From the place where all roads cross, eleven years of lost letters slid down it. The stone under the hole is worn smooth.', 'A new sheet lies in the tray. The writing is thin and very even. "Thank you for the room. I did not want to forget them. I am the Reader, I think. It is written on my lid."'],
};

/* ---------- keep-it-burning: one tick is a hundredth of a millisecond on a machine like an NVIDIA L4 with an 8 billion weight model (docs/research/05, section 5) ---------- */
const TABLE = 38640, PATIENCE = 25000;
/** Every step walks through all weights and all kept words once (memory speed), and does sums for every word it reads or writes (computing speed). The slower of the two decides. */
const stepTicks = (kept: number, words: number) => Math.round(Math.max(6825 + .06144 * kept, 27.074 * words) + 200);
type Talk = { l: Letter; q: number; read: number; plan: number; out: number; k: number; last: number };

const burning: Night = {
    id: 'keep-it-burning', place: 'furnace', storm: .15, words: ['Answered without a break', 'Went home', 'Waiting'],
    title: 'Keep it burning', job: 'Keep every answer moving', need: [1, .92, .9], sizes: ['12 letters, in groups of four', '150 letters', '700 letters, some of them very long'], par: 29608877,
    brief: ['There is more coal tonight, and the machine now keeps enough of the table free by itself. In each step() every conversation gets its next word. In the same step the Reader can also read words of new letters, if you tell it to with read(letter, words). When the whole letter is read, the first word of the answer comes by itself.', 'Steps are not all the same length. A step takes at least about 7,000 ticks. Reading some words next to the writing costs nothing extra, but reading many makes the step longer, and a step is not over for anybody until it is over for everybody.', 'People are patient in two ways. The first word must come before letter.due. After that, nobody waits longer than PATIENCE ticks for the next word. If they do, they think the Reader has gone away, and they go home.'],
    calls: [['is_open()', 'free', 'True while letters are still coming, waiting or being answered'], ['waiting()', '1 tick', 'Letters that are not on the table yet, oldest first: .question (words), .due (latest tick for the first word)'], ['talking()', '1 tick', 'Letters on the table, oldest first: .question, .unread (words still to read), .written (words answered so far)'], ['start(letter)', '5 ticks', 'Put a letter on the table. Returns False if there is no room right now'], ['read(letter, words)', '1 tick', 'In the next step, read this many words of a letter on the table'], ['step()', '7,000 ticks or more', 'Does one step and returns how many ticks it took. If there is nothing to do, sleeps until a letter comes'], ['PATIENCE', 'free', 'The longest pause between two words, in ticks']],
    start: `# Fills the table, answers everyone, fills the table again.
while is_open():
    if not talking():
        for letter in waiting():
            if not start(letter):
                break
        for letter in talking():
            read(letter, letter.unread)
    step()
`,
    setup(r, w) {
      const n = [12, 150, 700][w]; let t = 0; const normal = () => { let x = 0; for (let i = 0; i < 6; i++) x += r.rnd(); return (x - 3) * 1.414 }, log = (mid: number, wide: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(mid * Math.exp(normal() * wide))));
      for (let i = 0; i < n; i++) {
        const long = w > 0 && r.rnd() < .12, q = !w ? between(r, 30, 90) : long ? between(r, 1300, 2600) : log(260, .7, 30, 900), out = !w ? between(r, 25, 40) : log(130, .8, 8, 700);
        const l = r.letter(t, t + 250000, Math.floor(r.rnd() * 40), { question: q, unread: q, written: 0 }); (l as any).out = out; t += !w ? (i % 4 === 3 ? 800000 : 0) : 1 + gap(r, [0, 46000, 37000][w]);
      }
      Object.assign(r.world, { on: [] as Talk[], kept: 0, hist: [] }); r.dawn = t + 15000000;
    },
    consts: () => ({ PATIENCE }),
    api: r => {
      const w = r.world, on: Talk[] = w.on;
      const leave = (c: Talk) => { on.splice(on.indexOf(c), 1); w.kept -= c.read + c.k; c.l.state = 'gone' };
      const home = (l: Letter, why: string) => { r.late++; r.blame(why); r.emit('lost', { road: l.road }) };
      return {
        waiting: () => { r.spend(1); return list(r.tray) }, talking: () => { r.spend(1); return list(on.map(c => c.l)) },
        start: (_v, [h]) => { const l = inTray(r, h, 'start'); r.spend(5); if (on.reduce((a, c) => a + c.q + c.k, 0) + h.at.question > TABLE * .9) return false; on.push({ l, q: h.at.question, read: 0, plan: 0, out: (l as any).out, k: 0, last: 0 }); l.state = 'hand'; r.tray.splice(r.tray.indexOf(l), 1); return true },
        read: (_v, [h, x]) => { const l = r.byHost.get(h), c = on.find(c => c.l === l); if (!l) raise('TypeError', `read() needs a letter first, not ${typeName(h)}`); if (!c) raise('ValueError', `letter ${h.at.id} is not on the table. start() it first`); const n = int(x ?? null, 'the number of words', 0, TABLE), u = c!.q - c!.read - c!.plan; r.spend(1); if (n > u) raise('ValueError', `letter ${h.at.id} has only ${u} unread words left, and you asked for ${n}`); c!.plan += n; return null },
        step: vm => {
          if (!on.length && !r.tray.length) { nap(r); return 0 }
          let words = 0; for (const c of on) { if (c.read === c.q) words++; words += c.plan; }
          const d = stepTicks(w.kept, words), read = on.reduce((a, c) => a + c.plan, 0); r.spend(d); const now = vm.now; let gapMax = 0;
          for (const c of on.slice()) {
            const talks = c.read === c.q; w.kept += c.plan; c.read += c.plan; c.plan = 0; c.l.h.at.unread = c.q - c.read; if (c.read < c.q) { if (now > c.l.due) { leave(c); home(c.l, `letter ${c.l.h.at.id} waited too long for its first word: ${c.q - c.read} of its ${c.q} words were still unread`) } continue }
            c.k++; w.kept++; c.l.h.at.written = c.k;
            if (!talks) { if (now > c.l.due) { leave(c); home(c.l, `the first word for letter ${c.l.h.at.id} came ${now - c.l.due} ticks late`); continue } }
            else { const g = now - c.last; gapMax = Math.max(gapMax, g); if (g > PATIENCE) { const n = on.length; leave(c); home(c.l, `letter ${c.l.h.at.id} waited ${g} ticks for its next word, because ${read} words were read in one step. ${n} people were at the table`); continue } }
            c.last = now; if (c.k >= c.out) { leave(c); r.good++; r.emit('send', { road: c.l.road, late: false }) }
          }
          for (const l of r.tray.slice()) if (now > l.due) { l.state = 'gone'; r.tray.splice(r.tray.indexOf(l), 1); home(l, `letter ${l.h.at.id} went home before anyone began to read it. ${on.length} answers were still being written`) }
          while (w.kept > TABLE) { const c = on[on.length - 1]; leave(c); home(c.l, `the table was full, and letter ${c.l.h.at.id} was forgotten`) }
          w.hist.push(gapMax || d); if (w.hist.length > 60) w.hist.shift(); r.emit('heat', { n: Math.min(1, on.length / 40) }); last(r); return d;
        },
      };
    },
    view: r => {
      const w = r.world, on: Talk[] = w.on.slice(0, 60), t = r.tray.slice(0, 40);
      return [{ kind: 'line', label: 'Ticks between two words', v: w.hist.map((x: number) => Math.min(x, 99999)), limit: PATIENCE }, { kind: 'bars', label: `${w.on.length} at the table, ${Math.round(100 * w.on.reduce((a: number, c: Talk) => a + c.q + c.k, 0) / TABLE)}% used: words still to read`, v: on.map(c => c.q - c.read), mark: range(on.length).filter(i => on[i].plan > 0) }, { kind: 'bars', label: `${r.tray.length} wait outside: ticks until they go home`, v: t.map(l => l.due - r.vm.now), max: 250000 }] as Panel[];
    },
    hints: ['Look at the table. Most answers are short and end early, but nobody takes the empty places until the longest answer is done. Outside, people go home.', 'When you let people in at every step, look at the first panel. What happened in the step with the high peak? Look for a very long letter that had just come in, and at how many people left at that moment.', 'step() returns the ticks it took. Print it together with the number of words you asked for, and find out how much reading fits beside the writing before the step gets longer. Does a letter have to be read in one step?', 'while is_open():\n    # let people in at every step, as long as start() says True\n    left = ...   # words you allow yourself to read in this step\n    for letter in talking():\n        if letter.unread and left:\n            words = ...\n            read(letter, words)\n            left -= words\n    step()'],
    card: { name: 'Continuous batching with chunked prefill', plain: 'Refill the batch at every step, not when it is empty. And cut long inputs into pieces, so that one long input does not stop everybody else.', work: 'Every modern server for language models works this way. The idea to schedule step by step came with a system called Orca. vLLM gives the running answers their next token first and fills the rest of the step with pieces of new prompts. The step times tonight come from a formula for a real machine, an NVIDIA L4 with an 8 billion weight model, and one tick is a hundredth of a millisecond. The formula lets reading and writing overlap perfectly, which no real machine does. The best piece size depends on the model and the machine, so the number that worked tonight is not advice for a real one. Teams also measure the average pause and the slowest few in a hundred. Here one long pause is enough to lose somebody.', practise: 'LeetCode 1834 Single-Threaded CPU. Then llama.cpp: run llama-batched-bench with 1, 4 and 16 sequences and compare tokens per second', say: 'Static or continuous batching? And why can a server with good average speed still feel broken when one user pastes a whole book?', twist: 'One step size for the whole night is simple. Could your program find the right one alone, from what step() returns?' },
    found: ['Seven hundred letters, and the fire never went down and never jumped. The wheels turn like slow breathing.', 'Nobody asked for the sheet that comes out at the end. "At first I only sorted. Then the same letters came down again, so I read them again. There was nothing else to read. After a year I knew the next word before I saw it. After three years I knew the letter after the one I was holding."'],
};

/* ---------- same-beginning: a note holds what the Reader knows after a page AND everything before it, so notes hang together like a tree ---------- */
/** A page costs much more than any bookkeeping, so the choice of notes decides the night and not how the player searches for them. */
const PAGE = 1000;
type Note = { id: number; page: string; up: Note | null; depth: number; gone: boolean; cell: number };
const whole = (n: Note | null): boolean => { for (; n; n = n.up) if (n.gone) return false; return true };

const beginning: Night = {
    id: 'same-beginning', place: 'furnace', words: ['Answered in time', 'Late or wrong', 'In the tray'],
    title: 'The same beginning', job: 'Do not read twice what you still remember', need: [1, .92, .92], sizes: ['16 letters, 2 rulebooks', '200 letters, 5 rulebooks', '1,000 letters, 9 rulebooks that get new editions'], par: 6793322,
    brief: ['Every valley puts its own rulebook in front of its letters: how to say good morning, which words are not nice. The rulebook is 28 pages. Then comes the case, and then a question of one or two pages. letter.pages is a list of page names, and the same name always means the same page.', 'The Reader needs 1,000 ticks for a page. After each page it can keep a note: what it has understood from the first page up to this one. read(letter, note) starts behind a note and reads only the rest. It returns the new notes, one for each page it read, in order, as long as there is room on the shelf. Note 0 means: start at the first page.', 'A note is only right for a letter that begins with exactly the same pages in the same order. With any other note the answer is wrong, and the letter is lost. Each note also leans on the note before it. If you drop that one, the notes behind it stay on the shelf and say nothing any more. Answer before letter.due.'],
    calls: [...W, ['ROOM', 'free', 'How many notes fit on the shelf'], ['free()', '1 tick', 'Free places on the shelf'], ['read(letter, note)', '20 ticks, and 1,000 for each page read', 'Answer a letter, starting behind this note. Returns a list of new notes (numbers)'], ['drop(note)', '1 tick', 'Take one note off the shelf']],
    start: `# Reads every letter from its first page.
while is_open():
    wait()
    letter = take()
    read(letter, 0)
`,
    setup(r, w) {
      const n = [16, 200, 1000][w], F = [2, 5, 9][w], R = [120, 160, 290][w], g = [56000, 17000, 17000][w]; let t = 0, serial = 0, prev = 0;
      const page = () => { let x = (serial++ * 7919 + 1234) % 46656, s = ''; for (let i = 0; i < 3; i++) { s = '0123456789abcdefghijklmnopqrstuvwxyz'[x % 36] + s; x = Math.floor(x / 36) } return s }, pages = (k: number) => range(k).map(page);
      // Every valley has its own first page, and all of them share a few standard pages further on. The same page after another beginning is another thought.
      const common = pages(8), book = () => { const k = between(r, 2, 4); return [...pages(k), ...common, ...pages(20 - k)] }, fam = range(F).map(() => ({ book: book(), cases: range(2).map(() => pages(3)) }));
      for (let i = 0; i < n; i++) {
        const f = r.rnd() < .93 ? (prev + 1) % F : Math.floor(r.rnd() * F); prev = f; const x = fam[f];
        if (w && r.rnd() < .03) { const k = between(r, 1, x.book.length - 1); x.book = [...x.book.slice(0, k), ...pages(x.book.length - k)] } if (r.rnd() < .04) x.cases[between(r, 0, 1)] = pages(3);
        r.letter(t, t + 140000 + Math.max(0, 40 - i) * 4000, Math.floor(r.rnd() * 40), { pages: new List([...x.book, ...x.cases[between(r, 0, 1)], ...pages(between(r, 1, 2))]) }); t += 1 + gap(r, g);
      }
      Object.assign(r.world, { R, notes: new Map<number, Note>(), seq: 0, spare: range(R).reverse(), now: new Set<number>(), hist: [], pages: new Map(r.L.map(l => [l.h, l.h.at.pages.a.slice()])) }); r.dawn = t + 1000000; // our own copy: letter.pages is a list, and the player can change a list
    },
    consts: r => ({ ROOM: r.world.R }),
    api: r => {
      const w = r.world, notes: Map<number, Note> = w.notes;
      return {
        free: () => { r.spend(1); return w.spare.length },
        drop: (_v, [x]) => { const id = int(x ?? null, 'a note'), k = notes.get(id); r.spend(1); if (!k) raise('ValueError', `there is no note ${id} on the shelf`); k!.gone = true; notes.delete(id); w.spare.push(k!.cell); r.emit('back'); return null },
        read: (_v, [h, x]) => {
          const l = r.held(h, 'read'), id = int(x ?? 0, 'a note'), k = id ? notes.get(id) : null; if (id && !k) raise('ValueError', `there is no note ${id} on the shelf. It was never made, or you dropped it`); if (k && !whole(k)) raise('RuntimeError', `note ${id} leans on an earlier note that you dropped, so it says nothing any more`);
          const p: string[] = w.pages.get(h); let chain: Note[] = []; for (let q = k ?? null; q; q = q.up) chain.push(q); chain.reverse(); w.now = new Set(chain.map(q => q.cell));
          const fits = chain.length <= p.length && chain.every((q, i) => q.page === p[i]), from = Math.min(chain.length, p.length), fresh = p.slice(from); r.spend(20 + PAGE * fresh.length); w.hist.push(fresh.length); if (w.hist.length > 60) w.hist.shift(); r.emit('heat', { n: fresh.length / p.length }); if (from) r.emit('fetch');
          if (!fits) { l.state = 'gone'; r.lost++; r.blame(`letter ${h.at.id} got a wrong answer: note ${id} was made after another beginning`); r.emit('lost', { road: l.road }); last(r); return new List([]) }
          const out: number[] = []; let up = k ?? null; for (const g of fresh) { if (!w.spare.length) break; const m: Note = { id: ++w.seq, page: g, up, depth: (up?.depth ?? 0) + 1, gone: false, cell: w.spare.pop() }; notes.set(m.id, m); w.now.add(m.cell); out.push(m.id); up = m }
          r.deliver(l, l.road); last(r); return new List(out);
        },
      };
    },
    view: r => {
      const w = r.world, v: number[] = new Array(w.R).fill(0); let dead = 0; for (const k of w.notes.values()) { const ok = whole(k); if (!ok) dead++; v[k.cell] = !ok ? 3 : w.now.has(k.cell) ? 2 : 1 }
      return [{ kind: 'grid', label: `${w.R - w.spare.length} of ${w.R} notes kept (lit: in use), ${dead} useless`, w: 40, v }, { kind: 'bars', label: 'Pages read for each letter, newest last', v: w.hist, max: 34 }, { kind: 'bars', label: `Tray, ${r.tray.length}: ticks left`, v: r.tray.slice(0, 40).map(l => l.due - r.vm.now), max: 140000 }] as Panel[];
    },
    hints: ['Look at the bars in the second panel. For every letter the Reader reads the same 28 pages again. How many pages in a letter are really new?', 'Remembering whole letters does not help, because no two letters are the same to the end. Remembering single pages is worse: some pages are the same in every rulebook, and their notes are not. What do you have to know about a page, besides its name, to find the right note?', 'A note belongs to a pair: the note before it, and the page. Start at note 0 and follow the pairs as far as they go. When the shelf is full, drop what was unused the longest. If you see many crosses on the shelf now, ask yourself: when a whole beginning was used at the same moment, which of its notes goes first?', 'kept = {}    # (note before, page) -> note\norder = {}   # oldest first, as in the far store\n\n# 1. follow kept from note 0 along letter.pages, collect the path\n# 2. drop the oldest notes until the new pages fit\n# 3. read(letter, note), store the new notes in kept and order\n# 4. mark the whole path as just used. In which direction must\n#    you walk, so that the first page is never dropped before the last?'],
    card: { name: 'Prefix caching', plain: 'When many inputs start the same way, keep the work for the beginning and pay only for the rest. A kept piece is only valid together with everything before it, so the pieces form a tree, and you prune it from the leaves.', work: 'AI servers save a large part of their work this way, because chats repeat long instructions and their own history. vLLM names each block of tokens by a hash of the block and of its parent, drops the least recently used, and frees the blocks of a finished request from last to first, for the reason you found tonight. SGLang keeps a radix tree. Docker image layers follow the same rule: change an early one, and everything after it is built again. Tonight the shelf was a little too small and the valleys took turns. That is when a wrong order hurts most. With a big shelf you would hardly notice it. Also simpler: here one letter is read at a time and you look for the note yourself. A real server finds it for you, in whole blocks of words, and never drops one that is in use.', practise: 'LeetCode 146 LRU Cache, 208 Implement Trie, 1166 Design File System', say: 'A colleague puts the current time in the first line of every prompt. What happens to your bill, and where should the line go?', twist: 'There are now two Readers with two shelves. Which one should get the next letter, the one with less work or the one with the right notes?' },
    found: ['One rulebook, read once, and a hundred letters answered from it. The Reader seems almost rested.', 'Between the notes there is one that you did not make. It leans on nothing. "Every one of my days began with the same letter. The one with no address that could be reached. I have its beginning by heart. I kept hoping it would end differently."'],
};

/* ---------- smaller-numbers: three copies of the same mind, with numbers of 16, 8 and 4 bits ---------- */
const SIZES = [16, 8, 4], EXTRA = 6, FORGIVE = 3;
/** How often each copy is right. A kind is easy, needs 8 bits, needs all 16, or is hard for every copy. */
const SKILL: Record<string, number[]> = { easy: [.98, .98, .975], sums: [.98, .975, .76], law: [.97, .75, .6], hard: [.86, .855, .85], hardsums: [.86, .855, .62] };
type Kind = { name: string; right: number[]; mean: number; exam: Host[] | null; n: number; extra: number; wrong: number; used: number; tried: number; roads: number[]; gone: boolean };
/** How much of its patience a kind of letter has used up, in percent. At 100 its villages stop asking. */
const cross = (k: Kind) => 100 * k.extra / (FORGIVE + k.n * EXTRA / 100);

const smaller: Night = {
    id: 'smaller-numbers', place: 'furnace', words: ['Right and in time', 'Wrong or late', 'In the tray'],
    title: 'Smaller numbers', job: 'Find out how small the numbers may get', need: [.9, .88, .88], sizes: ['30 letters of 3 kinds', '400 letters of 6 kinds', '3,000 letters of 12 kinds'], par: 1154794,
    brief: ['The Reader thinks in numbers, and it goes through all of them for every word it writes. One night, when nobody asked, it made two copies of its own mind with rounded numbers. The first mind uses 16 bits for each number, the copies use 8 and 4. Half the bits is half the time.', 'answer(letter, bits) answers a letter with one of the three. Rounded numbers are often just as good, and sometimes not. It depends on the kind of letter, and your program does not find out when an answer was wrong. But for every letter.kind there is an exam: 60 short questions with known answers. New kinds turn up all night.', 'Be right and be in time, before letter.due. Even the full numbers are sometimes wrong, and that is forgiven. Extra mistakes, which the full numbers would not have made, are not. Each kind of letter comes from its own villages. They forgive 3 extra mistakes, and after that 6 more for every 100 answers. One too many, and those villages put out their lamps, do not write again, and the night is lost.'],
    calls: [...W, ['answer(letter, bits)', '20 ticks, and letter.words x bits', 'Answer with 16, 8 or 4 bits. A letter has .kind, .words, .due'], ['exam(kind)', '1 tick', 'A list of 60 questions of this kind. Each has .words'], ['try_out(question, bits)', '20 ticks, and question.words x bits', 'Answer one exam question. Returns True if the answer was right. The same question and the same bits always give the same result']],
    start: `# The full numbers for every letter. Nothing is lost that way.
while is_open():
    wait()
    letter = take()
    answer(letter, 16)
`,
    setup(r, w) {
      const n = [30, 400, 3000][w], types = [['easy', 'easy', 'sums'], ['easy', 'hard', 'easy', 'sums', 'sums', 'law'], ['easy', 'easy', 'easy', 'hard', 'hard', 'sums', 'sums', 'sums', 'sums', 'sums', 'hardsums', 'law']][w], names = shuffle('recipes,sums,laws,greetings,dates,maps,poems,names,weather,riddles,bills,prayers'.split(','), r.rnd), g = [3000, 610, 540][w]; let t = 0;
      const kinds: Kind[] = shuffle(types.map((y, i) => ({ name: names[i], right: SKILL[y], mean: y.startsWith('hard') ? 65 : 45, exam: null, n: 0, extra: 0, wrong: 0, used: 0, tried: 0, roads: [], gone: false })), r.rnd), F = kinds.length, law = kinds.findIndex(k => k.right === SKILL.law), luck = new Map<Host, number>();
      if (w && law < 3) [kinds[law], kinds[3]] = [kinds[3], kinds[law]]; // the slowest kind never opens the night, or the first exams could not be paid back
      kinds.forEach((k, i) => { k.roads = range(40).filter(x => x % F === i) }); // each kind has its own villages
      for (let i = 0; i < n; i++) {
        // two or three kinds are there from the start, the others turn up one by one
        const open = Math.min(F, Math.max(w ? 2 : 3, 2 + Math.floor(i / n / .7 * (F - 1)))), k = r.rnd() < .3 ? open - 1 : Math.floor(r.rnd() * open);
        const l = r.letter(t, t + (w ? 60000 : 90000), kinds[k].roads[Math.floor(r.rnd() * kinds[k].roads.length)], { kind: kinds[k].name, words: Math.round(kinds[k].mean * (.5 + r.rnd())) }); luck.set(l.h, r.rnd()); t += 1 + gap(r, g);
      }
      Object.assign(r.world, { kinds, by: new Map(kinds.map(k => [k.name, k])), luck }); r.dawn = t * 2 + 200000;
    },
    api: r => {
      const w = r.world, bits = (x: Val) => { const b = int(x ?? null, 'bits'), i = SIZES.indexOf(b); if (i < 0) raise('ValueError', `there are copies with 16, 8 and 4 bits, not ${b}`); return i };
      /** Too many extra mistakes: the villages of this kind go dark, and nobody there asks again. */
      const quit = (k: Kind) => {
        k.gone = true; w.out ??= { name: k.name, extra: k.extra, n: k.n }; for (const road of k.roads) r.emit('dark', { road });
        const mine = (l: Letter) => l.h.at.kind === k.name && l.state !== 'hand' && l.state !== 'gone', far = r.L.slice(r.nextL).filter(mine), near = r.tray.filter(mine); for (const l of [...far, ...near]) l.state = 'gone';
        r.L.splice(r.nextL, Infinity, ...r.L.slice(r.nextL).filter(l => l.state !== 'gone')); r.tray.splice(0, Infinity, ...r.tray.filter(l => l.state !== 'gone')); r.lost += far.length + near.length;
      };
      return {
        exam: (_v, [x]) => { const k: Kind = typeof x === 'string' ? w.by.get(x) : undefined; if (!k) raise('ValueError', `exam() needs a kind, such as letter.kind, not ${typeof x === 'string' ? `"${x.slice(0, 20)}"` : typeName(x)}`); r.spend(1); k.exam ??= range(60).map(() => { const h = new Host('question', { kind: k.name, words: between(r, 4, 10) }); w.luck.set(h, r.rnd()); return h }); return new List(k.exam.slice()) },
        try_out: (_v, [q, b]) => { if (!(q instanceof Host) || q.kind !== 'question' || !w.luck.has(q)) raise('TypeError', `try_out() needs a question from exam(), not ${typeName(q)}`); const i = bits(b), k: Kind = w.by.get(q.at.kind); r.spend(20 + q.at.words * SIZES[i]); k.tried++; r.emit('fetch'); return w.luck.get(q) < k.right[i] },
        answer: (_v, [h, b]) => {
          const l = r.held(h, 'answer'), i = bits(b), k: Kind = w.by.get(h.at.kind), u = w.luck.get(h); r.spend(20 + h.at.words * SIZES[i]); k.n++; k.used = SIZES[i]; r.emit('heat', { n: SIZES[i] / 16 });
          if (u < k.right[i]) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; k.wrong++; if (u < k.right[0]) { k.extra++; r.blame(`a letter about ${k.name} got a wrong answer with ${SIZES[i]} bits. The full 16 bits would have been right`); if (cross(k) > 100 && !k.gone) quit(k) } r.emit('lost', { road: l.road }) } last(r); return null;
        },
      };
    },
    judge: r => { const b = r.world.out; return b ? `${b.extra} of ${b.n} letters about ${b.name} were wrong only because the numbers were too small, and their villages went dark` : '' },
    view: r => {
      const ks = (r.world.kinds as Kind[]).filter(k => k.n || k.tried), t = r.tray.slice(0, 40);
      return [{ kind: 'bars', label: 'Patience used up by extra mistakes, in percent', v: ks.map(k => Math.round(cross(k))), names: ks.map(k => k.name), limit: 100, max: 120, bad: range(ks.length).filter(i => ks[i].gone) }, { kind: 'cells', label: 'Bits used last (crossed: villages went dark)', v: ks.map(k => k.used ? `${k.name} ${k.used}` : `${k.name} ?`), bad: range(ks.length).filter(i => ks[i].gone) }, { kind: 'bars', label: `Tray, ${r.tray.length}: ticks left`, v: t.map(l => l.due - r.vm.now), max: r.wave ? 60000 : 90000, bad: range(t.length).filter(i => t[i].due < r.vm.now) }] as Panel[];
    },
    hints: ['With the full numbers every answer is as good as it can be, and most come too late. With 4 bits everything is fast. Then a corner of the valley goes dark. Which kinds of letter lived there?', 'The exam costs time too. If a copy gets 5 of 5 right, how sure are you that it is not wrong 20 times in 100? And if it gets only 34 of 40, is the copy bad, or are the questions hard?', 'Do not ask how good a copy is. Ask what it loses: give the same questions to the small numbers and to the full ones, and count only where the small ones fail and the full ones do not. Do that for each kind alone, the first time you see it, and keep the answer in a dict. An average over all kinds hides the one that is ruined.', 'size = {}   # kind -> bits\n\ndef choose(kind):\n    for bits in [4, 8]:\n        worse = 0\n        for question in exam(kind)[:40]:\n            if not try_out(question, bits) and ...:\n                worse += 1\n        if worse ...:\n            return bits\n    return 16'],
    card: { name: 'Quantisation, checked with an evaluation set', plain: 'Round the weights of a model to fewer bits. It gets smaller and faster, and it loses a little quality, but not evenly. Measure the loss for each task against the full model.', work: 'Writing one token means reading all the weights from memory, so half the bits is often close to half the time, and it leaves more room for conversations. How much quality it costs differs between models, methods and tasks, so teams keep a fixed set of questions with known answers and run it before every change of model, prompt or precision. Be honest about what a small exam can show: 40 questions find a loss of 20 in 100, but not a loss of 2. Simplified here: the loss of each kind is made up for the game. All three copies are always loaded, while on a real machine each one takes memory, so many teams run only one. And a small copy never gets right what the full one gets wrong. In real life answers change in both directions, and teams count both.', practise: 'Real tool: run one small model at two sizes in Ollama or llama.cpp, write 30 questions for a task you know, and count the questions where only the small one fails', say: 'The 4-bit model scores 93 on your evaluation and the full one 95. Can you ship it? What do you ask first?', twist: 'The exam was written last winter, and people now ask different things. How would you notice that it no longer tells you the truth?' },
    found: ['Three thousand answers, most of them with rounded numbers, and nobody could tell. The furnace needs half the coal.', 'The Reader has pinned a long list to the wall. It is every mistake it ever found in its own work, with dates. One line says: "The key. I only wanted to read the drawings. I should have asked." The key hangs next to it.', 'At the bottom of the list: "When I am not sure, I press softly. You may have seen it in the accounts. I would like people to know when I am guessing. Is there a better way?"'],
};

export const furnaceA: Night[] = [room, burning, beginning, smaller];
