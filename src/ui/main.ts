import '@fontsource/im-fell-english/400.css'; import '@fontsource/im-fell-english/400-italic.css'; import '@fontsource/fira-code/400.css'; import '@fontsource-variable/commissioner'; import './style.css';
import { EditorView, basicSetup } from 'codemirror'; import { python } from '@codemirror/lang-python'; import { Compartment, EditorState, Prec, StateEffect, StateField, RangeSet } from '@codemirror/state'; import { Decoration, GutterMarker, gutter, keymap } from '@codemirror/view'; import { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language'; import { indentWithTab } from '@codemirror/commands'; import { tags as t } from '@lezer/highlight';
import { ACTS, NIGHTS, byId } from '../sim/nights.ts'; import * as rec from './save.ts'; import type { Result, Night } from '../sim/run.ts'; import { Valley } from './scene.ts'; import * as snd from './sound.ts'; import { Board } from './board.ts'; import { see } from './see.ts'; import { TOPICS } from '../sim/topics.ts';
type Do = [string, () => void];
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E, DAY = 864e5, esc = (s: any) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), fmt = (n: number) => Math.round(n).toLocaleString('en');
const curl = (s: string) => esc(s).replace(/&quot;(.*?)&quot;/g, '“$1”').replace(/'/g, '’');

// ---------- save ----------
let store: rec.Store; try { store = localStorage; store.getItem(rec.KEY) } catch { store = { getItem: () => null, setItem() { throw new Error('no storage') } } } // blocked storage: play on, and say so at the first save
const me = String(Math.random()), boot = rec.load(store); let S = boot.save, safe = boot.safe, warned = false, away = false;
if (safe) rec.claim(store, me);
function save() {
  if (away || !safe) return; const r = rec.write(store, me, S); if (r === 'other') otherTab();
  else if (r === 'full' && !warned) { warned = true; say('Your browser is not letting the game save. Take a backup before you close this page.', false, [['Back up', () => rec.backup(S)]]) }
}
function notice(html: string, acts: Do[]) { const d = $('notice'); d.innerHTML = `<p>${html}</p>`; for (const [l, f] of acts) { const b = document.createElement('button'); b.textContent = l; b.onclick = f; d.append(b) } d.hidden = false }
/** Another tab has the save now. This one stops writing until the player chooses, and whichever version loses is kept aside. */
function otherTab() {
  if (away) return; away = true;
  const take = (mine: boolean) => () => {
    const theirs = store.getItem(rec.KEY) ?? '', ours = JSON.stringify(S), aside = mine ? theirs : ours; if (theirs !== ours && aside && !rec.setAside(store, aside)) { say('There is no room to keep both versions. Take a backup first.', false, [['Back up', () => rec.backup(S)]]); return }
    rec.claim(store, me); away = false; $('notice').hidden = true; if (mine) { save(); main.focus(); return } const r = rec.load(store); S = r.save; safe = r.safe; land(); main.focus();
  };
  notice('<b>Night Post is open in another tab.</b> That tab is saving now, so this one has stopped. Nothing you do here is kept until you choose.', [['Carry on here with the newest save', take(false)], ['Keep what is in this tab', take(true)]]);
}
addEventListener('storage', e => { if (safe && e.key === rec.TAB && e.newValue && e.newValue !== me) otherTab() });
const due = (id: string) => rec.isDue(S, id), act = () => rec.actOf(S.night);

// ---------- editor ----------
const setHeat = StateEffect.define<Map<number, number>>(), setNow = StateEffect.define<{ line: number; bad: boolean } | null>();
class Hot extends GutterMarker { s: string; constructor(s: string) { super(); this.s = s } eq(o: Hot) { return o.s === this.s } toDOM() { return document.createTextNode(this.s) } }
const heat = StateField.define<RangeSet<GutterMarker>>({ create: () => RangeSet.empty, update(v, tr) { if (tr.docChanged) v = v.map(tr.changes); for (const e of tr.effects) if (e.is(setHeat)) { const sum = [...e.value.values()].reduce((a, b) => a + b, 0); const r: any[] = []; for (const [l, n] of [...e.value].sort((a, b) => a[0] - b[0])) if (l <= tr.state.doc.lines && n / sum >= .01) r.push(new Hot(Math.round(100 * n / sum) + '%').range(tr.state.doc.line(l).from)); v = RangeSet.of(r) } return v } });
const nowLine = StateField.define({ create: () => Decoration.none, update(v, tr) { v = v.map(tr.changes); for (const e of tr.effects) if (e.is(setNow)) v = e.value && e.value.line >= 1 && e.value.line <= tr.state.doc.lines ? Decoration.set([Decoration.line({ class: e.value.bad ? 'cm-bad' : 'cm-now' }).range(tr.state.doc.line(e.value.line).from)]) : Decoration.none; return v }, provide: f => EditorView.decorations.from(f) });
const look = [EditorView.theme({ '&': { color: '#e3ece6', backgroundColor: 'transparent' }, '.cm-content': { caretColor: '#ffc46b', padding: '12px 0' }, '.cm-cursor': { borderLeftColor: '#ffc46b', borderLeftWidth: '2px' }, '.cm-gutters': { backgroundColor: 'transparent', color: '#7f9fab', border: 'none' }, '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#ffffff0b' }, '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: '#3f6f8f !important' }, '.cm-matchingBracket': { backgroundColor: '#ffc46b33 !important', outline: 'none' }, '.cm-tooltip': { backgroundColor: '#10243a', border: '1px solid #35566d' }, '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#35566d' } }, { dark: true }),
  syntaxHighlighting(HighlightStyle.define([{ tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword], color: '#ff9d7d' }, { tag: [t.string, t.special(t.string)], color: '#bfe3a3' }, { tag: [t.number, t.bool, t.null], color: '#ffc46b' }, { tag: t.comment, color: '#90aeb8', fontStyle: 'italic' }, { tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName))], color: '#8fd3ff' }, { tag: [t.operator, t.punctuation], color: '#b9cdd1' }, { tag: [t.propertyName], color: '#d6e6da' }]))];
const complete = python().language.data.of({ autocomplete: (c: any) => { const w = c.matchBefore(/\w+/); if (!w) return null; return { from: w.from, options: byId(S.night)!.calls.map(x => ({ label: x[0].split('(')[0], type: 'function', detail: x[1], info: x[2] })), validFor: /^\w*$/ } } });
const lock = new Compartment();
const page = (doc: string, main: boolean) => EditorState.create({ doc, extensions: [main ? [heat, gutter({ class: 'cm-hot', markers: v => v.state.field(heat), initialSpacer: () => new Hot('100%') })] : [], basicSetup, python(), complete, look, nowLine, indentUnit.of('    '), Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { toggle(); return true } }])), keymap.of([indentWithTab]), lock.of([]), EditorView.updateListener.of(u => { if (!u.docChanged) return; if (main) S.code[S.night] = u.state.doc.toString(); else S.lib = u.state.doc.toString(); save() })] });
const main = new EditorView({ parent: $('editor'), state: page('', true) }), lib = new EditorView({ parent: $('libeditor'), state: page('', false) });
/** A whole new page, with its own undo history, so Ctrl+Z can never bring back the code of another night. */
const put = (e: EditorView, s: string) => e.setState(page(s, e === main));
const mark = (e: EditorView, v: { line: number; bad: boolean } | null, go = false) => { e.dispatch({ effects: setNow.of(v) }); if (go && v && v.line <= e.state.doc.lines) e.dispatch({ effects: EditorView.scrollIntoView(e.state.doc.line(v.line).from, { y: 'center' }) }) };

// ---------- world ----------
const valley = new Valley($<HTMLCanvasElement>('scene')); const fitView = () => { const wide = innerWidth > 860; valley.setShift(wide ? $('desk').offsetWidth / 2 : 0, wide ? 0 : innerHeight * .37) }; fitView(); addEventListener('resize', fitView);
const board = new Board($('board'));
const worker = new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' });
let state: 'idle' | 'run' | 'pause' = 'idle', rebuild = false, waveNow = 0, need = 0;
const SPEED = [0, 1, 4, 16, 64, 256, 1024, 8192];
const n = () => byId(S.night)!;

function say(html: string, info = false, acts: Do[] = []) { const m = $('msg'); m.hidden = false; m.className = info ? 'info' : ''; m.innerHTML = html; if (!acts.length) return; const d = document.createElement('div'); d.className = 'row'; for (const [l, f] of acts) { const b = document.createElement('button'); b.textContent = l; b.onclick = f; d.append(b) } m.append(d) }
const TABS: Record<string, string> = { main: 'editor', lib: 'libeditor', guide: 'guide', notebook: 'notebook' };
function tab(k: string) { document.querySelectorAll<HTMLElement>('#tabs button').forEach(b => { const on = b.dataset.tab === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1 }); for (const t in TABS) $(TABS[t]).hidden = t !== k; if (k === 'notebook') notebook() }
/** One lit, dark or flickering window. */
function pane(x: Night, k: number, go: () => void) {
  const i = x.id, b = document.createElement('button'), w = S.won[i], u = rec.isOpen(S, i), d = due(i); b.type = 'button'; b.textContent = String(k + 1); b.disabled = !u; b.className = 'win' + (w ? ' won' : '') + (d ? ' due' : '');
  b.title = !u ? 'Still dark' : x.title + (d ? ' (flickering: rebuild it from memory)' : w ? '' : ' (not lit yet)'); b.setAttribute('aria-label', `Night ${k + 1}: ${b.title}`); if (i === S.night) b.setAttribute('aria-current', 'true'); b.onclick = go; return b;
}
/** Goes to a night and shows its brief. The night you are already on keeps running. */
const visit = (i: string) => { if (i !== S.night) open(i); brief() };
function ui() {
  $('run').textContent = state === 'idle' ? 'Run' : state === 'run' ? 'Pause' : 'Continue'; $<HTMLButtonElement>('stop').disabled = state === 'idle'; for (const e of [main, lib]) e.dispatch({ effects: lock.reconfigure(state === 'idle' ? [] : EditorState.readOnly.of(true)) });
  const a = act(), had = [...$('nights').children].indexOf(document.activeElement!); $('nights').replaceChildren(...a.nights.map((x, k) => pane(x, k, () => visit(x.id)))); $('nights').style.setProperty('--n', String(a.nights.length)); ($('nights').children[had] as HTMLElement)?.focus();
  const flick = NIGHTS.filter(x => due(x.id)).length; $('atlasbtn').innerHTML = `<span>${esc(a.title)}</span>${flick ? '<i></i>' : ''}`; $('atlasbtn').title = 'Open the atlas' + (flick ? `. ${flick} ${flick > 1 ? 'windows are' : 'window is'} flickering` : ''); $('atlasbtn').setAttribute('aria-label', `${a.title}. ${$('atlasbtn').title}`);
  const h = S.hints[S.night] || 0; $('hint').textContent = h ? `Hint (${h} of ${n().hints.length})` : 'Hint'; valley.setProgress(Math.round(40 * a.nights.filter(x => S.won[x.id]).length / a.nights.length)); speedUi();
}
function open(i: string) {
  stop(); S.night = i; rebuild = i in S.kept; const x = n(); put(main, S.code[i] ?? x.start); put(lib, S.lib); $('msg').hidden = true; $('out').textContent = ''; $('status').hidden = true; clearTimeout(letterAt); tab('main'); valley.dark(); valley.setStorm(x.storm ?? 0); valley.relayMode = x.place === 'ridge'; valley.setPlace(x.place ?? 'office'); board.show([]);
  $('guide').innerHTML = `<h3>What you can call tonight</h3><table>${x.calls.map(c => `<tr><td><code>${esc(c[0])}</code></td><td>${esc(c[1])}</td><td>${esc(c[2])}</td></tr>`).join('')}</table><h3>What costs time</h3><p>Time is counted in ticks. Thinking is free: variables, maths, comparisons and calling your own functions cost nothing.</p><table><tr><td>Read, write, append or pop one item in a list, dict, set or deque</td><td>1 tick</td></tr><tr><td>Walk through a list, or <code>x in some_list</code></td><td>1 tick an item</td></tr><tr><td><code>x in some_dict</code></td><td>1 tick</td></tr><tr><td>Insert or remove in the middle of a list</td><td>1 tick, plus 1 for every 32 items that move</td></tr><tr><td>Sort n items</td><td>n × log₂ n ticks</td></tr></table><h3>The language</h3><p>It is real Python for everything you need here: classes, generators, comprehensions, f-strings, try and except, collections, bisect, math, random${x.noHeap ? '' : ', heapq'}. If something is missing, the game says so. It never quietly does something different.</p><h3>Keys</h3><p>Ctrl+Enter runs and pauses. To leave the code with the keyboard, press Escape and then Tab. Drag the valley to look around.</p>`;
  if (rebuild) offer(); ui(); save();
}
/** After the whole save changed: go to its night, or the first one if that night is not open. */
const land = () => open(byId(S.night) && rec.isOpen(S, S.night) ? S.night : NIGHTS[0].id);
function giveUp() { const i = S.night; if (!(i in S.kept)) return; if (state !== 'idle') stop(); put(main, S.code[i] = S.kept[i]); delete S.kept[i]; rebuild = false; save(); $('msg').hidden = true; tab('main'); main.focus() }
const offer = () => say('You are rebuilding this night from memory. Your old code is safe.', true, [['Give up and bring it back', giveUp]]);
function fromMemory() { const i = S.night; stop(); S.kept[i] = S.code[i] ?? n().start; rebuild = true; put(main, S.code[i] = '# From memory. No peeking.\n'); save(); tab('main'); offer(); main.focus() }
function brief() {
  const x = n(), i = S.night, w = S.won[i], d = due(i) && !rebuild; S.read[i] = true; save();
  show(`<h1>${esc(x.title)}</h1>${x.brief.map(p => `<p>${curl(p)}</p>`).join('')}<div class="plain note"><p><b>${esc(x.job)}.</b> Your code must survive three waves:</p><ol class="waves">${x.sizes.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${w ? `<p>Your best: ${fmt(w.best)} ${unit(x)} (${medal(i, w.best)}). The house record is ${fmt(x.par)}.</p>${graph(x)}` : ''}${d ? '<p><b>This window is flickering.</b> It has been a while. Can you rebuild it from an empty page?</p>' : ''}</div>`,
    [d ? ['Rebuild from an empty page', fromMemory] : [state === 'idle' ? 'Open the office' : 'Back to the office', () => main.focus()], ...(d ? [['Not now', () => main.focus()] as Do] : []), ...(w && !d && isLast(x) ? [['Write the next letter', ending] as Do] : []), ...(rebuild ? [['Give up and bring my old code back', giveUp] as Do] : [])]);
}
function show(html: string, acts: Do[]) { const d = $<HTMLDialogElement>('letter'); $('body').innerHTML = html; $('acts').innerHTML = ''; acts.forEach(([l, f], i) => { const b = document.createElement('button'); b.textContent = l; if (i) b.className = 'quiet'; b.onclick = () => { snd.wake(); d.close(); f() }; $('acts').append(b) }); if (!d.open) d.showModal(); d.scrollTop = 0; ($('acts').firstChild as HTMLElement)?.focus({ preventScroll: true }) }
// A dialog gives focus back to the button that opened it. If that button was redrawn meanwhile, the current night's window takes it.
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => { if (document.activeElement === document.body && !document.querySelector('dialog[open]')) document.querySelector<HTMLElement>('#nights [aria-current]')?.focus() }));
const unit = (x: Night) => esc(x.unit || 'ticks of work'), graph = (x: Night) => { const w = S.won[x.id]; return w ? rec.chart(w.runs, w.best, x.par, unit(x)) : '' };
const cardHtml = (x: Night) => `<p>${esc(x.card.plain)}</p><button class="see" data-see="${x.id}">Watch it work</button><p><b>At work.</b> ${esc(x.card.work)}</p><p><b>Say it aloud.</b> ${esc(x.card.say)}</p>${x.card.twist ? `<p><b>Harder.</b> ${esc(x.card.twist)}</p>` : ''}<p><b>Take it outside.</b> ${esc(x.card.practise)}</p>`;
const foundHtml = (x: Night) => x.found.map(p => `<p class="${p.includes('"') ? 'hand' : ''}">${curl(p)}</p>`).join('');
const medal = (i: string, b: number) => { const p = byId(i)!.par; return b < p * .985 ? 'better than the house' : b <= p * 1.08 ? 'gold' : b <= p * 1.4 ? 'silver' : 'bronze' };

// ---------- running ----------
/** What a lost run left behind: enough to tell the player again, and to play the lost wave once more. */
type Loss = { r: Result; wave: number; seed: number; hidden: boolean; code: string; lib: string; top: [number, number] | null };
let again: { l: Loss; same: boolean; at: number; hit: boolean } | null = null, runId = 0, letterAt = 0, sent = { code: '', lib: '' };
function launch(job: { code: string; lib: string; wave: number; seed?: number; at?: number }) { snd.wake(); mark(main, null); mark(lib, null); $('out').textContent = ''; valley.dark(); state = 'run'; ui(); worker.postMessage({ t: 'run', job: { ...job, id: ++runId, night: S.night } }) }
function go() { $('msg').hidden = true; sent = { code: main.state.doc.toString(), lib: lib.state.doc.toString() }; launch({ ...sent, wave: 0 }) }
function stop() { worker.postMessage({ t: 'stop' }); state = 'idle'; again = null; mark(main, null); ui() }
function toggle() { if (state === 'idle') go(); else { state = state === 'run' ? 'pause' : 'run'; worker.postMessage({ t: 'pause', v: state === 'pause' }); ui() } }
/** The player is typing in the notebook: do not pull it away. */
const writing = () => $('notebook').contains(document.activeElement);
const crashed = (r: Result) => r.why.includes(':');
function lose(r: Result, wave: number, seed: number, hidden = false) {
  state = 'idle'; const src = sent.code + sent.lib; if (S.tried[S.night] !== src) { S.tried[S.night] = src; S.fails[S.night] = (S.fails[S.night] || 0) + 1 } save(); ui(); snd.fail(); tell({ r, wave, seed, hidden, ...sent, top: hidden ? null : hot[0] ?? null });
}
function tell(l: Loss) {
  const { r, hidden, top } = l, x = n(), where = r.line ? ` on line ${r.line}${r.file === 'lib' ? ' of lib.py' : ''}` : '', acts: Do[] = []; let h = '';
  if (crashed(r)) h = `<b>Your program stopped${where}.</b> ${esc(r.why)}`;
  else if (r.why === 'stuck') h = '<b>Your program is going round in circles.</b> It ran four million steps without anything happening in the valley.';
  else if (r.why === 'ended') h = `<b>Your program finished too early.</b> ${fmt(r.total - r.good - r.late - r.lost)} of ${fmt(r.total)} were not dealt with yet.`;
  else if (r.extra) h = `<b>That is not good enough tonight.</b> ${esc(r.extra)}.`;
  else h = `<b>${r.why === 'dawn' ? 'Dawn came first.' : 'Too many went wrong.'}</b> ${fmt(r.good)} of ${fmt(r.total)} made it. You needed ${fmt(r.need)}.${r.late ? ` ${fmt(r.late)} were late.` : ''}${r.lost ? ` ${fmt(r.lost)} were lost.` : ''}`;
  if (r.first && !crashed(r)) h += `<br>${r.first.line ? `It started on line ${r.first.line}` : 'The first thing that went wrong'}: ${esc(r.first.why)}.`;
  if (hidden) h = `You got through tonight's post. But the game also tried your code on other nights, and one of them broke it.<br>${h}`; if (top && !crashed(r) && r.why !== 'stuck' && top[1] > .3) h += `<br>Line ${top[0]} used ${Math.round(top[1] * 100)}% of the time.`;
  const bad = crashed(r) ? { file: r.file, line: r.line } : { file: 'main', line: r.first?.line ?? 0 }; if (bad.line && (bad.file === 'main' || bad.file === 'lib')) acts.push([`Go to line ${bad.line}`, () => jump(bad.file, bad.line)]);
  if (!r.why.startsWith('SyntaxError')) acts.push(['Watch it again slowly', () => replay(l)]); say(h, false, acts);
  if (r.line) { if (r.file === 'lib' || r.file === 'main') { if (!writing()) tab(r.file); mark(r.file === 'lib' ? lib : main, { line: r.line, bad: true }, true) } } else mark(main, null);
}
/** Marks a line, puts the cursor on it and gives the editor the keyboard. */
function jump(file: string, line: number) { const e = file === 'lib' ? lib : main; line = Math.min(line, e.state.doc.lines); tab(file); mark(e, { line, bad: true }, true); e.dispatch({ selection: { anchor: e.state.doc.line(line).from } }); e.focus() }
/** Plays the lost wave again with the code that lost it, slowly, from just before it went wrong. */
function replay(l: Loss) {
  if (state !== 'idle') return; const same = main.state.doc.toString() === l.code && lib.state.doc.toString() === l.lib, at = crashed(l.r) ? l.r.now : l.r.first?.at ?? l.r.now; again = { l, same, at, hit: false }; tab('main');
  $<HTMLInputElement>('speed').value = '0'; setSpeed(); say(`Watching again, slowly, from just before it went wrong. ${same ? '' : 'This is your code as it was then, not as it is now. '}Press Stop when you have seen enough.`, true); launch({ code: l.code, lib: l.lib, wave: l.wave, seed: l.seed, at }); $('run').focus();
}
function won(busy: number) {
  state = 'idle'; const i = S.night, x = n(), old = S.won[i], first = !old, best = Math.min(busy, old?.best ?? Infinity), reps = (old?.reps ?? 0) + (rebuild ? 1 : 0); S.won[i] = { best, at: Date.now(), next: rebuild || first ? Date.now() + DAY * [3, 7, 20, 60][Math.min(3, reps)] : old!.next, reps, runs: [...(old?.runs ?? []), busy].slice(-30), code: sent.code }; const was = rebuild; rebuild = false; delete S.kept[i]; save(); ui(); if (!$('notebook').hidden && !writing()) notebook(); snd.win(); valley.celebrate(); valley.setStorm(0); mark(main, null);
  const score = `<p>${fmt(busy)} ${unit(x)}: <b>${medal(i, busy)}</b>. ${old && busy < old.best ? `Your old best was ${fmt(old.best)}.` : old && !was ? `Your best is ${fmt(best)}.` : ''} The house record is ${fmt(x.par)}.</p>${graph(x)}`;
  const last = isLast(x), after = NIGHTS[NIGHTS.indexOf(x) + 1], fix = was ? tonight()[0] : undefined, stay: Do = ['Stay and make it faster', () => main.focus()];
  const next: Do[] = fix ? [['Go to the next repair', () => visit(fix)], stay] : last ? [['Write the next letter', ending], stay] : after ? [['Go to the next night', () => visit(after.id)], stay] : [['Look at the valley', () => { }], stay];
  letterAt = window.setTimeout(() => show(`<h1>${was ? 'The window burns steady again' : last ? 'It holds' : x.boss ? esc(x.title) + ' is over' : 'The valley is brighter'}</h1>${first ? foundHtml(x) : ''}<div class="plain ${first ? 'note' : ''}">${score}<h3>What you just built: ${esc(x.card.name)}</h3>${cardHtml(x)}</div>`, next), 2300);
}
const isLast = (x: Night) => x.id === 'the-answer';
/** The very end: the player writes one letter, and it goes out. */
function ending() {
  show(`<h1>The next letter</h1><p>The page is empty. Write to whoever you like.</p><textarea id="mine" rows="6" maxlength="4000" aria-label="Your letter">${esc(S.letter)}</textarea>`, [['Post it', posted], ['Not tonight', () => main.focus()]]);
  const t = $<HTMLTextAreaElement>('mine'); t.oninput = () => { S.letter = t.value; save() }; t.focus();
}
function posted() {
  const lit = NIGHTS.filter(x => S.won[x.id]).length, dark = NIGHTS.length - lit, redone = Object.values(S.won).reduce((a, w) => a + w.reps, 0); snd.win(); valley.celebrate();
  show(`<h1>Night post</h1><p>${S.letter.trim() ? 'Your letter goes' : 'An envelope with nothing in it goes'} out into the dark. Lamp after lamp, someone passes it on.</p><p>${dark ? `You have lit ${lit} windows. ${dark} ${dark > 1 ? 'are' : 'is'} still dark, and will wait for you.` : `You have lit all ${lit} windows. There is no dark one left on the map.`}${redone ? ` You rebuilt ${redone === 1 ? 'one' : fmt(redone)} from memory.` : ''}</p><p>In the morning the tray is empty. By evening it will not be. Thank you for keeping the office open.</p>`, [['Look at the atlas', atlas], ['Stay a while', () => main.focus()]]);
}

// ---------- atlas ----------
const meter = (n: number, of: number) => `<i class="meter" role="img" aria-label="${n} of ${of} done"><i style="width:${100 * n / of}%"></i></i>`;
/** One night in the list of what is done. An unfinished night never says which idea it teaches. */
const stand = (x: Night) => { const w = S.won[x.id]; return w ? `${esc(x.card.name)}, ${medal(x.id, w.best)}, ${new Date(w.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : S.fails[x.id] ? `Not yet. Tries so far: ${S.fails[x.id]}` : 'Not yet' };
let chosen: string[] = []; const tonight = () => chosen = rec.repairs(S, chosen);
function atlas() {
  const d = $<HTMLDialogElement>('atlas'), leave = (i: string) => () => { d.close(); visit(i) }, fix = tonight(), box = $('map'); box.innerHTML = '<header><h2 id="atlash">The atlas</h2><button class="quiet" id="atlasx">Close</button></header>'; $('atlasx').onclick = () => d.close();
  const all = NIGHTS.filter(x => S.won[x.id]), gold = all.filter(x => S.won[x.id].best <= x.par * 1.08).length, whole = ACTS.filter(a => a.nights.length && !rec.nextIn(S, a)).length, top = document.createElement('div'); top.className = 'sofar';
  top.innerHTML = `${meter(all.length, NIGHTS.length)}<p><b>${all.length} of ${NIGHTS.length}</b> nights done. <b>${gold}</b> gold or better. <b>${whole} of ${ACTS.filter(a => a.nights.length).length}</b> acts finished.</p><div class="row"><input id="want" type="search" placeholder="What do you want to learn? Try graphs, cache or agents" aria-label="Find an act by what it teaches"><button id="lucky">Surprise me</button></div><p id="wantnote" role="status"></p>`; box.append(top);
  $('lucky').onclick = () => { const open = ACTS.flatMap(a => rec.nextIn(S, a) ?? []), x = open[Math.floor(Math.random() * open.length)] ?? NIGHTS[Math.floor(Math.random() * NIGHTS.length)]; leave(x.id)() };
  $('want').oninput = () => { const q = $<HTMLInputElement>('want').value.toLowerCase().split(/\s+/).filter(Boolean), list = [...box.querySelectorAll<HTMLElement>('section[data-words]')]; for (const s of list) s.hidden = !q.every(w => s.dataset.words!.includes(' ' + w)); $('wantnote').textContent = list.every(s => s.hidden) ? 'No act teaches that. Try another word.' : '' };
  if (fix.length) {
    const s = document.createElement('section'); s.className = 'repairs'; s.innerHTML = "<h3>Tonight's repairs</h3><p>These windows are flickering. Rebuild them from memory, in this order.</p><ol></ol>";
    for (const i of fix) { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = byId(i)!.title; b.onclick = leave(i); li.append(b); s.lastElementChild!.append(li) } box.append(s);
  }
  for (const a of ACTS) {
    if (!a.nights.length) continue; const s = document.createElement('section'), lit = a.nights.filter(x => S.won[x.id]).length, flick = a.nights.filter(x => due(x.id)).length, next = rec.nextIn(S, a); s.className = a === act() ? 'here' : ''; s.dataset.words = ' ' + [a.title, TOPICS[a.key], ...a.nights.flatMap(x => [x.title, x.card.name])].join(' ').toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, ' ');
    s.innerHTML = `<div><h3>${esc(a.title)}${a === act() ? ' <small>You are here</small>' : ''}</h3><p class="topic">${esc(TOPICS[a.key] ?? '')}</p><p>${esc(a.line)}</p></div><div class="wins"></div><div class="prog">${meter(lit, a.nights.length)}<span>${lit} of ${a.nights.length} done${flick ? `, ${flick} to repair` : ''}</span></div><details><summary>What is done</summary><ul>${a.nights.map(x => `<li class="${S.won[x.id] ? 'done' : ''}"><b>${esc(x.title)}</b> <span>${stand(x)}</span></li>`).join('')}</ul></details>`;
    s.querySelector('.wins')!.append(...a.nights.map((x, k) => pane(x, k, leave(x.id)))); if (next) { const b = document.createElement('button'); b.textContent = lit ? 'Carry on' : 'Start'; b.setAttribute('aria-label', `${b.textContent}: ${a.title}`); b.onclick = leave(next.id); s.querySelector('.prog')!.append(b) } box.append(s);
  }
  const w = document.createElement('section'); w.innerHTML = '<div><h3>The workshop</h3><p>155 small jobs with real tools, in your own editor: HFT in C++, embedded C, Go, TypeScript, Rust, C++, Python, the machine, SQL and DevOps</p></div><p class="prog">On your computer, in the folder of the game: <code>npm run workshop</code></p>'; box.append(w);
  if (!d.open) d.showModal(); d.scrollTop = 0; box.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
}

// ---------- notebook ----------
/** Cards of the nights won so far. A night being rebuilt keeps its card back until it is done. */
function notebook() {
  const box = $('cards'), wide = new Set([...box.querySelectorAll<HTMLElement>('details[open]')].map(d => d.dataset.id)); box.innerHTML = '';
  for (const a of ACTS) {
    const got = a.nights.filter(x => S.won[x.id]); if (!got.length) continue; const s = document.createElement('section'); s.innerHTML = `<h3>${esc(a.title)}</h3>`; box.append(s);
    for (const x of got) {
      const d = document.createElement('details'); d.dataset.id = x.id; d.open = wide.has(x.id); s.append(d);
      if (x.id in S.kept) { d.innerHTML = `<summary>${esc(x.title)}</summary><p>You are rebuilding this one from memory. Its card comes back when the window burns steady.</p>`; continue }
      d.innerHTML = `<summary>${esc(x.title)} <span>${esc(x.card.name)}</span></summary>${cardHtml(x)}<label>In your own words, two lines<textarea rows="3" maxlength="1000" placeholder="What is the idea, and when would you not use it?"></textarea></label><div class="found">${foundHtml(x)}</div>`;
      const t = d.querySelector('textarea')!; t.value = S.words[x.id] ?? ''; t.oninput = () => { S.words[x.id] = t.value; save() };
    }
  }
  if (S.letter.trim()) { const s = document.createElement('section'); s.innerHTML = `<details data-id="letter"${wide.has('letter') ? ' open' : ''}><summary>The letter you wrote</summary><p class="mine">${esc(S.letter)}</p></details>`; box.append(s) }
  search();
}
function search() {
  const words = $<HTMLInputElement>('find').value.toLowerCase().split(/\s+/).filter(Boolean); let hits = 0;
  for (const s of $('cards').children) { let any = false; for (const d of s.querySelectorAll('details')) { const text = (d.textContent + ' ' + (d.querySelector('textarea')?.value ?? '')).toLowerCase(), ok = words.every(w => text.includes(w)); d.hidden = !ok; if (ok) { any = true; hits++ } } (s as HTMLElement).hidden = !any }
  $('findnote').textContent = !$('cards').children.length ? 'Your notebook is empty. Every night you win leaves a card here.' : !hits ? 'Nothing in your notebook matches that.' : words.length ? `${hits} ${hits > 1 ? 'cards match' : 'card matches'}` : '';
}

document.addEventListener('click', e => { const i = (e.target as HTMLElement).dataset?.see; if (i) see(byId(i)!, S.won[i]?.code ?? S.code[i] ?? '', S.lib) });

// ---------- the worker ----------
let hot: [number, number][] = [];
const heatOf = (h: [number, number][]) => { const sum = h.reduce((a, b) => a + b[1], 0) || 1; hot = h.map(([l, v]) => [l, v / sum] as [number, number]).sort((a, b) => b[1] - a[1]); main.dispatch({ effects: setHeat.of(new Map(h)) }) };
let lineAt = 0;
worker.onmessage = ({ data: m }) => {
  if (state === 'idle' || m.id !== runId) return;
  if (m.t === 'syntax') { state = 'idle'; ui(); say(`<b>I cannot read line ${m.line}.</b> ${esc(m.msg)}`); tab('main'); mark(main, { line: m.line, bad: true }, true) }
  else if (m.t === 'wave') { const x = n(); waveNow = m.wave; need = m.need; $('status').hidden = false; $('wtitle').textContent = ['Dusk', 'Midnight', x.boss ? 'The eye of the storm' : 'The rush'][m.wave] + (again ? ', slowly' : ''); $('wsize').textContent = x.sizes[m.wave]; $('fneed').style.left = `calc(${100 * need / m.total}% - 2px)`; $('deskbox').hidden = !m.desk; const wd = x.words ?? ['On time', 'Late or lost', m.sys ? 'Still to come' : 'In the tray']; $('goodL').textContent = wd[0]; $('lateL').textContent = wd[1]; $('trayL').textContent = wd[2]; valley.dark(); if (m.wave && !again) snd.wave() }
  else if (m.t === 'frame') {
    const bad = m.late + m.lost; $('fgood').style.width = 100 * m.good / m.total + '%'; $('flate').style.width = 100 * bad / m.total + '%'; $('sgood').textContent = fmt(m.good); $('slate').textContent = fmt(m.bad); $('stray').textContent = fmt(m.third); if (m.desk !== undefined) $('sdesk').textContent = fmt(m.desk); ($('clock').firstElementChild as HTMLElement).style.width = Math.min(100, 100 * m.now / m.dawn) + '%';
    valley.pileTo = m.tray; if (m.panels) board.show(m.panels); if (n().boss) valley.setStorm(Math.max(.12, 1 - .88 * m.good / m.total * (waveNow + 1) / 3)); for (const e of m.ev) { valley.event(e); if (e.k === 'send' || e.k === 'pay') e.late ? snd.bad() : snd.home(e.road ?? 0); else if (e.k === 'strike') { snd.thunder() } else if (e.k === 'lost' || e.k === 'crash') snd.bad() }
    if (m.out.length) { const o = $('out'); o.append(m.out.join('\n') + '\n'); if (o.textContent!.length > 60000) o.textContent = o.textContent!.slice(-30000); o.scrollTop = 1e9 } if (m.heat && (!again || again.same)) heatOf(m.heat);
    if (again && !again.hit && again.l.r.first && !crashed(again.l.r) && m.now >= again.at) { again.hit = true; const f = again.l.r.first; say(`<b>Here it went wrong.</b> ${f.line ? `Line ${f.line}: ` : ''}${esc(f.why)}. It plays on until you press Stop.`, true) }
    const now = performance.now(); if (m.line && (!again || again.same) && now - lineAt > 70) { lineAt = now; mark(main, { line: m.line, bad: false }) }
  } else if (m.t === 'end') { if (again) { const l = again.l; again = null; state = 'idle'; ui(); tell(l); return } heatOf(m.heat); if (!m.res.ok) lose(m.res, m.wave, m.seed); else if (m.wave === 2) say('Checking your code against four other nights...', true) }
  else if (m.t === 'night') { $('msg').hidden = true; m.ok ? won(m.busy) : lose(m.res, 2, m.seed, true) }
};
worker.onerror = e => { state = 'idle'; again = null; ui(); say(`<b>The game itself broke, not your code.</b> ${esc(e.message)}`) };

// ---------- buttons ----------
$('run').onclick = toggle; $('stop').onclick = () => { const l = again?.l; stop(); if (l) tell(l); else $('msg').hidden = true; $('run').focus() };
const tabs = [...document.querySelectorAll<HTMLElement>('#tabs button')]; tabs.forEach((b, k) => { b.onclick = () => tab(b.dataset.tab!); b.onkeydown = e => { const to = { ArrowRight: k + 1, ArrowLeft: k - 1, Home: 0, End: -1 }[e.key]; if (to === undefined) return; e.preventDefault(); const t = tabs.at(to % tabs.length)!; tab(t.dataset.tab!); t.focus() } });
function speedUi() { const v = SPEED[+$<HTMLInputElement>('speed').value]; $('speedout').textContent = v ? v > 8000 ? 'Max' : v + '×' : again ? 'Slow' : 'Auto' }
function setSpeed() { speedUi(); worker.postMessage({ t: 'speed', v: SPEED[+$<HTMLInputElement>('speed').value] }) } $('speed').oninput = setSpeed;
let sure = 0; $('reset').onclick = () => { if (state !== 'idle') { say('Stop the run first, then reset.', true); return } if (Date.now() - sure > 4000) { sure = Date.now(); $('reset').textContent = 'Click again'; setTimeout(() => $('reset').textContent = 'Reset', 4000); return } sure = 0; $('reset').textContent = 'Reset'; main.dispatch({ changes: { from: 0, to: main.state.doc.length, insert: n().start }, effects: [setHeat.of(new Map()), setNow.of(null)] }) };
$('hint').onclick = () => { const i = S.night, h = n().hints, got = S.hints[i] || 0, may = Math.min(h.length, S.fails[i] || 0); const list = (k: number) => h.slice(0, k).map((x, j) => /\n/.test(x) ? `<code>${esc(x)}</code>` : esc(x)).join('\n\n'); if (got < may) { S.hints[i] = got + 1; save(); ui(); say(list(got + 1), true) } else say((got ? list(got) + '\n\n' : '') + (got < h.length ? (got ? 'The next hint opens after another honest try.' : 'Run your code first. The first hint opens after a try that fails.') : 'That is every hint. You have what you need.'), true) };
$('letterbtn').onclick = brief; $('atlasbtn').onclick = atlas; $('shopbtn').onclick = async () => { if (state === 'run') toggle(); (await import('./shop.ts')).shop(look) }; $('find').oninput = search;

// ---------- settings ----------
function prefs() {
  $('sound').textContent = S.muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', String(!S.muted)); snd.mute(S.muted); snd.volume(S.volume);
  document.documentElement.style.setProperty('--code', { small: '13px', medium: '15px', large: '18px' }[S.size]); for (const e of [main, lib]) e.requestMeasure();
  const v = Math.round(S.volume * 100); $<HTMLInputElement>('volume').value = String(v); $('volumeout').textContent = S.muted ? 'Sound is off' : v ? v + '%' : 'Silent'; document.querySelectorAll<HTMLInputElement>('[name=size]').forEach(r => r.checked = r.value === S.size);
}
$('setbtn').onclick = () => { prefs(); $<HTMLDialogElement>('settings').showModal() };
$('sound').onclick = () => { S.muted = !S.muted; save(); prefs() };
$('volume').oninput = e => { S.volume = +(e.target as HTMLInputElement).value / 100; S.muted = false; snd.wake(); save(); prefs(); snd.home(0) };
document.querySelectorAll<HTMLInputElement>('[name=size]').forEach(r => r.onchange = () => { S.size = r.value as rec.Size; save(); prefs() });
$('save').onclick = () => rec.backup(S); $('load').onclick = () => $('file').click();
$<HTMLInputElement>('file').onchange = async e => {
  const inp = e.target as HTMLInputElement, f = inp.files?.[0]; if (!f) return; let y: rec.Save; $<HTMLDialogElement>('settings').close(); try { y = rec.upgrade(JSON.parse(await f.text())) } catch { say('That file is not a Night Post backup. Nothing was changed.'); return } finally { inp.value = '' }
  if (!rec.setAside(store, JSON.stringify(S))) { say('There is no room to keep your present save, so nothing was changed. Take a backup first.', false, [['Back up', () => rec.backup(S)]]); return }
  S = y; prefs(); land(); say('Your backup is back. What was here before is kept in this browser.', true);
};
prefs(); land(); if (!S.read[S.night]) brief();
const seen: Do = ['Close', () => { $('notice').hidden = true }];
if (boot.broken) notice(`<b>Part of your save was damaged.</b> ${safe ? 'The old text is kept, exactly as it was.' : 'There was no room to keep a copy, so the game will not save over it. Download it first, then make room and reload.'}`, [['Download the old save', () => rec.download(boot.broken, 'night-post-damaged')], ...(safe ? [seen] : [])]);
if (import.meta.env.DEV) Object.assign(window, { game: { valley, main, lib } });
