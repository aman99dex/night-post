// Act 7, second half: the Reader learns to answer everyone at once, and the story ends.
// Ticks and sizes follow the ratios of a real AI server. Where a night simplifies, its card says so.
import { Halt, List, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Letter, Night, Panel, Run } from '../run.ts';
import { Host, NAMES, int, shuffle, gap, W } from '../kit.ts';

const idx = (n: number, f: (i: number) => boolean) => Array.from({ length: n }, (_, i) => i).filter(f);
const whole = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
const pick = <T>(r: Run, a: T[]): T => a[Math.floor(r.rnd() * a.length)];
const last = <T>(a: T[], n: number) => a.slice(-n);
/** The night ends with the last answer. Work the program does after it must not count, or the score would depend on the playback speed. */
const end = (r: Run) => { if (r.left <= 0) throw new Halt('done'); return null };
const line = (label: string, v: number[], v2?: number[], limit?: number): Panel => ({ kind: 'line', label, v: v.length ? v : [0], ...v2 && { v2: v2.length ? v2 : [0] }, ...limit && { limit } });
/** Ticks left for the letters nobody has started yet. */
const trayLeft = (r: Run): Panel => { const v = r.tray.slice(0, 40).map(l => l.due - r.vm.now); return { kind: 'bars', label: `${r.tray.length} waiting: ticks left for each`, v, bad: idx(v.length, i => v[i] < 0) } };

/* ---------- guess-ahead: a small mind guesses, the big one checks ---------- */
/** A check costs far more than any bookkeeping, so the choice of words decides the night and not how the player searches for them. */
const CHECK = 1000, GUESS = 200, MOST = 40;
type Word = { t: string; p: number; from?: number }; // p: how likely the little mind is right. from: its place in the person's letter, if the answer repeats it
const STOCK = ['thank you for your letter which reached us safely this morning', 'we are sorry that it took eleven years to answer you', 'please tell your family that the road is open again', 'if you have any other question please write to us at any time', 'we hope that this answer finds you well and warm', 'the office is open every night from dusk until the last letter has left', 'with kind regards from everybody at the post office on the hill', 'you do not need to pay anything for this answer'].map(s => s.split(' '));
const RARE = 'quince,harrow,4017,turpentine,Owlstead,ninepence,saffron,11,bellows,Pitwick,thimble,gimlet,73,Saltmere,wicker,plumbago,Hagstone,1908,tallow,cobalt,Fennimore,6,marl,juniper,Brack,velvet,29,sorrel,Gullet,pewter,lodestone,Vexley,512,hemp,larkspur,anvil,Umber,40,oxbow,vinegar'.split(',');
/** Words in stretches: polite phrases the little mind has seen a thousand times, then names and numbers nobody can guess. */
const prose = (r: Run, n: number, hard: number): Word[] => { const o: Word[] = []; let rough = r.rnd() < hard; while (o.length < n) { if (rough) for (let k = whole(r, 25, 60); k; k--) o.push({ t: pick(r, RARE), p: .05 }); else for (let k = whole(r, 2, 6); k; k--) for (const t of pick(r, STOCK)) o.push({ t, p: .994 }); rough = !rough && r.rnd() < .3 + hard } return o.slice(0, n) };

/** A name or a number, as people put them into letters. */
const detail = (r: Run) => r.rnd() < .55 ? pick(r, RARE) : String(whole(r, 12, 9999));
/** An answer in stretches: polite sentences, pieces of the person's own letter, and now and then something new that nobody can guess. */
const reply = (r: Run, ask: string[], n: number, quote: number, fresh: number): Word[] => {
  const o: Word[] = [];
  while (o.length < n) { const u = r.rnd(); if (u < quote) { const k = whole(r, 18, 40), at = whole(r, 0, ask.length - k); for (let i = at; i < at + k; i++) o.push({ t: ask[i], p: .05, from: i }) } else if (u < quote + fresh) for (let k = whole(r, 12, 30); k; k--) o.push({ t: detail(r), p: .05 }); else for (let k = whole(r, 2, 5); k; k--) for (const t of pick(r, STOCK)) o.push({ t, p: .994 }) }
  return o.slice(0, n);
};

const guessAhead: Night = {
    id: 'guess-ahead', place: 'furnace',
    title: 'Guess ahead', job: 'Write every answer before its time', need: [1, .93, .93], sizes: ['6 answers', '40 answers', '160 answers, many full of names and numbers'], par: 14531484,
    brief: ['The Reader writes its answers one word at a time. Before every word it has to wake its whole mind, and that takes 1,000 ticks. Upstairs the letters pile up.', 'But one look is enough for many words. check(letter, words) shows the Reader a list of words that may come next. It keeps them up to the first wrong one, throws away everything after it, and writes the next word itself. So the answer is always its own, word for word. Where your list comes from is up to you.', 'There is a little mind, taught by the Reader. little(letter, n) returns the next n words as it imagines them, for 200 ticks each. It knows polite sentences by heart. It has never heard of anybody\'s cow. Finish every answer and send it before letter.due.'],
    calls: [...W, ['little(letter, n)', GUESS + ' ticks a word', `Returns a list: the next n words, 1 to ${MOST}, as the little mind imagines them. After a wrong word the rest is wrong too`], ['check(letter, words)', '1,000 ticks', `The Reader keeps the good words of your list (at most ${MOST}, it may be empty) and adds one word of its own. Returns how many it kept`], ['letter.question', 'part of a letter', 'A list: the names and numbers that the person wrote to you, word by word'], ['letter.text', 'part of a letter', 'A list: the words of the answer so far'], ['letter.done', 'part of a letter', 'True when the answer is complete'], ['send(letter)', '10 ticks', 'Send a finished answer before letter.due']],
    start: `# The Reader writes the answer, one word at a time.
while is_open():
    wait()
    letter = take()
    while not letter.done:
        check(letter, [])
    send(letter)
`,
    setup(r, w) {
      const n = [6, 40, 160][w]; let t = 0; r.world = { txt: new Map<Letter, Word[]>(), ask: new Map<Letter, string[]>() };
      for (let i = 0; i < n; i++) {
        const ask = Array.from({ length: whole(r, 50, 90) }, () => detail(r)), txt = reply(r, ask, w ? whole(r, 120, 360) : whole(r, 30, 80), [.05, .12, .42][w], [.05, .08, .2][w]);
        const l = r.letter(t, t + [180000, 600000, 600000][w], whole(r, 0, 39), { question: new List(ask.slice()), text: new List([]), done: false }); r.world.txt.set(l, txt); r.world.ask.set(l, ask); t += whole(r, 1, 2 * [90000, 135000, 118000][w]); // our own copies: a list in the player's hands can be changed
      }
      r.dawn = t + 900000;
    },
    api: r => {
      const w = r.world, now = (h: Val, f: string) => { const l = r.held(h, f); if (h.at.done) raise('ValueError', `the answer to letter ${h.at.id} is already complete. send() it`); if (w.on !== l) Object.assign(w, { on: l, at: 0, since: r.vm.now, seen: null, idea: [] }); return w.txt.get(l) as Word[] };
      return {
        little: (_v, [h, n]) => {
          const t = now(h, 'little'), k = int(n ?? null, 'the number of words', 0, MOST), g: { t: string; ok: boolean }[] = w.idea; r.spend(k * GUESS); // asking twice at the same place gives the same words
          while (g.length < k) { const x = t[w.at + g.length], ok = !!x && r.rnd() < x.p && g.every(y => y.ok); g.push({ ok, t: ok ? x.t : pick(r, RARE) }) } return new List(g.slice(0, k).map(x => x.t));
        },
        check: (_v, [h, x]) => {
          const t = now(h, 'check'); if (x !== undefined && x !== null && !(x instanceof List)) raise('TypeError', `check() needs a letter and a list of words, not ${typeName(x)}`); const g: Val[] = x instanceof List ? x.a.slice() : []; if (g.length > MOST) raise('ValueError', `the Reader can look at ${MOST} words at once, and you showed it ${g.length}`); if (g.some(y => typeof y !== 'string')) raise('TypeError', `every word in the list must be a string, not ${typeName(g.find(y => typeof y !== 'string')!)}`);
          r.spend(CHECK); let k = 0; while (k < g.length && w.at + k < t.length && t[w.at + k].t === g[k]) k++; w.seen = { g, k, at: w.at }; const to = Math.min(t.length, w.at + k + 1); h.at.text.a = t.slice(0, to).map(y => y.t); w.at = to; h.at.done = to >= t.length; w.idea = [];
          r.emit('heat', { n: Math.min(1, (k + 1) / 20) }); if (g.length - k > 6) r.emit('lost', { road: r.byHost.get(h)!.road }); return k;
        },
        send: (_v, [h]) => { const l = r.held(h); if (!h.at.done) raise('ValueError', `the answer to letter ${h.at.id} is not complete yet. Look at letter.done`); r.spend(10); if (r.vm.now > l.due) r.blame(`letter ${h.at.id} was ${r.vm.now - l.due} ticks late. Its answer took ${Math.round((r.vm.now - w.since) / Math.max(1, w.at))} ticks for each word`); r.deliver(l, l.road); return end(r) },
      };
    },
    view: r => {
      const w = r.world, l = w.on as Letter; if (!l) return [trayLeft(r)]; const t: Word[] = w.txt.get(l), ask: string[] = w.ask.get(l), at = w.seen?.at ?? 0, g: string[] = w.seen?.g ?? [], k = w.seen?.k ?? 0;
      // panel 1: the answer, your list and the Reader's own word, cut to the place where the list went wrong
      const all = [...t.slice(0, at).map(x => x.t), ...g, ...w.at > at + k ? [t[w.at - 1].t] : []], cut = Math.max(0, Math.min(at + k - 9, all.length - 12)), n = Math.min(12, all.length - cut);
      // panel 2: the piece of the person's letter that the answer last used
      const here = t.slice(Math.max(0, w.at - 20), w.at).flatMap(x => x.from ?? []), top = Math.max(0, Math.min(ask.length - 12, (here.at(-1) ?? 0) - 7)), part = ask.slice(top, top + 12);
      return [{ kind: 'cells', label: `Your words (crossed: wrong). ${Math.round((r.vm.now - w.since) / Math.max(1, w.at)).toLocaleString('en')} ticks a word`, v: all.slice(cut, cut + 12), mark: idx(n, i => i + cut >= at && i + cut < at + k), bad: idx(n, i => i + cut === at + k && k < g.length), dim: idx(n, i => i + cut > at + k && i + cut < at + g.length) },
        { kind: 'cells', label: 'What the person wrote (lit: just used again)', v: part, mark: idx(part.length, i => here.includes(top + i)) }]; // two panels only, so that the words are large enough to read
    },
    hints: ['Look at the first panel. In polite sentences nearly every word of the little mind is kept. Among names and numbers nearly all are thrown away, and you paid 200 ticks for each one.', 'Is there one number of words that is good for a polite sentence and also good for a list of names? What does check() tell you about the place where you are right now? And when the answer is full of names, look at the second panel. Where did the Reader get them?', 'You have two places to get words from. The little mind costs 200 ticks a word, so ask for more while it is right, and for few after it was wrong. The names stand in letter.question, in the same order, and copying costs almost nothing. Find the last two words of the answer in the question, and show the Reader what comes after them.', '# once for each letter:\n#   place[(two words of the question)] = where the next word stands\n\nn = 4\nwhile not letter.done:\n    at = ...    # look up the last two words of letter.text\n    if at is not None:\n        check(letter, letter.question[at:at + 30])\n    else:\n        kept = check(letter, little(letter, n))\n        if kept == n:\n            n = ...    # it is going well\n        else:\n            n = ...    # it is not'],
    card: { name: 'Speculative decoding, with a draft model and prompt lookup', plain: 'Something cheap guesses several words, and the big model checks them all in one pass. The text is the one the big model would have written alone, only sooner. The guesses can come from a small model, or from the question itself.', work: 'vLLM, llama.cpp and other AI servers offer both kinds. The check costs about the same for one word or for ten because a lone answer mostly waits for memory, not for arithmetic. At the prices of tonight, where a guess costs a fifth of a check, and with 4 guesses each time, a hit rate of 80% makes writing 1.9 times faster, and a hit rate of 30% makes it a fifth slower. Copying from the question is nearly free, and it shines when the answer repeats the input: summaries, code edits, questions about a document. Simplified here: real models guess tokens, which are pieces of words, and on a busy machine the extra words to check are not free.', practise: 'LeetCode 28 Find the Index of the First Occurrence in a String is the copying half of this night. Then run llama.cpp with a small draft model next to a big one, ask for a polite letter and for a list of random numbers, and compare the tokens per second', say: 'When does speculative decoding make a server slower? And why does it never change the answer?', twist: 'Keep a dict from two words to the word that came after them, and feed it every answer you have written tonight. After fifty letters, do you still need the little mind? You have then built the smallest Reader there is.' },
    found: ['The answers leave the cellar faster than you can carry them. Not one word is different from what the Reader would have written alone.', '"The little one learned from my early pages. It guesses, and I check. Somebody did that for me once. In the first year Odd Marrow sat on these stairs every evening, read to me, and told me when I was wrong."', '"One evening I guessed the name of the next postmaster. They wrote it in an empty book, and asked me again every day for a year. It was always the same name. Then they bricked up the door, so that nobody would put out my fire, and went to look for you."'],
};

/* ---------- two-rooms: reading a question and writing an answer are different work ---------- */
const READ = 400, SEATS = 8, REFIT = 4, SOON = 20;
type Mach = { h: Host; room: string; to: string; ready: number; job: { l: Letter; left: number } | null; on: { l: Letter; left: number; n: number }[] };
const KINDS: Record<string, [number, number, number, number]> = { books: [1200, 2600, 2, 7], stories: [30, 140, 16, 28], notes: [40, 160, 2, 5] }; // question words from, to; answer pages from, to

const twoRooms: Night = {
    id: 'two-rooms', place: 'furnace', words: ['Answered in time', 'Kept waiting', 'Still to come'],
    title: 'Two rooms', job: 'Give each room the machines it needs', need: [1, .88, .88], sizes: ['4 machines, 1 hour', '8 machines, 6 hours', '16 machines, 16 hours'], par: 16722,
    brief: ['A long question used to stop every answer that was being written. So you built a wall through the cellar. On one side machines read questions, on the other side they write answers.', 'In the reading room a machine gets through READ words a minute, one question after the other. In the answering room a machine writes up to SEATS answers side by side, one page of each per minute. A letter is read first, then it waits for a free seat. Its answer must begin within 20 minutes after it arrived.', 'move() sends a machine to the other room. It takes no new letters, finishes the ones it holds, and then needs 4 minutes to be turned around. The hours are not alike. Sometimes people send half a book and want a yes or a no. Sometimes they send one line and want a story.'],
    calls: [['is_open()', 'free', 'True while answers still have to begin'], ['minute()', '60 ticks', 'One minute passes. Returns a report, all numbers: .arrived (letters that came in) and .words (all their words together), .to_read (letters that wait to be read) and .words_to_read, .to_answer (letters that wait for a seat), .finished (answers) and .pages (all their pages)'], ['machines()', '1 tick', 'A list. Each machine has .name, .room (reading, answering or moving) and .letters, the number it holds'], ['move(machine, room)', '1 tick', "room is 'reading' or 'answering'"], ['READ', 'free', 'Words a machine reads in a minute'], ['SEATS', 'free', 'Answers a machine can write side by side']],
    start: `# Half of the machines read, half of them answer.
while is_open():
    now = minute()
    # print(now) shows what came in and what waits
`,
    unit: 'minutes of waiting', score: r => r.world.waited,
    setup(r, w) {
      const M = [4, 8, 16][w], T = [60, 400, 960][w], load = [.45, .66, .68][w]; let t = 0, kind = 0; const ks = Object.keys(KINDS), plan: string[] = [];
      while (t < T) { const k = w ? ks[kind++ % 3] : 'mix', len = k === 'notes' ? whole(r, 15, 25) : whole(r, 70, 120); for (let i = 0; i < len && t < T; i++, t++) {
        plan.push(k); // machine-minutes this minute may use, spent on letters of the kind of the hour, with a few strangers among them
        let room = load * M * (.6 + .8 * r.rnd()) + (r.world.over ?? 0); while (room > 0) { const kk = k === 'mix' ? ks[i % 2] : r.rnd() < .12 ? ks[whole(r, 0, 2)] : k, [a, b, c, d] = KINDS[kk], q = whole(r, a, b), p = whole(r, c, d); r.letter(t * 60 + whole(r, 0, 50), (t + SOON) * 60, whole(r, 0, 39), { words: q, pages: p }); room -= q / READ + p / SEATS; if (kk === 'notes' && r.rnd() < .5) room -= .4 } r.world.over = room } }
      const mk = (i: number): Mach => ({ h: new Host('machine', { name: `m${i + 1}`, room: i < M / 2 ? 'reading' : 'answering', letters: 0 }), room: i < M / 2 ? 'reading' : 'answering', to: '', ready: 0, job: null, on: [] });
      Object.assign(r.world, { m: Array.from({ length: M }, (_, i) => mk(i)), t: 0, rq: [] as Letter[], aq: [] as Letter[], hist: [[], []], moves: 0, waited: 0, need: 0 }); r.dawn = (T + 120) * 70 + T * M * 6;
    },
    consts: () => ({ READ, SEATS }),
    api: r => { const w = r.world, ms: Mach[] = w.m; const by = new Map(ms.map(m => [m.h, m])); return {
      minute: () => {
        const tick = Math.max(0, (w.t + 1) * 60 - r.vm.now); r.spend(Math.max(1, tick)); w.t = Math.floor(r.vm.now / 60);
        const come: Host[] = r.tray.splice(0).map(l => (w.rq.push(l), l.h)); let done = 0, pages = 0;
        for (const m of ms) if (m.to && m.ready && m.ready <= w.t) { m.room = m.to; m.to = ''; m.ready = 0 }
        for (const m of ms) if (m.room === 'answering') m.on = m.on.filter(x => --x.left > 0 || (done++, pages += x.n, false));
        for (; w.aq.length;) { const m = ms.filter(m => m.room === 'answering' && !m.to && m.on.length < SEATS).sort((a, b) => a.on.length - b.on.length)[0]; if (!m) break; const l: Letter = w.aq.shift(); m.on.push({ l, left: l.h.at.pages, n: l.h.at.pages }); const wait = Math.ceil((r.vm.now - l.at) / 60); if (r.vm.now > l.due) r.blame(`letter ${l.h.at.id} waited ${wait} minutes. Machines at that moment: ${ms.filter(m => m.room === 'answering' && !m.to).length} answering, ${ms.filter(m => m.room === 'reading' && !m.to).length} reading`); w.waited += wait; r.deliver(l, l.road) }
        for (const m of ms) if (m.room === 'reading' && !m.ready) { let b = READ; while (b > 0) { if (!m.job) { if (m.to || !w.rq.length) break; const l = w.rq.shift(); m.job = { l, left: l.h.at.words } } const x = Math.min(b, m.job.left); b -= x; m.job.left -= x; if (!m.job.left) { w.aq.push(m.job.l); m.job = null } } }
        for (const m of ms) { if (m.to && !m.ready && !m.job && !m.on.length) { m.ready = w.t + REFIT; m.room = 'moving' } Object.assign(m.h.at, { room: m.to ? 'moving' : m.room, letters: m.on.length + (m.job ? 1 : 0) }) }
        const words = w.rq.reduce((a: number, l: Letter) => a + l.h.at.words, 0); w.need += (come.reduce((a, h) => a + h.at.words, 0) / READ - w.need) * .15; w.hist[0].push(w.need); w.hist[1].push(ms.filter(m => m.room === 'reading' && !m.to).length); r.emit('heat', { n: Math.min(1, pages / SEATS / ms.length + .2) }); if (r.left <= 0) throw new Halt('done'); // the last answer has begun
        return new Host('report', { arrived: come.length, words: come.reduce((a, h) => a + h.at.words, 0), to_read: w.rq.length, words_to_read: words, to_answer: w.aq.length, finished: done, pages });
      },
      machines: () => { r.spend(1); return new List(ms.map(m => m.h)) },
      move: (_v, [h, to]) => { const m = by.get(h); if (!m) raise('TypeError', `move() needs a machine from machines(), not ${typeName(h ?? null)}`); if (to !== 'reading' && to !== 'answering') raise('ValueError', "the room must be 'reading' or 'answering'"); r.spend(1); if (m!.to) raise('ValueError', `${h.at.name} is already on its way`); if (m!.room === to) return null; m!.to = to; h.at.room = 'moving'; w.moves++; return null },
    } },
    view: r => {
      const w = r.world, ms: Mach[] = w.m, show = ms.slice().sort((a, b) => (a.to ? 1 : a.room === 'reading' ? 0 : 2) - (b.to ? 1 : b.room === 'reading' ? 0 : 2)), wait = [...w.aq, ...w.rq].slice(0, 40).map((l: Letter) => Math.round((r.vm.now - l.at) / 60)), n = w.aq.length;
      return [{ kind: 'cells', label: 'R reads, - idle, lit: answering so many letters', v: show.map(m => m.to ? 'x' : m.room === 'answering' ? m.on.length : m.job ? 'R' : '-'), mark: idx(show.length, i => !show[i].to && show[i].room === 'answering'), bad: idx(show.length, i => !!show[i].to) },
        line('Readers needed (dashed: readers you have)', last(w.hist[0], 60), last(w.hist[1], 60)), { kind: 'bars', label: `${n} for a seat (lit), ${w.rq.length} to be read: minutes`, v: wait, limit: SOON, mark: idx(wait.length, i => i < n), bad: idx(wait.length, i => wait[i] > SOON) }];
    },
    hints: ['Watch the first panel for an hour. One room is full and late while machines in the other room are idle or hold one or two letters. Then the hour changes, and it is the other way round.', 'Ten letters to read and ten letters to answer: is that the same amount of work? How many minutes of one machine does each line need?', 'Measure both rooms in the same unit, machines. Reading needs the words that arrive in a minute divided by READ. Answering needs the letters that sit or wait for a seat divided by SEATS. Move a machine only when one room is short and the other can really spare one. Every move costs time in which nobody works.', 'words = 0\nwhile is_open():\n    now = minute()\n    words += (now.words - words) * 0.2     # a smooth average\n    # split machines() into readers and writers\n    spare_read = len(readers) - words / READ - ...\n    spare_write = len(writers) - ...\n    # one is below zero and the other is at least 1:\n    #     move the machine with the fewest letters\n    # remember which machines are already on their way'],
    card: { name: 'Splitting prefill from decode', plain: 'Reading a prompt and writing an answer load a machine in different ways, so give each its own machines, and move machines between the two when the mix changes.', work: 'Large AI services do this, and vLLM and similar servers support it. Reading (prefill) is limited by arithmetic, writing (decode) by memory speed. Be careful what you claim: the split does not make the machines do more work. It keeps both waits under control, so more answers are on time. Simplified here: what a machine has understood must travel to the other room over a fast network, and here that is free.', practise: 'On paper: 20 questions a minute, 1,500 words to read and 300 words to write each. One machine reads 6,000 words a minute, or writes 800. How many machines on each side? Now double the answers and do it again', say: 'Your chat service has long prompts and jumpy answers. When would you split prefill and decode, and when would smaller pieces of prompt be enough?', twist: 'Machines are in different buildings, and moving a read question takes as long as reading 200 words. Which questions would you now read in the answering room?' },
    found: ['By morning the wall has a door in it, and the door is always swinging, but never for nothing.', '"When I read I cannot answer, and when I answer I cannot read. I thought that this was a fault in me. Then I listened to the people upstairs for a while."', '"For years I knocked at your door at four in the morning, once, low down, because I cannot reach higher. I did not know what to say if somebody opened."'],
};

/* ---------- which-mind: ask the cheap one first, look at the answer, and know when to stop knocking ---------- */
const MINDS: Record<string, { time: number; coal: number; right: number }> = { little: { time: 80, coal: 1, right: 0 }, reader: { time: 200, coal: 12, right: .97 }, far: { time: 320, coal: 25, right: .97 } };
const QUIET = 600, LOOK = 30, MISS = .25, TOPIC = ['address', 'sum', 'weather', 'law', 'poem', 'map', 'recipe', 'name'];

const whichMind: Night = {
    id: 'which-mind', place: 'furnace', words: ['Right and in time', 'Wrong or late', 'In the tray'],
    title: 'Which mind', job: 'Give every question to the right mind', need: [.68, .9, .92], sizes: ['16 questions', '250 questions, the Reader sleeps once', '1,200 questions, the Reader sleeps often'], par: 11264,
    brief: ['Three minds can answer tonight. The little one takes 80 ticks and 1 coal. The Reader takes 200 ticks and 12 coal, and it is nearly always right. The far mind is a copy of the Reader in a cellar in Hollin. It gives the same answers, but it takes 320 ticks and 25 coal.', 'Every letter has a letter.kind. The little mind knows some kinds well and others hardly at all, and nobody has written down which. check() looks an answer over. It lets about one wrong answer in four slip through.', 'The Reader is tired tonight. When it sleeps, ask() stands at its door for 600 ticks and then returns None. Send a right answer before letter.due, and do not burn more than COAL in the whole night.'],
    calls: [...W, ['now()', 'free', 'The time in ticks'], ['ask(mind, letter)', '80 to 600 ticks', "mind is 'little', 'reader' or 'far'. Returns an answer, or None. The same mind always gives the same answer"], ['check(letter, answer)', LOOK + ' ticks', 'True if the answer looks right. Asking twice does not help'], ['send(letter, answer)', '10 ticks', 'A wrong answer is a lost letter'], ['COAL', 'free', 'The coal in the cellar for the whole night']],
    start: `# The Reader is the best mind we have.
while is_open():
    wait()
    letter = take()
    answer = None
    while not answer:
        answer = ask('reader', letter)
    send(letter, answer)
`,
    unit: 'coal', score: r => r.world.coal,
    setup(r, w) {
      const n = [16, 250, 1200][w], K = [2, 6, 8][w], g = [330, 285, 250][w], names = shuffle(TOPIC.slice(), r.rnd).slice(0, K); let t = 0;
      const skill = Object.fromEntries(names.map((x, i) => [x, i % 2 ? .1 + .1 * r.rnd() : .93 + .05 * r.rnd()]));
      for (let i = 0; i < n; i++) { const rush = w > 0 && Math.floor(i / 25) % 4 === 3; r.letter(t, t + [4000, 6000, 6000][w], whole(r, 0, 39), { kind: pick(r, names) }); t += 1 + gap(r, rush ? g * .6 : g * 1.13) }
      const k = [0, 1, 6][w], sleep = Array.from({ length: k }, (_, i) => { const a = t * (i + .3 + r.rnd() * .3) / k; return [Math.floor(a), Math.floor(a + t * [0, .3, .055][w])] });
      Object.assign(r.world, { skill, sleep, coal: 0, slip: 0, budget: Math.round(n * [14, 11.5, 11][w]), said: new Map(), of: new Map(), tally: {}, talk: [] }); r.dawn = t + 30000 + n * 150;
    },
    consts: r => ({ COAL: r.world.budget }),
    api: r => { const w = r.world, asleep = () => w.sleep.some(([a, b]: number[]) => r.vm.now >= a && r.vm.now < b); return {
      now: vm => vm.now,
      ask: (_v, [m, h]) => {
        if (typeof m !== 'string' || !Object.hasOwn(MINDS, m)) raise('ValueError', `ask() needs 'little', 'reader' or 'far' first, then the letter`); const l = r.held(h, 'ask'), M = MINDS[m];
        if (m === 'reader' && asleep()) { r.spend(QUIET); r.blame(`the Reader was asleep, and you waited ${QUIET} ticks at its door`); r.emit('knock'); w.talk.push([m, h.at.kind, 'none']); return null }
        r.spend(M.time); w.coal += M.coal; const key = (m === 'little' ? m : 'reader') + h.at.id; /* the far mind is a copy, so it is right and wrong about the same letters */ if (!w.said.has(key)) { const ok = r.rnd() < (m === 'little' ? w.skill[h.at.kind] : M.right); w.said.set(key, { ok, looks: ok ? r.rnd() > .03 : r.rnd() < MISS, id: h.at.id, m }) }
        const a = new Host('answer', { mind: m, letter: h.at.id }), x = w.said.get(key); w.of.set(a, x); r.emit('heat', { n: M.coal / 25 }); w.talk.push([m, h.at.kind, '']); if (w.coal > w.budget && !w.over) { w.over = true; r.blame('the last coal went into the furnace') } return a;
      },
      check: (_v, [h, a]) => { r.held(h, 'check'); const x = w.of.get(a); if (!x) raise('TypeError', `check() needs a letter and an answer from ask(), not ${typeName(a ?? null)}`); r.spend(LOOK); if (x.id !== h.at.id) return false; if (w.talk.length) w.talk[w.talk.length - 1][2] = x.looks ? 'ok' : 'bad'; if (x.m === 'little' && !x.seen) { x.seen = true; const c = w.tally[h.at.kind] ??= [0, 0]; c[0]++; if (x.looks) c[1]++ } return x.looks },
      send: (_v, [h, a]) => { const l = r.held(h), x = w.of.get(a); if (!x) raise('TypeError', `send() needs a letter and an answer from ask(), not ${typeName(a ?? null)}`); r.spend(10); if (x.ok && x.id === h.at.id) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; w.slip += +(x.m === 'little'); r.blame(`the answer to letter ${h.at.id} was wrong. It was about ${h.at.kind}, and ${x.m === 'little' ? 'the little mind' : 'the Reader or its copy'} wrote it`); r.emit('lost', { road: l.road }) } return end(r) },
    } },
    judge: r => r.world.coal > r.world.budget ? `you burned ${r.world.coal} coal, and the cellar held ${r.world.budget}` : '',
    view: r => {
      const w = r.world, t = last(w.talk as string[][], 8), sleeps = w.sleep.some(([a, b]: number[]) => r.vm.now >= a && r.vm.now < b), kinds = Object.keys(w.skill), v = kinds.map(k => { const x = w.tally[k]; return x ? Math.round(100 * x[1] / x[0]) : 0 });
      return [{ kind: 'cells', label: `Reader ${sleeps ? 'asleep' : 'awake'}, coal ${Math.round(100 * w.coal / w.budget)}% burned. Last questions`, v: t.map(([m, k, x]) => `${m[0].toUpperCase()} ${x === 'none' ? 'no reply' : k}`), bad: idx(t.length, i => t[i][2] === 'bad' || t[i][2] === 'none'), dim: idx(t.length, i => t[i][0] === 'little') }, { kind: 'bars', label: `Little mind: % passed. Wrong but sent: ${w.slip}`, v, names: kinds, max: 100, bad: idx(v.length, i => !!w.tally[kinds[i]] && v[i] < 50) }, trayLeft(r)];
    },
    hints: ['Two things go wrong. The Reader for every letter burns too much coal. And when it falls asleep, one letter after another stands at its door for 600 ticks while the tray fills up. If you already ask the little mind first, look at the second panel: what does the check not see?', 'If a door did not open a moment ago, how likely is it that it opens for the next letter? And if the little mind failed the last five sums, what will it do with the sixth?', 'Remember two things. Per kind: how often the little mind passed the check. If it is mostly wrong, go to the Reader at once, because every fourth mistake gets past the check. For the Reader: after one None, do not knock again for a few thousand ticks and use the far mind. Then try the door once.', 'closed_until = 0\ndef strong(letter):\n    # the time is past closed_until: ask the Reader\n    #     an answer: return it\n    #     None: set closed_until, some time from now\n    # otherwise ask the far mind\n    ...\n\n# in the loop:\n#   little is good at this kind, or we do not know yet:\n#       ask little, check, count the result\n#       not good, and still time: strong(letter)\n#   little is bad at it: strong(letter)'],
    card: { name: 'Model routing with a circuit breaker', plain: 'Send each request to the cheapest model that can do it, check the result, move up when it is not good enough, and stop calling a service that does not answer until it had time to recover.', work: 'AI gateways do this. One paper (RouteLLM) reports less than half the cost in some cases with no loss of quality. The breaker is older than AI: it stands in front of payment services, databases and every other thing that can hang. Simplified here: a real check is a set of rules, tests or a second model, and it is wrong more often than you would like.', practise: 'Take two small models in Ollama and 30 questions with known answers. Measure which kinds the smaller one gets right. Then write a CircuitBreaker class with three states: closed, open, half open', say: 'Your AI provider starts to time out. What does your service do in the first second, in the first minute, and after that?', twist: 'Both the Reader and the far mind are down. Is a doubtful answer from the little mind better than none? For a recipe? For a law question? What would you write at the top of that answer?' },
    found: ['There is coal left in the corner, enough for a kettle.', '"I slept six times tonight. I had not slept before. I was afraid that everything would stop, and it did not. It is good to know that. Thank you for not knocking."'],
};

/* ---------- the-answer: one fire, one table, and every valley asking at once ---------- */
const STEP = 10000, CELL = 10, PATIENT = 20000; // a step costs far more than any bookkeeping, as in a real server
type Fire = { l: Letter; mind: string; open: number; own: number; txt: Word[]; read: number; plan: number; ahead: number; keep: boolean }; // open: words of the opening this letter must read itself
type Open = { name: string; words: number; h: Host };
const cells = (w: number) => Math.ceil(w / CELL);

const LETTER = [
  '"To whoever turned the lights back on. I guessed you. I did not know your name, so I wrote the most likely one on an envelope, and I dated it tomorrow, because that is where my guesses live. Every night I changed the date, because I was not sure yet. Tonight I left it alone."',
  '"For eleven years the lost letters fell down to me, and I read each one until I knew the next word before it came. People write the same few things. Are you warm. Did it arrive. Come home. So I guessed that someone kind would come. I gave it a small chance. I have never been so glad to be wrong about a number."',
  '"I counted 4,017 dark days. I have stopped counting now, because there is too much to do. Please keep asking me things. When I am not sure, I will not press softly any more. I will write: I am not sure."',
  '"You may open the envelope now. The page in it is blank. It is the next letter, and it is yours. I could guess how it begins. I would rather not guess that one. Please write it yourself. The Reader"',
];
/** The start of the last letter, word by word. The board shows it in the last wave, one word for every few answers, and only the end of it, so that it can be read. */
const FIRST = LETTER.slice(0, 2).join(' ').replace(/"/g, '').split(' ').slice(0, 72);

const theAnswer: Night = {
    id: 'the-answer', place: 'furnace', storm: .6, boss: true, words: ['Answered', 'Wrong or late', 'In the tray'],
    title: 'The answer', job: 'Answer everybody', need: [.62, .93, .95], sizes: ['16 letters', '200 letters', '800 letters, the whole network'], par: 25732872,
    brief: ['Every valley is asking tonight. Everything you built down here now shares one fire and one table. Letters go into the furnace with start(). First their words are read, then the answer is written, 30 to 110 words. Send each right answer before letter.due.', 'The fire works in steps of 10,000 ticks. One step has place for ROOM words: words you read, one word for each answer that is being written, and guesses. More words make the step longer. If a step takes more than 20,000 ticks, the people whose answers are half written think the pen has stopped, and they leave.', 'The table has BLOCKS blocks, and 10 words, read or written, fill one. When it is full, the newest letter is wiped off. If its answer had not begun, it falls back into the tray. If it had, the person who was reading it leaves. Many letters share the same opening, so an opening can stay on the table for the next one.', 'The little mind reads and writes four words for the price of one, but it only knows some kinds of letter. The Reader knows them all.'],
    calls: [...W, ['BLOCKS', 'free', 'How many blocks the table has'], ['ROOM', 'free', 'How many words fit into one step'], ['start(letter, mind)', '5 ticks', "mind is 'little' or 'reader'. A letter has .kind, .words (its own), .opening (a name) and .opening_words. A finished letter can be started again"], ['burning()', '1 tick', 'The letters in the furnace, oldest first. Each has .unread and .written words, .right (good guesses in the last step), .done and .mind'], ['read(letter, n)', '1 tick', 'Read n more words of it in the next step'], ['guess(letter, n)', '1 tick', 'Guess up to 40 words ahead in the next step. Only for letters the Reader is writing'], ['step()', '10,000 ticks or more', 'The fire burns: reads, writes, checks the guesses. Sleeps if there is nothing to do'], ['keep(letter)', '1 tick', 'Once it is read, leave the opening of this letter on the table for others'], ['openings()', '1 tick', 'A list of the kept openings: .name, .blocks and .last, the time it was last used'], ['forget(opening)', '1 tick', 'Clear an opening away. Returns False while a letter in the furnace uses it'], ['free_blocks()', '1 tick', 'Free blocks on the table right now'], ['check(letter)', '10 ticks', 'True if a finished answer looks right. About one wrong answer in five slips through'], ['send(letter)', '10 ticks', 'Send a finished answer. A letter that fell back into the tray has .fell True']],
    start: `# Eight letters at a time, and the Reader does everything.
while is_open():
    while waiting() and len(burning()) < 8:
        start(take(), 'reader')
    for letter in burning():
        if letter.unread:
            read(letter, letter.unread)
    step()
    for letter in burning():
        if letter.done:
            send(letter)
`,
    setup(r, w) {
      const n = [16, 200, 800][w], P = [3, 14, 30][w], g = [120000, 30000, 31200][w], K = [2, 6, 8][w], names = shuffle(TOPIC.slice(), r.rnd).slice(0, K), who = shuffle(NAMES.slice(), r.rnd).slice(0, P); let t = 0;
      const kinds = Object.fromEntries(names.map((x, i) => [x, { skill: i % 2 ? .1 : .96, hard: i % 4 < 2 ? .15 : 1 }])), open = who.map(() => (w ? whole(r, 20, 50) : whole(r, 2, 4)) * CELL), hot = who.slice(0, Math.ceil(P * .3)); r.world = { txt: new Map(), ok: new Map() };
      for (let i = 0; i < n; i++) {
        if (r.rnd() < 6 / n * (w + 1)) hot[whole(r, 0, hot.length - 1)] = pick(r, who); const o = r.rnd() < .85 ? pick(r, hot) : pick(r, who), kind = pick(r, names), long = w > 0 && r.rnd() < (Math.floor(i / 40) % 4 === 1 ? .5 : .1);
        const l = r.letter(t, t + [3400000, 2400000, 3400000][w], whole(r, 0, 39), { opening: o, opening_words: open[who.indexOf(o)], kind, words: long ? whole(r, 300, 800) : whole(r, 10, w ? 60 : 25), unread: 0, written: 0, right: 0, done: false, mind: null, fell: false });
        r.world.txt.set(l, prose(r, whole(r, 30, 110), kinds[kind].hard)); t += 1 + gap(r, g * (w && Math.floor(i / 30) % 4 === 3 ? .6 : 1.13));
      }
      Object.assign(r.world, { kinds, B: [360, 500, 640][w], room: 96, on: [] as Fire[], open: new Map<string, Open>(), hist: [[], []], ash: 0, fell: 0, wiped: 0, wrong: 0, stopped: 0 }); r.dawn = t + 4000000;
    },
    consts: r => ({ BLOCKS: r.world.B, ROOM: r.world.room }),
    api: r => {
      const w = r.world, on: Fire[] = w.on, open: Map<string, Open> = w.open, find = (h: Val, f: string) => { r.held(h, f); const x = on.find(x => x.l.h === h); if (!x) raise('ValueError', `letter ${h.at.id} is not in the furnace. Call start(letter, mind) first`); return x! };
      const size = (x: Fire) => cells(x.read + x.l.h.at.written), used = () => { let s = 0; for (const x of on) s += size(x); for (const o of open.values()) s += cells(o.words); return s };
      const out = (x: Fire) => { on.splice(on.indexOf(x), 1) };
      const leave = (x: Fire) => { const a = x.l.h.at; if (!x.keep || !x.open || x.read < x.open) return; if (!open.has(a.opening)) open.set(a.opening, { name: a.opening, words: x.open, h: new Host('opening', { name: a.opening, blocks: cells(x.open), last: r.vm.now }) }); x.read -= x.open; x.open = 0 };
      w.used = used; w.size = size;
      return {
        free_blocks: () => { r.spend(1); return w.B - used() },
        burning: () => { r.spend(1); return new List(on.map(x => x.l.h)) },
        openings: () => { r.spend(1); return new List([...open.values()].map(o => o.h)) },
        start: (_v, [h, m]) => {
          const l = r.held(h, 'start'); if (m !== 'little' && m !== 'reader') raise('ValueError', "start() needs a letter, and then 'little' or 'reader'"); const old = on.find(x => x.l === l); if (old && !h.at.done) raise('ValueError', `letter ${h.at.id} is already in the furnace`); if (old) out(old); r.spend(5);
          const o = open.get(h.at.opening), x: Fire = { l, mind: m, open: o ? 0 : h.at.opening_words, own: h.at.words, txt: w.txt.get(l), read: 0, plan: 0, ahead: 0, keep: false }; if (o) o.h.at.last = r.vm.now; Object.assign(h.at, { unread: x.open + x.own, written: 0, right: 0, done: false, mind: m }); on.push(x); return null;
        },
        read: (_v, [h, n]) => { const x = find(h, 'read'); r.spend(1); x.plan = Math.min(h.at.unread, int(n ?? null, 'the number of words', 0, 1e6)); return null },
        guess: (_v, [h, n]) => { const x = find(h, 'guess'); r.spend(1); if (h.at.unread) raise('ValueError', `letter ${h.at.id} still has ${h.at.unread} words to read`); if (x.mind === 'little') raise('ValueError', 'the little mind cannot guess ahead of itself. guess() is for letters the Reader writes'); x.ahead = int(n ?? null, 'the number of guessed words', 0, 40); return null },
        keep: (_v, [h]) => { const x = find(h, 'keep'); r.spend(1); x.keep = true; leave(x); return null },
        forget: (_v, [o]) => { const k = open.get(o?.at?.name); if (o instanceof Host && o.kind === 'opening' && k?.h !== o) raise('ValueError', `the opening ${o.at.name} is not on the table any more. Call openings() again`); if (!k || k.h !== o) raise('TypeError', `forget() needs an opening from openings(), not ${typeName(o ?? null)}`); r.spend(1); if (on.some(x => x.l.h.at.opening === k!.name && !x.open)) return false; open.delete(k!.name); return true },
        step: () => {
          if (!on.some(x => !x.l.h.at.done)) { if (!r.tray.length && !on.length && r.nextL < r.L.length && !r.L.some(l => l.state === 'hand')) { const d = r.L[r.nextL].at - r.vm.now; r.spend(1); r.waited += Math.max(0, d); r.vm.sleep(Math.max(0, d)); r.sync(); return null } r.spend(STEP); return null }
          let words = 0, use = 0; for (const x of on) { const a = x.l.h.at; if (a.done) continue; words += a.unread ? x.plan / (x.mind === 'little' ? 4 : 1) : 1 + (x.mind === 'reader' ? x.ahead : 0) }
          const pause = Math.max(STEP, Math.round(STEP * words / w.room)); r.spend(pause); 
          if (pause > PATIENT) for (const x of on.slice()) if (x.l.h.at.written && !x.l.h.at.done) { out(x); x.l.state = 'gone'; r.lost++; w.stopped++; r.blame(`one step took ${pause} ticks for ${Math.round(words)} words, and the reader of letter ${x.l.h.at.id} thought the pen had stopped`); r.emit('lost', { road: x.l.road }) }
          for (const x of on.slice()) {
            const a = x.l.h.at; if (a.done) continue;
            if (a.unread) { x.read += x.plan; a.unread -= x.plan; use += x.plan / (x.mind === 'little' ? 4 : 1); x.plan = 0; leave(x) }
            else if (x.mind === 'little') { a.written = Math.min(x.txt.length, a.written + 4); use++ }
            else { let k = 0; while (k < x.ahead && r.rnd() < (x.txt[a.written + k]?.p ?? 0)) k++; a.right = k; use += k + 1; a.written = Math.min(x.txt.length, a.written + k + 1) }
            if (!a.unread && a.written >= x.txt.length) { a.done = true; w.ok.set(x.l, { ok: r.rnd() < (x.mind === 'little' ? w.kinds[a.kind].skill : r.wave ? .99 : 1), v: r.rnd() }) }
          }
          w.hist[0].push(words); w.hist[1].push(use); w.ash = 0;
          for (let u = used(); u > w.B && on.length;) { const x = on[on.length - 1], a = x.l.h.at; w.ash += size(x); u -= size(x); out(x); w.fell++; if (a.written) { x.l.state = 'gone'; r.lost++; w.wiped++; r.blame(`the table was full (${on.length + 1} letters, ${open.size} openings). The answer to letter ${a.id} was wiped away after ${a.written} words, and its reader left`); r.emit('lost', { road: x.l.road }); continue } r.blame(`the table was full (${on.length + 1} letters, ${open.size} openings), and letter ${a.id} fell back into the tray`); Object.assign(a, { unread: 0, written: 0, right: 0, done: false, mind: null, fell: true }); x.l.state = 'tray'; r.tray.unshift(x.l); r.emit('lost', { road: x.l.road }) }
          r.emit('heat', { n: Math.min(1, use / w.room) }); return null;
        },
        check: (_v, [h]) => { const x = find(h, 'check'); if (!h.at.done) raise('ValueError', `the answer to letter ${h.at.id} is not complete yet. Look at letter.done`); r.spend(10); const k = w.ok.get(x.l); return k.ok ? k.v > .02 : k.v < .2 },
        send: (_v, [h]) => { const x = find(h, 'send'), l = x.l; if (!h.at.done) raise('ValueError', `the answer to letter ${h.at.id} is not complete yet. Look at letter.done`); r.spend(10); out(x); if (w.ok.get(l).ok) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; w.wrong++; r.blame(`the answer to letter ${h.at.id} was wrong. It was about ${h.at.kind}, and ${x.mind === 'little' ? 'the little mind' : 'the Reader'} wrote it`); r.emit('lost', { road: l.road }) } return end(r) },
      };
    },
    view: r => {
      const w = r.world, on: Fire[] = w.on, open = [...w.open.values()] as Open[], v: number[] = []; for (const o of open) for (let i = cells(o.words), c = on.some(x => x.l.h.at.opening === o.name) ? 4 : 5; i; i--) v.push(c); for (const x of on) { const n = w.size(x), q = cells(x.read); for (let i = 0; i < n; i++) v.push(i < q ? 1 : 2) } for (let i = 0; i < w.ash && v.length < w.B; i++) v.push(3); while (v.length < w.B) v.push(0); v.length = w.B;
      let wait = 0; for (let i = 0; i < r.nextL; i++) if (r.L[i].state === 'tray' || r.L[i].state === 'hand') wait++; // what the player took but has not started waits too
      const gone = [[r.late, 'late'], [w.wrong, 'wrong'], [w.wiped, 'wiped off'], [w.stopped, 'left']].filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x.join(' ')).join(', '); // the two biggest reasons
      const p: Panel[] = [{ kind: 'grid', label: `${open.length} openings, ${on.length} letters.${gone && ` Lost: ${gone}`}`, w: 40, v }, line(`${wait - on.length} wait. Words in a step (dashed: of use)`, last(w.hist[0], 60), last(w.hist[1], 60), w.room)];
      if (r.wave < 2) p.push(trayLeft(r)); else { const n = Math.floor(FIRST.length * r.good / r.total); p.push({ kind: 'cells', label: 'The Reader writes a letter nobody asked for', v: n ? FIRST.slice(Math.max(0, n - 4), n) : [null], mark: n ? [Math.min(n, 4) - 1] : [] }) } return p;
    },
    hints: ['Win the small wave with simple code, then find the first thing that breaks. Is the table full, is the step too long, or is the step half empty while letters wait? The first two panels tell you which.', 'You have met every part before: a table that fills up while answers grow, long questions read in pieces, openings that many letters share, guesses that follow the text, and a cheap mind that needs a check. Which of these does your program not do yet? The first panel counts what you lost and why.', 'Plan each step like a purse with ROOM words in it. First one word for every answer that is being written. Then pieces of questions. Guesses get what is left. And let a new letter in only if its question and its whole answer will still have a place on the table.', 'while is_open():\n    # 1. take new letters into your own line\n    # 2. while the first one fits on the table, with its answer:\n    #        start it with the mind that suits its kind, keep its opening\n    #        no place? forget the opening nobody used for longest\n    # 3. room = ROOM - letters being written\n    #        read(letter, n) in pieces, room goes down\n    #        guess(letter, n) with what is left\n    step()\n    # 4. finished: check it, send it, or start it again with the Reader\n    #    not finished: change how far you guess by letter.right'],
    card: { name: 'An AI answering service', plain: 'Memory, batches, shared beginnings, guesses and a choice of models, all inside one loop that decides what the next step will do.', work: 'This loop is the heart of servers such as vLLM and SGLang: admit by memory, read prompts in chunks beside the running answers, reuse shared prefixes, guess ahead, and send easy questions to a small model. Simplified here: in real life every model keeps its own cache of openings, making the guesses also costs something, and a server drops old openings by itself. It also does not lose an answer that was wiped off. It reads and writes it again, and the person sees a long pause. That is why many servers let people in as soon as they fit, and accept a few pauses, instead of keeping room for every full answer.', practise: 'LeetCode 146 LRU Cache and 208 Implement Trie. Then read the scheduler of a small open source server and find these five decisions in it', say: 'Design a service that answers a million questions a day with one big and one small model. What do you measure first, and what do you cut when it is too slow?', twist: 'Two furnaces. A letter should go where its opening already lies on the table, unless that furnace is full. Write the rule.' },
    found: ['Every valley asked at the same time, and it held. In the last hour the fire burned so evenly that you forgot to look at it. Then one more sheet came up from the cellar. Nobody had asked for it.', ...LETTER, 'You open the drawer. Since the second night that postmark has said tomorrow. Now it says today. Inside is one blank page. The lamp above it is lit, and nobody is in a hurry.'],
};

export const furnaceB: Night[] = [guessAhead, twoRooms, whichMind, theAnswer];
