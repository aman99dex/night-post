// The workshop page: small jobs with real tools. Your computer checks them through workshop/api.ts, which only exists when the game runs from its own folder.
import './shop.css';
import { EditorView, basicSetup } from 'codemirror'; import { EditorState, Prec, type Extension } from '@codemirror/state'; import { keymap } from '@codemirror/view'; import { StreamLanguage, indentUnit } from '@codemirror/language'; import { indentWithTab } from '@codemirror/commands'; import { python } from '@codemirror/lang-python';
import { c, cpp } from '@codemirror/legacy-modes/mode/clike'; import { rust } from '@codemirror/legacy-modes/mode/rust'; import { go } from '@codemirror/legacy-modes/mode/go'; import { typescript } from '@codemirror/legacy-modes/mode/javascript'; import { sqlite } from '@codemirror/legacy-modes/mode/sql'; import { shell } from '@codemirror/legacy-modes/mode/shell'; import { yaml } from '@codemirror/legacy-modes/mode/yaml'; import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile'; import { nginx } from '@codemirror/legacy-modes/mode/nginx';
import { md } from './md.ts';

type JobLine = { id: string; name: string; title: string; done: boolean };
type Track = { id: string; title: string; missing: string; jobs: JobLine[] };
type Job = { id: string; file: string; where: string; text: string; code: string; hints: string[]; done: boolean; answer: string; old?: string };
type Verdict = { ok: boolean; head: string; out: string; answer?: string };

const MODES: Record<string, any> = { c, cpp, rs: rust, go, ts: typescript, sql: sqlite, sh: shell, yml: yaml, Dockerfile: dockerFile, conf: nginx };
const language = (file: string): Extension => { const k = file.split('.').pop()!; return k === 'py' ? python() : MODES[k] ? StreamLanguage.define(MODES[k]) : [] };
const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const button = (text: string, go: () => void, quiet = true) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (quiet) b.className = 'quiet'; b.onclick = go; return b };

async function ask<T>(what: string, data?: object): Promise<T> {
  let r: Response;
  try { r = await fetch('api/workshop' + what, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }) } catch { throw new Error('Night Post is not running any more. Start it again, then try once more. Your code is still here.') }
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}

let look: Extension = [], editor: EditorView, tracks: Track[] = [], track: Track, job: Job | null = null, hint = 0, turn = 0, busy = false, dirty = false, timer = 0;

/** Every job is shown on the live site too, but only the game on your own computer can compile and run code. */
const HOW = `<h2>The workshop runs on your computer</h2><p>These 155 jobs use real compilers: C++, C, Rust, Go, TypeScript, Python, SQL and more. A website cannot start those, so this page works when Night Post runs from a folder on your computer.</p>
<ol><li>Install <a href="https://nodejs.org" target="_blank" rel="noopener">Node</a>, version 22.18 or newer.</li><li><a href="https://github.com/aman99dex/night-post/archive/refs/heads/main.zip">Download Night Post</a> and unpack it.</li><li>On Windows, open <b>Night Post.cmd</b>. On a Mac or Linux, open a terminal in the folder and run <code>npm install</code>, then <code>npm start</code>.</li></ol>
<p>The whole game opens in your browser with the workshop in it. To take your nights with you, use <b>Back up</b> here and <b>Restore</b> there. Both are in Settings.</p>`;

function verdict(kind: '' | 'good' | 'bad', head: string, out = '', acts: HTMLElement[] = []) {
  const v = el('sverdict'); v.className = kind; v.hidden = !head; v.replaceChildren();
  const h = document.createElement('b'); h.textContent = head; v.append(h);
  if (out) { const p = document.createElement('pre'); p.textContent = out; p.tabIndex = 0; v.append(p) }
  if (acts.length) { const d = document.createElement('div'); d.className = 'row'; d.append(...acts); v.append(d) }
}
const oops = (e: unknown) => verdict('bad', (e as Error).message);

function lists() {
  el('stracks').replaceChildren(...tracks.map(t => {
    const b = button('', () => void pick(t)), n = document.createElement('small'); b.append(t.title, n); n.textContent = `${t.jobs.filter(j => j.done).length} of ${t.jobs.length}`; b.setAttribute('aria-pressed', String(t === track)); return b;
  }));
  el('sjobs').replaceChildren(...track.jobs.map(j => {
    const b = button(j.title, () => void open(j.id)); b.classList.toggle('done', j.done); if (j.id === job?.id) b.setAttribute('aria-current', 'true'); if (j.done) b.setAttribute('aria-label', j.title + ', done'); return b;
  }));
  el('sjobs').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
}
async function pick(t: Track) {
  await flush(); track = t;
  if (t.missing) { job = null; lists(); el('swork').hidden = true; el('stext').innerHTML = `<h2>${t.title} needs one more tool</h2>` + md(`Install this first:\n\n${t.missing.split('; ').map(x => '- ' + x).join('\n')}\n\nThen close Night Post, with its black window, and start it again.`); return }
  await open((t.jobs.find(j => !j.done) ?? t.jobs[0]).id);
}
const page = (doc: string, file: string) => EditorState.create({ doc, extensions: [Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { void check(); return true } }, { key: 'Mod-s', preventDefault: true, run: () => { void check(); return true } }])), basicSetup, language(file), look, indentUnit.of(/\.(go)$/.test(file) ? '\t' : /\.(yml|ts|tf)$/.test(file) ? '  ' : '    '), keymap.of([indentWithTab]),
  EditorView.contentAttributes.of({ 'aria-label': 'Your code' }), EditorView.updateListener.of(u => { if (!u.docChanged) return; dirty = true; clearTimeout(timer); timer = window.setTimeout(() => void flush(), 700) })] });
/** Your code goes into its file soon after you stop typing. */
async function flush() {
  clearTimeout(timer); if (!dirty || !job) return; dirty = false;
  try { await ask('/save', { id: job.id, code: editor.state.doc.toString() }) } catch (e) { dirty = true; oops(e) }
}
function show(j: Job) {
  job = j; hint = 0; dirty = false; turn++; working(false); track.jobs.find(x => x.id === j.id)!.done = j.done;
  el('swork').hidden = false; el('stext').innerHTML = md(j.text); el('stext').scrollTop = 0; el('sfile').textContent = j.file; el('sfile').title = j.where; el('shint').textContent = 'Hint';
  editor.setState(page(j.code, j.file)); lists();
  if (j.old) verdict('', `Fresh start. Your old code is in ${j.old}, next to the new file.`); else if (j.done) verdict('good', 'You have done this one.', '', [other(j.answer)]); else verdict('', '');
}
async function open(id: string) {
  await flush(); if (dirty) return; if (busy) void stop(); const mine = ++turn;
  try { const j = await ask<Job>('/job?id=' + encodeURIComponent(id)); if (mine === turn) show(j) } catch (e) { oops(e) }
}
const other = (answer: string): HTMLElement => { const d = document.createElement('details'), s = document.createElement('summary'), p = document.createElement('pre'); s.textContent = 'Another way to write it'; p.textContent = answer; d.append(s, p); return d };
const working = (on: boolean) => { busy = on; el('scheck').textContent = on ? 'Stop' : 'Check' };
async function stop() { turn++; working(false); verdict('', 'Stopped.'); try { await ask('/stop', {}) } catch (e) { oops(e) } }
async function check() {
  if (!job) return; if (busy) return stop();
  const j = job, mine = ++turn; clearTimeout(timer); dirty = false; working(true); verdict('', 'Checking your code…');
  try {
    const r = await ask<Verdict>('/check', { id: j.id, code: editor.state.doc.toString() }); if (mine !== turn) return;
    if (!r.ok) return verdict('bad', r.head, r.out);
    track.jobs.find(x => x.id === j.id)!.done = j.done = true; const next = track.jobs.find(x => !x.done); lists();
    verdict('good', next ? 'It passes.' : `It passes. Every ${track.title} job is done.`, r.out, [...next ? [button('Next job', () => void open(next.id), false)] : [], other(r.answer!)]);
  } catch (e) { if (mine === turn) { dirty = true; oops(e) } } finally { if (mine === turn) working(false) }
}
function help() {
  if (!job) return; const h = job.hints; hint = Math.min(hint + 1, h.length); el('shint').textContent = hint < h.length ? `Hint (${hint} of ${h.length})` : 'Hints';
  const v = el('sverdict'); v.className = ''; v.hidden = false; v.innerHTML = h.slice(0, hint).map((x, i) => `<b>Hint ${i + 1} of ${h.length}</b>${md(x)}`).join(''); v.scrollTop = v.scrollHeight;
}
function again() {
  if (!job) return; const j = job;
  verdict('', 'Start this job again? Your code is kept in a file next to the new one.', '', [button('Start again', async () => { try { await flush(); show(await ask<Job>('/reset', { id: j.id })) } catch (e) { oops(e) } }, false), button('Keep my code', () => verdict('', ''))]);
}

function build() {
  const d = document.createElement('dialog'); d.id = 'shop'; d.setAttribute('aria-labelledby', 'shoph');
  d.innerHTML = `<header><h1 id="shoph">The workshop</h1><nav id="stracks" aria-label="Tracks"></nav><button id="sclose" class="quiet">Back to the valley</button></header><div id="sbody"><nav id="sjobs" aria-label="Jobs"></nav><article id="stext" tabindex="0"></article><section id="swork" aria-label="Your code" hidden><div id="sfile"></div><div id="sedit"></div><div id="sverdict" role="status" hidden></div><footer><button id="scheck">Check</button><span>Ctrl+Enter</span><button id="shint" class="quiet">Hint</button><button id="sreset" class="quiet">Start again</button></footer></section></div>`;
  document.body.append(d); editor = new EditorView({ parent: el('sedit') });
  el('sclose').onclick = () => d.close(); el('scheck').onclick = () => void check(); el('shint').onclick = help; el('sreset').onclick = again;
  d.addEventListener('close', () => void flush());
  // Escape closes a list of suggestions in the editor. It should not close the whole workshop with it.
  d.addEventListener('cancel', e => { if (el('sedit').contains(document.activeElement)) e.preventDefault() });
  // You may also edit the file in your own editor: coming back here shows what it holds now.
  addEventListener('focus', async () => { if (!d.open || !job || dirty || busy) return; const mine = turn, id = job.id; try { const j = await ask<Job>('/job?id=' + encodeURIComponent(id)); if (mine === turn && !dirty && j.code !== editor.state.doc.toString()) show(j) } catch { /* said at the next check */ } });
  addEventListener('beforeunload', e => { if (dirty) { void flush(); e.preventDefault() } });
  return d;
}
export async function shop(theme: Extension) {
  look = theme; const d = el<HTMLDialogElement>('shop') ?? build(); if (!d.open) d.showModal();
  if (!import.meta.env.DEV) { d.classList.add('away'); el('stext').innerHTML = HOW; return }
  if (job) return;
  el('stext').innerHTML = '<p>Looking for the tools on your computer…</p>';
  try { const r = await ask<{ last?: string; tracks: Track[] }>(''); tracks = r.tracks; await pick(tracks.find(t => t.id === r.last) ?? tracks.find(t => !t.missing) ?? tracks[0]); if (job) editor.focus() } catch (e) { el('stext').innerHTML = md((e as Error).message) }
}
