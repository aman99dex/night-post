import { Halt, List, raise, typeName, type Val } from '../../lang/vm.ts';
import type { Night, Run } from '../run.ts';
import { Host, int, num, py, shuffle } from '../kit.ts';

// ---------- small shared pieces ----------
/** How many of n letters fail when each fails with chance p. Exact for small counts, a bell curve for large ones. */
const some = (r: Run, n: number, p: number): number => {
  if (n <= 0 || p <= 0) return 0; if (p >= 1) return n;
  if (n * p * (1 - p) > 30) { const g = Math.sqrt(-2 * Math.log(1 - r.rnd())) * Math.cos(6.283185307 * r.rnd()); return Math.max(0, Math.min(n, Math.round(n * p + g * Math.sqrt(n * p * (1 - p))))) }
  const L = Math.log(1 - p); let i = 0, k = 0; for (; ;) { i += Math.floor(Math.log(1 - r.rnd()) / L) + 1; if (i > n) return k; k++ }
};
const between = (r: Run, lo: number, hi: number) => lo + (hi - lo) * r.rnd();
const whole = (r: Run, lo: number, hi: number) => lo + Math.floor(r.rnd() * (hi - lo + 1));
/** A handful of windows light up or go dark, in proportion to what really happened. */
const glow = (r: Run, good: number, bad: number, n = 5) => { const all = good + bad; if (!all) return; const red = bad ? Math.max(1, Math.round(n * bad / all)) : 0, w = r.world; w.gl ??= 0; for (let i = 0; i < n; i++) { const road = w.gl = (w.gl * 7 + 11 + i) % 40; r.emit(i < red ? 'lost' : 'send', { road, late: i < red }) } };
/** Sleeps to the end of step t. The clock of the night, not the length of the program, decides how long a night is. */
const beat = (r: Run, t: number, step: number) => { const d = (t + 1) * step - r.vm.now; if (d > 0) { r.waited += d; r.vm.sleep(d) } };
const last = <T>(a: T[], n: number) => a.slice(-n);
/** For the third counter: letters in line, or whatever is still to come. Nobody reads the tray itself on these nights. */
const count = (r: Run) => { r.tray.length = Math.max(0, r.world.qn ?? r.left) };
/** The night ends the moment the last thing is counted, so the time is the same at every playback speed. */
const finish = (r: Run) => { count(r); if (r.left <= 0) throw new Halt('done') };
const pct = (a: number, b: number) => b ? Math.round(1000 * a / b) / 10 : 0;

const canary: Night = {
    id: 'small-lamp-first', place: 'floor', words: ['Judged right', 'Judged wrong', 'Still to come'],
    title: 'Small lamp first', job: 'Judge every new version before it hurts anyone', need: [.75, .9, .93], sizes: ['4 versions, 300 letters an hour', '12 versions, 1,200 an hour, bad weather', '30 versions, 4,000 an hour, bad weather'], par: 684,
    brief: [
      'Machines read the post now, and the machines get new instructions. Each set is called a version. About half of the new versions have a fault that loses letters. Some faults are large and some are small, and no version tells you which kind it is.',
      'For each new version, choose how much of the post goes through it with share(), let hours pass, and then keep() it or roll_back(). Keep the good ones and send the bad ones back. You have 16 hours for each, and then you must decide.',
      'Letters lost by a new version, on top of what the old one loses, come out of BUDGET. The old version is not perfect either. In bad weather both lose more letters, and between midnight and seven there is almost no post.',
    ],
    calls: [
      ['is_open()', 'free', 'True while there are versions to judge'],
      ['next_version()', '1 tick', 'Sleep until a new version comes. It has .name and .hours. It starts with a share of 0'],
      ['share(percent)', '1 tick', 'How much of the post goes through the new version, 0 to 100'],
      ['hour()', '5 ticks', 'Sleep until the hour is over. Returns .new_sent, .new_lost, .old_sent, .old_lost for that hour'],
      ['keep()', '5 ticks', 'Everyone gets the new version'],
      ['roll_back()', '5 ticks', 'Everyone goes back to the old version'],
      ['BUDGET', 'free', 'How many extra letters the new versions may lose tonight'],
    ],
    start: `# Gives the new version to everyone, then looks.
while is_open():
    version = next_version()
    share(100)
    report = hour()
    if report.new_lost > report.new_sent * 0.10:
        roll_back()
    else:
        keep()
`,
    unit: 'lost letters', score: r => r.world.hurt, bad: r => r.world.hurt,
    setup(r, w) {
      const H = 16, n = [4, 12, 30][w], T = [300, 1200, 4000][w], faults = [[.4, .6], [.06, .1, .25, .5], [.05, .06, .08, .12, .3, .6]][w], V: any[] = []; r.total = n;
      const kinds = shuffle(Array.from({ length: n }, (_, i) => i < Math.round(n * .55) ? faults[i % faults.length] : 0), r.rnd); let t = 0;
      for (const e of kinds) { t += whole(r, 1, 6); const d = t % 24; if (w && r.rnd() < .6) t += (d < 5 ? 0 : 24 - d) + whole(r, 0, 2); V.push({ e, at: t, name: `v${V.length + 2}` }); t += H }
      // Bad weather loses letters on both versions alike. It comes and goes.
      const sky: number[] = [], crowd: number[] = []; let left = 0, bad = false; for (let h = 0; h < t + 48; h++) { if (left-- <= 0) { bad = w > 0 && !bad; left = bad ? whole(r, 3, 7) : whole(r, 4, 12) } sky.push(bad ? between(r, .08, .15) : between(r, .01, .02)); const d = h % 24; crowd.push(Math.round(T * (d < 7 && w ? .06 : d < 8 || d > 20 ? .5 : 1) * between(r, .85, 1.15))) }
      Object.assign(r.world, { V, i: -1, on: null, sky, crowd, h: 0, share: 0, hurt: 0, budget: [350, 1600, 7000][w], log: [], hist: [], newL: [] }); r.dawn = (t + 60) * 750; count(r);
    },
    consts: r => ({ BUDGET: r.world.budget }),
    api: r => {
      const w = r.world, on = (f: string) => w.on ?? raise('RuntimeError', `${f}() needs a version on trial. Call next_version() first`);
      const close = (ok: boolean, why: string, mark: string, late = false) => { const v = w.on; w.on = null; w.log.push([v.name, mark, ok]); if (ok) r.good++; else { if (late) r.late++; else r.lost++; r.blame(why); r.emit('crash') } count(r); glow(r, ok ? 5 : 1, ok ? 0 : 4); w.last = v };
      return {
        next_version: () => { if (w.on) raise('RuntimeError', `${w.on.name} is still on trial. keep() it or roll_back() first`); r.spend(1); const v = w.V[++w.i]; if (!v) raise('RuntimeError', 'no more versions are coming. Check is_open()'); beat(r, v.at - 1, 600); w.h = Math.max(w.h, v.at); w.end = w.h + 16; w.on = v; w.share = 0; w.hist = []; return new Host('version', { name: v.name, hours: 16 }) },
        share: (_v, [x]) => { on('share'); const p = num(x, 'share() percent'); if (p < 0 || p > 100) raise('ValueError', `share() goes from 0 to 100, not ${p}`); r.spend(1); w.share = p; return null },
        hour: () => {
          const v = on('hour'); if (w.h >= w.end) { close(false, `${v.name} had its 16 hours, and nobody had decided`, 'late', true); if (r.left <= 0) finish(r); raise('RuntimeError', `${v.name} has had its 16 hours. Call keep() or roll_back() before you ask for another hour`) } r.spend(5); beat(r, w.h, 600); const T = w.crowd[w.h], p = w.sky[w.h], ns = Math.round(T * w.share / 100), os = T - ns; w.h++;
          const wx = some(r, ns, p), ex = some(r, ns - wx, v.e), nl = wx + ex, ol = some(r, os, p); w.hurt += ex; w.hist.push([ns, nl, os, ol]); glow(r, T - nl - ol, nl + ol);
          if (ex && w.hurt > w.budget && !w.over) { w.over = true; r.blame(`${v.name} had ${w.share}% of the post and lost ${ex} letters in one hour, and the budget was gone`) }
          return new Host('report', { new_sent: ns, new_lost: nl, old_sent: os, old_lost: ol });
        },
        keep: () => { const v = on('keep'); r.spend(5); if (v.e) { const x = Math.round(w.crowd[w.h] * v.e * 6); w.hurt += x } close(!v.e, `you kept ${v.name}, and it was bad: it lost about ${Math.round(100 * v.e)} more letters in every 100 than the old version`, 'keep'); return null },
        roll_back: () => { const v = on('roll_back'); r.spend(5); close(!!v.e, `you sent ${v.name} back, and nothing was wrong with it`, 'back'); return null },
      };
    },
    judge: r => r.world.hurt > r.world.budget ? `new versions lost ${r.world.hurt} letters, and only ${r.world.budget} were allowed` : '',
        view: r => {
      const w = r.world, h = w.hist[w.hist.length - 1], cells: number[] = Array(200).fill(1); if (h) { const n = Math.round(200 * h[0] / Math.max(1, h[0] + h[2])), nb = Math.ceil(n * h[1] / Math.max(1, h[0])), ob = Math.round((200 - n) * h[3] / Math.max(1, h[2])); for (let i = 0; i < 200; i++) cells[i] = i < nb ? 3 : i < n ? 2 : i >= 200 - ob ? 3 : 1 }
      const v = last(w.log as [string, string, boolean][], 30); return [
        { kind: 'grid', label: `Who reads by ${w.on ? w.on.name : 'the old lamp'}: the new version first, the old one after. Red is lost post`, w: 40, v: cells },
        { kind: 'line', label: 'Lost in every 100, hour by hour: new version, and old version behind it', v: w.hist.map((x: number[]) => pct(x[1], x[0])), v2: w.hist.map((x: number[]) => pct(x[3], x[2])) },
        { kind: 'cells', label: `Extra letters lost: ${w.hurt} of ${w.budget}. Your verdicts`, v: v.map(x => x[0] + ' ' + x[1]), bad: v.flatMap((x, i) => x[2] ? [] : [i]) },
      ];
    },
    hints: [
      'The start code gives everyone the new version and then looks. When there are 4,000 letters an hour, how many has it hurt before the first look?',
      'Print each report. In a quiet hour 5 letters in 100 means 12 letters. If one of those is lost, what have you learned? And in a storm, is a loss of 12 in 100 the fault of the new version?',
      'Start with a small share and add up several hours. Compare the new version with the old one in the same hours, not with a fixed number. If the gap is large, stop at once. If there is still no gap, give it a little more post, because small faults need more letters before they show.',
      'extra = 0\nsent = 0\nfor h in range(version.hours):\n    r = hour()\n    # what would the old version have lost with these letters?\n    usual = r.new_sent * r.old_lost / max(1, r.old_sent)\n    extra += r.new_lost - usual\n    sent += r.new_sent\n    # clearly worse already: ...\n    # enough letters, and no real gap: ...\n    # not sure yet: ...',
    ],
    card: {
      name: 'Canary release and rollback',
      plain: 'Give a new version to a few people first, compare it with the old one at the same time, and only then give it to everyone.',
      work: 'Phased app releases, feature flags, and tools such as Argo Rollouts and Flagger do this. If a version fails 20% of requests and gets 5% of the traffic, users as a whole see 1% fail. Our faults show from the first letter. Some real ones, such as a slow memory leak, need hours or days.',
      practise: 'Run two copies of a small web service behind nginx with weights 95 and 5, send load with k6, and write the script that promotes or rolls back',
      say: 'How big should a canary be, and for how long? What changes if you only have ten requests a minute?',
      twist: 'You raise the share during a storm and then add up all the hours. The new version now has more storm letters in its total and looks worse than it is. This is Simpson\'s paradox. How do you compare fairly?',
    },
    found: [
      'Thirty new versions in one night. The bad ones are back in their envelopes, and the post was not even an hour late.',
      'One of the good versions has no author. Nobody at any office wrote it. Its only note says: "I tried it on one lamp first. I hope that was the right way."',
    ],
};

const scaler: Night = {
    id: 'more-hands', place: 'yard',
    title: 'More hands', job: 'Have enough machines awake when the post comes', need: [.95, .9, .88], sizes: ['120 minutes, slowly busier', '300 minutes, post in waves', '900 minutes, some waves are very high'], par: 68062,
    brief: [
      'The yard is full of machines that sort post. A machine burns one sack of coal a minute, busy or not. A cold machine needs WARM minutes before it can work, and it burns coal while it warms.',
      'The post comes in waves, and nobody can tell you how high the next one will be. Each minute, call want(n) to say how many machines should be running. Letters are sorted in the order they come. A letter that waits more than WAIT minutes is late.',
      'There are COAL sacks in the cellar for the whole night. If you burn more, the night is lost.',
    ],
    calls: [
      ['is_open()', 'free', 'True while letters are still coming or waiting'],
      ['minute()', '5 ticks', 'Sleep until the next minute is over. Returns .arrived, .waiting, .busy (percent), .ready, .warming'],
      ['want(n)', '1 tick', 'How many machines should run, warming ones included. Never fewer than 1, never more than MOST'],
      ['PER', 'free', 'Letters one ready machine sorts in a minute'],
      ['WARM', 'free', 'Minutes a new machine needs before it is ready'],
      ['WAIT', 'free', 'Minutes a letter may wait'],
      ['MOST', 'free', 'How many machines the yard can hold'],
      ['COAL', 'free', 'Sacks of coal for the whole night'],
    ],
    start: `# Keeps the machines about 70% busy.
from math import ceil

while is_open():
    now = minute()
    want(ceil(now.ready * now.busy / 70))
`,
    unit: 'sacks of coal', score: r => r.world.coal,
    setup(r, w) {
      const M = [120, 300, 900][w], load: number[] = []; const push = (n: number, f: (i: number) => number) => { for (let i = 0; i < n && load.length < M; i++) load.push(Math.round(f(i) * between(r, .9, 1.1))) };
      if (!w) push(M, i => 15 + i * .5);
      else { const tops = shuffle(w === 1 ? [180, 300, 560] : [200, 350, 700, 1500], r.rnd); for (let g = 0; load.length < M; g++) { const base = between(r, 30, 60), top = tops[g % tops.length] * between(r, .85, 1.15); push(whole(r, 25, 40), () => base); for (let k = whole(r, 3, 5); k; k--) { push(whole(r, 10, 16), () => top); push(whole(r, 4, 8), () => base) } } }
      Object.assign(r.world, { load, t: 0, q: [], qn: 0, ready: 3, warm: [], coal: 0, per: 10, W: 6, wait: w ? 5 : 10, most: 400, hist: [] }); r.total = load.reduce((a, b) => a + b, 0);
      r.world.budget = Math.round(r.total / 10 * [3, 3.2, 3][w]); r.dawn = (M + 30) * 1500;
    },
    consts: r => ({ PER: r.world.per, WARM: r.world.W, WAIT: r.world.wait, MOST: r.world.most, COAL: r.world.budget }),
    api: r => { const w = r.world; return {
      minute: () => {
        r.spend(5); beat(r, w.t, 1200); const t = w.t++, a = w.load[t] ?? 0; if (w.warm.length && w.warm[0] <= t) while (w.warm.length && w.warm[0] <= t) { w.warm.shift(); w.ready++ }
        if (a) { w.q.push([t, a]); w.qn += a } let cap = w.ready * w.per, done = 0, late = 0; const c0 = cap;
        while (cap > 0 && w.q.length) { const b = w.q[0], k = Math.min(cap, b[1]); b[1] -= k; cap -= k; done += k; if (t - b[0] > w.wait) late += k; if (!b[1]) w.q.shift() }
        w.qn -= done; r.good += done - late; r.late += late; w.coal += w.ready + w.warm.length; if (late) r.blame(`letters waited more than ${w.wait} minutes: ${w.qn + done} were in line and only ${w.ready} machines were ready`); glow(r, done - late, late, Math.min(6, done));
        const busy = c0 ? Math.round(100 * done / c0) : 0; w.hist.push([a, c0, w.qn]); finish(r); return new Host('report', { arrived: a, waiting: w.qn, busy, ready: w.ready, warming: w.warm.length });
      },
      want: (_v, [x]) => { const n = Math.min(w.most, Math.max(1, int(x, 'the number in want()', 0, 1e9))); r.spend(1); let have = w.ready + w.warm.length; while (have < n) { w.warm.push(w.t + w.W); have++ } while (have > n) { if (w.warm.length) w.warm.pop(); else w.ready--; have-- } return null },
    } },
    judge: r => r.world.coal > r.world.budget ? `you burned ${r.world.coal} sacks of coal, and the cellar held ${r.world.budget}` : '',
        view: r => {
      const w = r.world, h = last(w.hist as number[][], 60), n = Math.min(400, w.ready + w.warm.length); return [
        { kind: 'line', label: 'Letters arriving each minute, and behind it what the ready machines can sort', v: h.map(x => x[0]), v2: h.map(x => x[1]) },
        { kind: 'line', label: `Letters waiting in line: ${w.qn}`, v: h.map(x => x[2]) },
        { kind: 'grid', label: `Coal burned ${Math.round(100 * w.coal / w.budget)}%, night gone ${Math.min(100, Math.round(100 * w.t / w.load.length))}%. Machines: ${w.ready} ready, ${w.warm.length} still warming`, w: 40, v: Array.from({ length: Math.max(40, Math.ceil(n / 40) * 40) }, (_, i) => i < w.ready ? 4 : i < n ? 2 : 0) },
      ];
    },
    hints: [
      'Watch the two lines when a wave comes. The start code does react, but in small steps. Print now.busy during the wave. What is the highest number it can ever show?',
      'Ten machines are 100% busy and 500 letters arrive every minute. Ten machines are 100% busy and 110 letters arrive every minute. Which numbers in the report tell these two apart?',
      'Work out the machines you need from what arrives, plus a part of what waits. Machines that are still warming are already on their way, so do not order them again. And when a wave ends, how long do you wait before you send them home?',
      'from math import ceil\nfrom collections import deque\nrecent = deque(maxlen=...)\nwhile is_open():\n    now = minute()\n    need = now.arrived / PER * ... + now.waiting / ...\n    recent.append(need)\n    # follow a rise at once, follow a fall slowly\n    want(...)',
    ],
    card: {
      name: 'Autoscaling with lag',
      plain: 'Decide the number of machines from the work that arrives and waits, start them early, and stop them late. A busy machine can never show more than 100%.',
      work: 'The Kubernetes autoscaler asks for ceil(machines x measured / target). With a busy target of 70%, a full fleet can only grow by 1.43 times a step. That is why teams scale on requests or queue length, and why it waits 5 minutes by default before it scales down. Real pods can also wait for a new node, which takes minutes more. Here a machine stops at once. A real one must first finish what it holds.',
      practise: 'In a kind cluster with metrics-server, make a HorizontalPodAutoscaler, hit it with a k6 spike, and watch how late it is',
      say: 'Traffic jumped five times and autoscaling did not save us. Why, and what would you change?',
      twist: 'The post coach comes at the same hour every day. How would you have the machines warm before it arrives?',
    },
    found: [
      'The last wave breaks against the yard, and the yard is ready for it.',
      'At the height of the night you count the machines. There is one more than you asked for. It is already working, and nobody has lit it.',
    ],
};

const bell: Night = {
    id: 'the-bell', place: 'ridge', words: ['Faults stopped', 'Stopped too late', 'Still to come'],
    title: 'The bell', job: 'Wake Wren only when it matters', need: [1, .85, .9], sizes: ['2 days, 2 faults', '8 days, 7 faults', '30 days, 16 faults'], par: 7129,
    brief: [
      'Wren Tallow sleeps above the relay with a bell over her bed. When something breaks she can mend it, but only if someone rings. Every five minutes your program sees how many letters were sent and how many were lost.',
      'Ring when there is a real fault. Some faults lose nearly everything. Some lose 8 in 100 and go on all day. Some come and go every few minutes. Each fault must be mended before it has lost LIMIT letters. Wren needs 10 minutes to arrive. After a repair she stays for 30 minutes, and a ring in that time does nothing.',
      'Many small troubles last a few minutes and mend themselves. If she arrives and nothing is wrong, you woke her for nothing. After more than PATIENCE of those she stops coming.',
    ],
    calls: [
      ['is_open()', 'free', 'True until the last fault is over'],
      ['reading()', '5 ticks', 'Sleep until the next five minutes are over. Returns .sent and .lost for those minutes'],
      ['ring()', '1 tick', 'Wake Wren. She arrives 10 minutes later'],
      ['LIMIT', 'free', 'How many letters one fault may lose before it is too late'],
      ['PATIENCE', 'free', 'How many times you may wake her for nothing'],
    ],
    start: `# Rings when one reading looks bad.
while is_open():
    now = reading()
    if now.lost > now.sent * 0.10:
        ring()
`,
    unit: 'lost letters', score: r => r.world.lost, bad: r => r.world.false,
    setup(r, w) {
      const N = [2, 8, 30][w] * 288, n = [2, 7, 16][w], days = [2, 8, 30][w], sent: number[] = [], calm: number[] = Array(N + 600).fill(.004); r.total = n;
      for (let t = 0; t < N + 600; t++) sent.push(Math.round(((w ? 3 : 12) + 200 * (.5 - .5 * Math.cos(t / 288 * 6.283185307)) ** 2) * between(r, .8, 1.2)));
      const F: any[] = [], kinds = shuffle(Array.from({ length: n }, (_, i) => w ? ['fast', 'slow', 'flicker'][i % 3] : 'fast'), r.rnd), slots = shuffle(Array.from({ length: days }, (_, i) => i), r.rnd).slice(0, n).sort((a, b) => a - b);
      kinds.forEach((k, i) => F.push({ k, at: Math.floor(288 * (slots[i] + (w && i % 5 === 4 ? between(r, .1, .2) : between(r, .3, .48)))), p: k === 'fast' ? between(r, .4, 1) : k === 'slow' ? between(r, .07, .1) : between(r, .45, .65), lost: 0, i }));
      const nb = [2, 30, 130][w]; for (let i = 0; i < nb; i++) { const t = Math.floor(N * (i + r.rnd() * .7) / nb), len = whole(r, 1, 4), p = between(r, .8, 1.05) / len; if (F.some(f => t > f.at - 40 && t < f.at + 150)) continue; for (let j = 0; j < len; j++) calm[t + j] = Math.max(calm[t + j], p) }
      Object.assign(r.world, { N, sent, calm, F, fi: 0, on: null, t: 0, come: 0, stay: 0, false: 0, lost: 0, hist: [], log: [], limit: 1200, allow: [4, 4, 10][w] }); r.dawn = (N + [200, 360, 360][w]) * 1875;
    },
    consts: r => ({ LIMIT: r.world.limit, PATIENCE: r.world.allow }),
    api: r => { const w = r.world; return {
      reading: () => {
        r.spend(5); beat(r, w.t, 1500); const t = w.t++; if (!w.on && w.F[w.fi]?.at <= t) w.on = w.F[w.fi++]; const f = w.on;
        if (w.come && t >= w.come) { w.come = 0; if (f) { w.on = null; w.stay = t + 6; w.lost += f.lost; const ok = f.lost <= w.limit; w.log.push([`${ok ? 'mended' : 'late'} ${f.lost}`, ok ? 0 : 1]); if (ok) r.good++; else { r.late++; r.blame(`a ${f.k} fault lost ${f.lost} letters before anyone came`) } glow(r, ok ? 6 : 0, ok ? 0 : 6) } else { w.false++; w.log.push(['nothing', 1]); r.blame(`Wren came, and nothing was wrong. ${w.small === undefined || t - w.small > 24 ? 'There had been no trouble for hours' : `A small trouble had mended itself ${5 * (t - w.small)} minutes before`}`); r.emit('knock') } }
        if (w.calm[t] > .1) w.small = t; const n = w.sent[Math.min(t, w.sent.length - 1)], c = w.on, p = c ? c.k === 'flicker' ? ((t - c.at) >> 1) % 2 ? 0 : c.p : c.p : 0, x = some(r, n, w.calm[t] ?? .004), y = some(r, n - x, p); if (c) c.lost += y;
        if (c && t - c.at > 288 * 1.2) { w.on = null; w.log.push([`missed ${c.lost}`, 1]); r.lost++; w.lost += c.lost; r.blame(`a ${c.k} fault went on for more than a day and nobody rang`) }
        w.hist.push([n, x + y]); if (x + y > n * .05) r.emit('lost', { road: t * 7 % 40 }); else if (!(t % 4)) r.emit('send', { road: t * 3 % 40, late: false }); finish(r); return new Host('reading', { sent: n, lost: x + y });
      },
      ring: () => { r.spend(1); if (!w.come && w.t >= w.stay && w.false <= w.allow) { w.come = w.t + 2; r.emit('sign', { road: 39 }) } return null },
    } },
    judge: r => r.world.false > r.world.allow ? `Wren was woken ${r.world.false} times for nothing. After ${r.world.allow} she stops coming` : '',
        view: r => {
      const w = r.world, h = last(w.hist as number[][], 72), l = last(w.log as [string, number][], 20); return [
        { kind: 'line', label: 'Lost in every 100, each five minutes, for the last six hours', v: h.map(x => pct(x[1], x[0])), max: 100 },
        { kind: 'line', label: 'Letters sent in the same five minutes', v: h.map(x => x[0]) },
        { kind: 'cells', label: `What Wren found each time (woken for nothing: ${w.false} of ${w.allow})`, v: l.map(x => x[0]), bad: l.flatMap((x, i) => x[1] ? [i] : []) },
      ];
    },
    hints: [
      'Count how often Wren found nothing. Then look at the readings that woke her. Many of them come from the middle of the night, when only three or four letters are sent.',
      'One letter lost out of three is 33 in 100. Five hundred lost out of six thousand is only 8 in 100. Which one matters more, and what would you have to add up to see the difference?',
      'Add up sent and lost over a longer time, such as the last hour, and a much longer time for slow leaks. But a long total stays high for hours after the repair. What short look tells you that the fault is still there right now?',
      '# keep a running total over the last n readings\nclass Window:\n    def __init__(self, n): ...\n    def add(self, sent, lost): ...   # drop the oldest\n    def share(self): ...             # all lost / all sent\n\n# ring for a big fault:  the last hour is very bad AND the last minutes are too\n# ring for a slow leak:  six hours are bad AND the last half hour is too',
    ],
    card: {
      name: 'Burn-rate alerts with two windows',
      plain: 'Wake a person when the allowed losses are being used up too fast. A long window proves it matters, a short window proves it is still happening.',
      work: 'Google\'s SRE Workbook gives this rule for a 30 day promise of 99.9%: page when the last hour burns 14.4 times the allowed rate and the last 5 minutes do too, or 6 times over 6 hours and 30 minutes. Burning 14.4 times a promise of 99% means losing 14.4 in 100. The book also warns that the rule is noisy when there is little traffic. You met that at three in the morning.',
      practise: 'Write the two rules for Prometheus and test them with promtool test rules',
      say: 'What is an error budget, and when is it right to wake somebody?',
      twist: 'A leak so slow that it needs three days to matter. Should it ring the bell, or leave a note for the morning?',
    },
    found: [
      'Wren writes: "Slept until six, four nights in a row. The bell only rang when there was something to mend. Thank you. W. T."',
      'Under it, in the same pencil: "One thing. On the ninth the bell rang, and the fault was real. But I could see your window from the ridge, and it was dark. I think you were asleep."',
    ],
};

type Part = { name: string; dial: number; needs: string[] };
const KIND = ['boiler', 'pump', 'belt', 'lamp', 'bell'];
const byHand: Night = {
    id: 'by-hand', place: 'floor', words: ['Lamps lit at dawn', 'Dark at dawn', 'Still to come'],
    title: 'By hand', job: 'Make the machines and the plan agree every night', need: [.95, .97, .97], sizes: ['12 machines, 6 nights', '60 machines, 20 nights', '200 machines, 40 nights'], par: 415355,
    brief: [
      'The hall runs by a plan. The plan lists every machine: its name, the number on its dial, and what it needs. A pump that needs a boiler falls over if the boiler is not standing. On the first evening the plan and the machines agree.',
      'They do not stay that way. In the evening the office changes the plan: new machines, new numbers, some struck out. At three in the morning somebody else turns dials, takes machines away and builds others that are in no plan. Some of those changes are bad guesses. Some are the only reason a machine survives the cold.',
      'At dawn every machine that should be there is counted. It is lit if it stands as the office asked, loses at most 5 letters in 100, and the plan and the machine say the same. A machine that should not be there takes heat from the one it hangs on. If a hand change is good, adopt() it, or it will never be in the plan.',
    ],
    calls: [
      ['is_open()', 'free', 'True until the last dawn'],
      ['wait()', '1 tick', 'Sleep until the plan or a machine changes. Returns at once if something changed since you last called look()'],
      ['read_plan()', '5 ticks', 'A list of what should be there. Each has .name, .dial and .needs, a list of names'],
      ['look()', '5 ticks', 'A list of what is really there. Each has .name, .dial and .needs'],
      ['put(name)', '60 ticks', 'Build it, or turn its dial, as the plan says. If something it needs is missing it falls over: 600 ticks, and you get False'],
      ['remove(name)', '15 ticks', 'Take a machine away. If another one hangs on it: 600 ticks, and you get False'],
      ['inspect(name)', '10 ticks', 'Returns .lost, letters lost out of the last 100, and .carried, letters it moved in the last hour'],
      ['adopt(name)', '5 ticks', 'Write the machine into the plan as it stands now'],
    ],
    start: `# Puts every machine the way the plan says, from top to bottom.
while is_open():
    for part in read_plan():
        put(part.name)
    wait()
`,
    setup(r, w) {
      const S = [12, 60, 200][w], N = [6, 20, 40][w], plan = new Map<string, Part>(), W: any = r.world; Object.assign(W, { w, half2: [2000, 4000, 12000][w], N, S, plan, real: new Map(), want: new Map(), fine: new Map(), needs: new Map(), known: new Set(), helper: new Set(), junk: new Set(), n: 0, half: 0, log: [], lit: [], tonight: [], fresh: true, slips: 0 });
      for (let i = 0; i < S; i++) { const p = grow(r); W.plan.set(p.name, p); W.real.set(p.name, { ...p }) }
      W.add = [1, 4, 6][w]; W.cut = [0, 2, 4][w]; W.turn = [1, 3, 5][w]; W.hand = [1, 5, 11][w]; W.help = w ? 1 : 0; let size = S; for (let i = 0; i < N; i++) { if (i) size += W.add - W.cut; size += W.help; r.total += size }
      r.dawn = (N * 2 + 4) * W.half2;
    },
    api: r => {
      const w = r.world, name = (x: Val, f: string): string => { if (typeof x !== 'string') raise('TypeError', `${f}() needs a name, such as 'belt-3', not ${typeName(x)}`); if (!w.known.has(x)) raise('ValueError', `there has never been a machine called '${x}'`); return x };
      const act = (n: number) => { r.spend(n); clock(r) }, host = (p: Part) => new Host('machine', { name: p.name, dial: p.dial, needs: py(p.needs) });
      const list = (m: Map<string, Part>) => new List([...m.values()].sort((a, b) => w.w ? a.name < b.name ? -1 : 1 : 0).map(host));
      return {
        wait: vm => { act(1); if (!w.fresh && r.left > 0) { const d = (w.half + 1) * w.half2 - vm.now; if (d > 0) { r.waited += d; vm.sleep(d) } clock(r) } return null },
        read_plan: () => { act(5); return list(w.plan) }, look: () => { act(5); w.fresh = false; return list(w.real) },
        put: (_v, [x]) => {
          const n = name(x, 'put'); act(60); const p = w.plan.get(n); if (!p) { r.blame(`you put ${n}, but it is not in the plan any more`); return false } const miss = p.needs.find((q: string) => !w.real.has(q));
          if (miss) { act(540); w.slips++; w.tonight.push(['x ' + n, 1]); r.blame(`${n} fell over, because ${miss} was not standing yet`); r.emit('crash'); return false }
          if (!w.real.has(n) || w.real.get(n).dial !== p.dial) w.tonight.push([(w.real.has(n) ? 'turn ' : '+ ') + n, 0]); w.real.set(n, { ...p }); return true
        },
        remove: (_v, [x]) => { const n = name(x, 'remove'); act(15); if (!w.real.has(n)) return false; const on = [...w.real.values()].find((q: Part) => q.needs.includes(n)); if (on) { act(585); w.slips++; w.tonight.push(['x ' + n, 1]); r.blame(`${n} could not be removed, because ${on.name} still hangs on it`); return false } w.real.delete(n); w.tonight.push(['- ' + n, 0]); return true },
        inspect: (_v, [x]) => { const n = name(x, 'inspect'); act(10); return new Host('report', { lost: losing(r, n), carried: !w.real.has(n) || w.junk.has(n) ? 0 : 60 + n.length * 7 % 40 }) },
        adopt: (_v, [x]) => { const n = name(x, 'adopt'); act(5); const p = w.real.get(n); if (!p) return false; w.plan.set(n, { ...p }); w.tonight.push(['keep ' + n, 0]); return true },
      };
    },
        view: r => {
      const w = r.world, dr = drags(r), all = [...new Set<string>([...w.want.keys(), ...w.real.keys()])].sort((a, b) => +a.split('-')[1] - +b.split('-')[1]).slice(0, 400), t = last(w.tonight as [string, number][], 14); return [
        { kind: 'grid', label: `Night ${Math.min(w.N, w.n + 1)} of ${w.N}. Empty: missing. Bright: not as the plan says. Red: losing post`, w: 30, v: all.map(n => { const m = w.real.get(n), q = w.plan.get(n); return !m ? 0 : losing(r, n, dr) > 5 ? 3 : !q || q.dial !== m.dial ? 2 : 4 }) },
        { kind: 'cells', label: 'Tonight', v: t.map(x => x[0]), bad: t.flatMap((x, i) => x[1] ? [i] : []) },
        { kind: 'line', label: 'Lit at dawn, in every 100', v: last(w.lit as number[], 40), max: 100 },
      ];
    },
    hints: [
      'The start code puts every machine back every time, even the ones that are already right. That is slow. Look at the board when it undoes something a hand did at three. Did the machine get better or worse?',
      'Make two dicts by name, one from read_plan() and one from look(). Only three things can differ: missing, extra, or another number. What must stand before a new pump can stand? What must go first when a boiler goes?',
      'When the plan says 60 and the dial says 40, who moved? Maybe the office wants 60 now. Maybe somebody turned the dial at three. The two lists cannot tell you. What could you have written down yesterday that would?',
      'last = {...}   # the dial you know you left on each machine\n\nfor name in plan:\n    if real[name].dial != plan[name].dial:\n        if last[name] == plan[name].dial:\n            # the plan stood still, so a hand moved the machine\n            # inspect it: does the new number work?\n            ...\n        else:\n            # the office moved the plan\n            ...\n# builds: what it needs comes first (a function that calls itself)\n# removals: what hangs on it goes first',
    ],
    card: {
      name: 'Infrastructure as code: plan, state and drift',
      plain: 'Compare what should be with what is, change only the difference, in the order things depend on each other. Remember what you did last, so you can tell who changed what.',
      work: 'Terraform and OpenTofu keep a state file for this reason, and kubectl apply compares three things: your file, the live object, and what was applied last. Kubernetes controllers skip the ordering and simply try again until everything stands. In real life a person decides which hand changes to keep. The part that never changes is that a kept change must be written into the plan.',
      practise: 'With OpenTofu and the local_file resource: apply, edit the file by hand, then read what tofu plan wants to do',
      say: 'Someone fixed production by hand last night. It works. What do you do this morning?',
      twist: 'Two copies of your program run at the same moment, each with its own memory of yesterday. What do they need to share, and what must they lock?',
    },
    found: [
      'By the last dawn the plan and the hall say the same thing, and for the first time it is true.',
      'Beside one dial there is a chalk mark: "Cold by four. My guess: 70." The cold came at four. Below it, smaller: "Yesterday I was wrong about the lamps. Thank you for turning them back."',
    ],
};
/** A new machine that hangs on one that already stands in the truth. */
function grow(r: Run, under?: string): Part { const w = r.world, all = [...w.want.keys()].filter((n: string) => !n.startsWith('bell') && !w.helper.has(n)); const up = under ?? (all.length && r.rnd() < .9 ? all[Math.floor(r.rnd() * all.length)] : undefined), k = up ? KIND[Math.min(4, KIND.indexOf(up.split('-')[0]) + 1)] : 'boiler', name = `${k}-${w.known.size + 1}`, dial = whole(r, 3, 8) * 10; w.known.add(name); w.want.set(name, dial); w.fine.set(name, [dial]); const needs = up ? [up] : []; w.needs.set(name, needs); return { name, dial, needs } }
/** Letters lost out of the last 100 at one machine, as it stands now. */
function losing(r: Run, n: string, drag = drags(r)): number { const w = r.world, m = w.real.get(n); if (!m) return 100; for (let q = m; q; q = w.real.get(q.needs[0])) if (q.needs.length && !w.real.has(q.needs[0])) return 100; let x = w.fine.get(n)?.includes(m.dial) ? 2 : 45; return x + 25 * (drag.get(n) ?? 0) }
/** Things that should not be standing take heat from whatever they hang on. */
function drags(r: Run) { const m = new Map<string, number>(); for (const j of r.world.real.values()) if (j.needs.length && !r.world.want.has(j.name)) m.set(j.needs[0], (m.get(j.needs[0]) ?? 0) + 1); return m }
/** The office changes the plan in the evening: some parts go, some come, some get a new number. */
function evening(r: Run) {
  const w = r.world; w.tonight = []; w.fresh = true; let next = '';
  for (let i = 0; i < w.cut; i++) { const under = new Set([...w.want.keys(), ...w.junk].map((q: string) => w.needs.get(q)[0])), free = [...w.want.keys()].filter((n: string) => w.needs.get(n).length && !w.helper.has(n) && !under.has(n)); if (!free.length) break; const n = free.includes(next) ? next : free[Math.floor(r.rnd() * free.length)]; next = w.needs.get(n)[0]; w.want.delete(n); w.plan.delete(n) }
  let p: Part | undefined; for (let i = 0; i < w.add; i++) { p = grow(r, p && r.rnd() < .75 && !p.name.startsWith('bell') ? p.name : undefined); w.plan.set(p.name, p) }
  const ok = shuffle([...w.want.keys()].filter((n: string) => w.real.has(n) && w.plan.get(n)?.dial === w.want.get(n)), r.rnd); for (const n of ok.slice(0, w.turn)) { const o = w.want.get(n), d = other(r, o); w.want.set(n, d); w.fine.set(n, [o, d]); w.plan.set(n, { ...w.plan.get(n), dial: d }) }
}
function other(r: Run, d: number) { const x = whole(r, 2, 8) * 10; return x >= d ? x + 10 : x }
/** Three in the morning. Someone was here. */
function night3(r: Run) {
  const w = r.world; w.fresh = true;
  for (const [n, d] of w.want) { const m = w.real.get(n), p = w.plan.get(n); if (m && m.dial !== d && p?.dial !== d && w.fine.get(n).length === 1) { m.dial = d; w.tonight.push(['hand ' + n, 1]) } if (!m && w.helper.has(n) && !p && w.needs.get(n).every((q: string) => w.real.has(q))) w.real.set(n, { name: n, dial: d, needs: w.needs.get(n) }) }
  const ok = shuffle([...w.want.keys()].filter((n: string) => w.real.has(n) && w.real.get(n).dial === w.want.get(n) && w.plan.get(n)?.dial === w.want.get(n)), r.rnd); let i = 0;
  for (let k = 0; k < w.help && ok.length; k++) { const up = ok.find((n: string) => !n.startsWith('bell')) ?? ok[0], h = grow(r, up); w.helper.add(h.name); w.real.set(h.name, h) }
  for (; i < w.hand && i < ok.length; i++) { const n = ok[i], u = r.rnd(), m = w.real.get(n); if (!w.w ? u < .4 : u < .12) { w.real.delete(n) } else if (w.w && u < .24) { const j = { name: `${KIND[Math.min(4, KIND.indexOf(n.split('-')[0]) + 1)]}-${w.known.size + 1}`, dial: 50, needs: [n] }; w.known.add(j.name); w.junk.add(j.name); w.needs.set(j.name, j.needs); w.real.set(j.name, j) } else { const d = other(r, m.dial); m.dial = d; if (w.w && u < .62) { w.want.set(n, d); w.fine.set(n, [d]) } else w.fine.set(n, [w.want.get(n)]) } }
}
/** Dawn: every machine that should be there is counted once. */
function dawn(r: Run) {
  const w = r.world; const dr = drags(r); let good = 0, bad = 0; for (const [n, d] of w.want) { const m = w.real.get(n), p = w.plan.get(n), l = losing(r, n, dr); if (m && p && m.dial === d && p.dial === d && l <= 5) good++; else { bad++; r.blame(!m && w.helper.has(n) ? `somebody built ${n} by hand, it was carrying letters, and it was not there at dawn` : !m ? `${n} was not standing at dawn` : l === 100 ? `${n} was dark at dawn, because something under it was missing` : !p ? `${n} was working, but nobody had written it into the plan` : l > 5 ? `${n} was losing ${l} letters in every 100 at dawn` : `the office asked for ${d} on ${n}, and it stood at ${m.dial}`) } }
  r.good += good; r.lost += bad; w.lit.push(Math.round(1000 * good / (good + bad)) / 10); glow(r, good, bad, 12); if (++w.n >= w.N) r.total = r.good + r.lost; else r.total = Math.max(r.total, r.good + r.lost + 1);
}
function clock(r: Run) { const w = r.world; while (w.n < w.N && r.vm.now >= (w.half + 1) * w.half2) { w.half++; if (w.half % 2) night3(r); else { dawn(r); if (w.n < w.N) evening(r) } } finish(r) }

type Mach = { h: number; v: number; dial: number; at: number; ok: boolean; stuck: boolean; done: number; lost: number };
const longest: Night = {
    id: 'longest-night', place: 'yard', storm: .85, boss: true, bad: r => r.late + r.lost,
    title: 'The longest night', job: 'Keep the valley lit until morning', need: [.9, .9, .93], sizes: ['90 minutes', '240 minutes', '600 minutes, everything at once'], par: 12069,
    brief: [
      'The coldest night of the year. The cold is coming down in steps, the post is coming up in waves, and every machine in the yard is yours. Four are running version FIRST with their dials at DIAL. When a machine starts it needs WARM minutes, burning coal, before it is ready.',
      'Letters may wait 6 minutes. A stuck machine still takes letters and loses all of them. A new version is offered from time to time: each says it is faster, and about half of them are bad. When the cold comes the right dial changes for every machine, and a machine on the wrong dial loses about half its post. Nobody will tell you the new number. But somebody walks the yard and turns one machine at a time by hand. Sometimes they are right.',
      'There are COAL sacks, one for each machine each minute. Slow machines will not last until morning on that.',
    ],
    calls: [
      ['is_open()', 'free', 'True while letters are still coming or waiting'],
      ['minute()', '5 ticks', 'Sleep until the next minute is over. Returns .time, .arrived, .waiting and .offer, the newest version, with .name and .speed'],
      ['machines()', '5 ticks', 'A list. Each has .name, .version, .speed (letters a minute), .dial, .ready, and .done and .lost for the last minute'],
      ['start(version, dial)', '5 ticks', 'Start one machine with a version name, such as FIRST. Returns its name. The yard holds 300'],
      ['stop(name)', '2 ticks', 'Stop a machine'],
      ['turn(name, dial)', '2 ticks', 'Turn the dial of one machine'],
      ['FIRST', 'free', 'The name of the version you know is good'],
      ['DIAL', 'free', 'The right dial at the start of the night'],
      ['WARM', 'free', 'Minutes a new machine needs before it is ready'],
      ['COAL', 'free', 'Sacks of coal for the whole night'],
    ],
    start: `# Four machines are already warm. Is that enough?
while is_open():
    now = minute()
    for m in machines():
        if m.lost > 0:
            print(now.time, m)
`,
    unit: 'sacks of coal', score: r => r.world.coal,
    setup(r, w) {
      const M = [90, 240, 600][w], load: number[] = [], hi = [120, 420, 1200][w], push = (n: number, f: () => number) => { for (let i = 0; i < n && load.length < M; i++) load.push(Math.round(f() * between(r, .92, 1.08))) };
      const tops = shuffle(w < 2 ? [.5, 1] : [.2, .3, .5, 1], r.rnd); for (let g = 0; load.length < M; g++) { const base = between(r, .06, .14) * hi, top = tops[g % tops.length] * between(r, .85, 1) * hi; push(whole(r, 15, 30), () => base); for (let k = whole(r, 1, 3); k; k--) { push(whole(r, 12, 20), () => top); push(whole(r, 5, 9), () => base) } }
      // Versions: about half are bad. Good ones are a quarter faster.
      const V: any[] = [{ name: 'v1', speed: 20, e: 0, at: 0 }]; let sp = 20; const nv = [1, 3, 8][w], bad: boolean[] = []; while (bad.length < nv) { const x = nv === 1 || r.rnd() < .5; bad.push(x, !x) } for (let i = 0; i < nv; i++) { const s = Math.round(sp * 1.35); V.push({ name: `v${i + 2}`, speed: s, e: bad[i] ? [.5, .12, .3, .2][i % 4] : 0, at: Math.floor(M * (i + between(r, .3, .6)) / nv) }); if (!bad[i]) sp = s }
      const nc = [0, 2, 5][w], cold = Array.from({ length: nc }, (_, i) => Math.floor(M * (i + between(r, .3, .7)) / nc)), ng = [1, 6, 22][w], guess = new Set(Array.from({ length: ng }, (_, i) => Math.floor(M * (i + between(r, .2, .8)) / ng)));
      let ideal = 0, k = 20; for (let t = 0; t < M; t++) { for (const v of V) if (!v.e && t > v.at + 15) k = v.speed; ideal += load[t] / k }
      Object.assign(r.world, { M, load, V, cold, guess, right: 40, t: 0, q: [], qn: 0, F: [] as Mach[], ids: 0, coal: 0, W: 5, wait: 6, hist: [], log: [], stuck: [.004, .003, .0025][w], next: 0, budget: Math.round(ideal * [3.2, 3.2, 2.7][w] + 300) }); r.total = load.reduce((a, b) => a + b, 0); r.dawn = (M + 25) * 3000;
      for (let i = 0; i < 4; i++) r.world.F.push(fresh(r, 0, 40, -9));
    },
    consts: r => ({ FIRST: 'v1', DIAL: 40, WARM: r.world.W, COAL: r.world.budget }),
    api: r => {
      const w = r.world, find = (x: Val, f: string): Mach | undefined => { if (typeof x !== 'string') raise('TypeError', `${f}() needs a machine's name, such as 'm3', not ${typeName(x)}`); const m = w.F.find((q: Mach) => 'm' + q.h === x); if (!m && !(+x.slice(1) >= 1 && +x.slice(1) <= w.ids)) raise('ValueError', `there has never been a machine called '${x}'`); return m };
      const dl = (x: Val, f: string) => int(x, `${f}() dial`, 0, 200);
      return {
        minute: () => { r.spend(5); beat(r, r.world.t, 2400); return tick(r) },
        machines: () => { r.spend(5); return new List(w.F.map((m: Mach) => new Host('machine', { name: 'm' + m.h, version: w.V[m.v].name, speed: w.V[m.v].speed, dial: m.dial, ready: m.ok, done: m.done, lost: m.lost }))) },
        start: (_v, [x, d]) => { const v = x instanceof Host && x.kind === 'version' ? x.at.name : x, i = w.V.findIndex((q: any) => q.name === v && q.at <= w.t); if (typeof v !== 'string') raise('TypeError', `start() needs a version name first, such as FIRST, not ${typeName(v)}`); if (i < 0) raise('ValueError', `there is no version called '${v}' yet. Look at now.offer.name`); const di = dl(d, 'start'); r.spend(5); if (w.F.length >= 300) raise('RuntimeError', 'the yard is full: 300 machines are running'); const m = fresh(r, i, di, w.t); w.F.push(m); return 'm' + m.h },
        stop: (_v, [x]) => { const m = find(x, 'stop'); r.spend(2); if (m) w.F.splice(w.F.indexOf(m), 1); return !!m },
        turn: (_v, [x, d]) => { const m = find(x, 'turn'), di = dl(d, 'turn'); r.spend(2); if (m) m.dial = di; return !!m },
      };
    },
    judge: r => r.world.coal > r.world.budget ? `you burned ${r.world.coal} sacks of coal, and the cellar held ${r.world.budget}` : '',
        view: r => {
      const w = r.world, F = (w.F as Mach[]).slice(0, 60), h = last(w.hist as number[][], 60), l = last(w.log as [string, number][], 12); let top = 0; for (const v of w.V) if (v.at < w.t) top++; return [
        { kind: 'bars', label: `Letters each machine finished: ${w.F.length} machines, coal ${w.coal} of ${w.budget}`, v: F.map(m => m.done), names: F.map(m => w.V[m.v].name), bad: F.flatMap((m, i) => m.lost > 2 && m.lost > (m.done + m.lost) * .2 ? [i] : []), mark: F.flatMap((m, i) => top > 1 && m.v === top - 1 ? [i] : []) },
        { kind: 'line', label: `Letters arriving, and behind it what the ready machines can do. In line: ${w.qn}`, v: h.map(x => x[0]), v2: h.map(x => x[1]) },
        { kind: 'cells', label: `Dials now: ${dials(w.F)}. The night so far`, v: l.map(x => x[0]), bad: l.flatMap((x, i) => x[1] ? [i] : []) },
      ];
    },
    hints: [
      'Win the small wave first. Only two things matter there: enough machines, and no machine that is ready, finishes nothing and loses everything. Be careful, a warming machine also finishes nothing.',
      'Four jobs run side by side: health, dials, new versions, size. Write each as its own small block and add one at a time. Which one is failing right now? The board shows red bars, and the last line says what happened just before.',
      'A hand on one dial is a free experiment. Compare that machine with the others in the same minutes. If it loses less, the cold has changed the right number for everyone. If it loses more, turn it back. A new version can be judged the same way, on one or two machines, but only against machines with the same dial.',
      'while is_open():\n    now = minute()\n    fleet = machines()\n    # health: ready, done == 0, lost > 0  -> stop it\n    # dials:  m.dial != dial  -> compare m with the rest, then turn all or turn one\n    # version: a new offer    -> one or two machines, count to a few hundred letters\n    # size:   from now.arrived and now.waiting, warming machines included,\n    #         up at once, down slowly. Old versions stop when enough new ones are ready',
    ],
    card: {
      name: 'Running a fleet',
      plain: 'Health checks, drift, canary and scaling are four small loops that watch the same machines and must not get in each other\'s way.',
      work: 'This is the daily work of a platform team, and most of what a Kubernetes cluster does by itself. The hard incidents happen where two loops meet: a rollout during a traffic peak, or a health check that restarts machines which are only slow to start. Here one program holds all four loops. In real life they are separate programs, and none of them knows what the others are doing.',
      practise: 'In a kind cluster: a Deployment with probes and an autoscaler, k6 load, then ship a bad image in the middle of the peak and roll it back',
      say: 'A deploy, a traffic peak and a config change happened in the same ten minutes, and errors went up. How do you find out which one did it?',
      twist: 'The machines stand in three places, and one place goes dark at the top of the wave.',
    },
    found: [
      'Morning. Every chimney in the valley is smoking, and nobody froze.',
      'You go out to see who turned the dials. Fresh snow lies over the whole yard, and there is not one footprint in it.',
      'On the last machine, in chalk: "I guess the cold before it comes. Tonight I was wrong more often than right. You checked each one. Nobody has done that for a long time."',
      'The snow has melted in one place only. It is a square the size of a trapdoor, and it is warm.',
    ],
};
/** How many machines stand on each number, most common first: '40 on 20 machines, 70 on 1'. */
const dials = (F: Mach[]) => { const c = new Map<number, number>(); for (const m of F) c.set(m.dial, (c.get(m.dial) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([d, n]) => `${d} on ${n}`).join(', ') || 'none' };
const fresh = (r: Run, v: number, dial: number, at: number): Mach => ({ h: ++r.world.ids, v, dial, at, ok: at < 0, stuck: false, done: 0, lost: 0 });
function tick(r: Run) {
  const w = r.world, t = w.t++, F: Mach[] = w.F;
  if (w.cold[w.next] <= t) { w.next++; const d = whole(r, 4, 11) * 10; w.right = d >= w.right ? d + 10 : d; w.hand = t + 1; w.log.push(['cold', 0]); r.emit('strike') }
  for (const m of F) { if (!m.ok && t - m.at >= w.W) m.ok = true; if (m.ok && !m.stuck && r.rnd() < w.stuck) { m.stuck = true; } }
  const up = F.filter(m => m.ok), turn = (d: number) => { const c = up.filter(m => !m.stuck && m.dial !== w.right); const m = c.length ? c[Math.floor(r.rnd() * c.length)] : undefined; if (m && m.dial !== d) { m.dial = d; w.log.push([`hand m${m.h} ${d}`, 1]) } };
  // Someone walks the yard at night. After a cold snap they try the right number on one machine, again and again. Sometimes they only guess.
  if (w.hand !== undefined && t >= w.hand) { if (up.some(m => m.dial === w.right && !m.stuck)) w.hand = t + 10; else if (up.length) { turn(w.right); w.hand = t + 10 } }
  if (w.guess.has(t)) { const c = up.filter(m => !m.stuck && m.dial === w.right); if (c.length > 1) { const m = c[Math.floor(r.rnd() * c.length)]; m.dial = w.right + (r.rnd() < .5 ? -30 : 30); w.log.push([`hand m${m.h} ${m.dial}`, 1]) } }
  const a = w.load[t] ?? 0; if (a) { w.q.push([t, a]); w.qn += a } let cap = 0; for (const m of up) cap += w.V[m.v].speed; const n = Math.min(cap, w.qn); let k = n, old = 0; while (k > 0) { const b = w.q[0], x = Math.min(k, b[1]); b[1] -= x; k -= x; if (t - b[0] > w.wait) old += x; if (!b[1]) w.q.shift() } w.qn -= n;
  let done = 0, lost = 0, acc = 0, given = 0; for (const m of F) { m.done = m.lost = 0; if (!m.ok) continue; acc += w.V[m.v].speed; const g = Math.floor(n * acc / cap) - given; given += g; const p = m.stuck ? 1 : 1 - (1 - .01) * (1 - w.V[m.v].e) * (m.dial === w.right ? 1 : .5); m.lost = m.stuck ? g : some(r, g, p); m.done = g - m.lost; done += m.done; lost += m.lost }
  const late = n ? Math.round(done * old / n) : 0; r.good += done - late; r.late += late; r.lost += lost; w.coal += F.length; glow(r, done - late, late + lost, Math.min(6, n)); w.hist.push([a, cap, w.qn]);
  if (n && lost > n * .15) r.blame(`${lost} of ${n} letters were lost in minute ${t}`); else if (late) r.blame(`letters waited more than ${w.wait} minutes: ${w.qn} were in line and ${up.length} machines were ready`);
  if (w.coal > w.budget && !w.cold0) { w.cold0 = true; r.blame(`the coal ran out in minute ${t} with ${F.length} machines burning`) }
  finish(r); let o = w.V[0]; for (const v of w.V) if (v.at <= t) o = v; return new Host('report', { time: t, arrived: a, waiting: w.qn, offer: new Host('version', { name: o.name, speed: o.speed }) });
}

export const winterB: Night[] = [canary, scaler, bell, byHand, longest];
