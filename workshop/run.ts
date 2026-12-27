// The workshop: small exercises in real tools. `npm run workshop`, see README.md next to this file.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

const HERE = import.meta.dirname, ROOT = path.dirname(HERE), WIN = process.platform === 'win32';
/** The player's own copies and progress. The variable is there so that tests stay out of them. */
const MINE = process.env.WORKSHOP_MINE || path.join(HERE, 'mine');
const COMPILE_SECONDS = 90, CHECK_SECONDS = 20, FLOOD = 2_000_000;

export type Track = { id: string; title: string; check: string; tools: string[] };
export type Exercise = { track: Track; name: string; id: string; dir: string; task: string; solution: string };
export type Result = { ok: boolean; head: string; out: string; stopped?: 'time' | 'flood' };

export const TRACKS: Track[] = [
  { id: 'rust', title: 'Rust', check: 'check.rs', tools: ['rustc'] },
  { id: 'cpp', title: 'C++', check: 'check.cpp', tools: ['g++'] },
  { id: 'python', title: 'Python', check: 'check.py', tools: ['python'] },
  { id: 'machine', title: 'The machine', check: 'check.py', tools: ['python'] },
  { id: 'sql', title: 'SQL', check: 'check.py', tools: ['python'] },
  { id: 'devops', title: 'DevOps', check: 'check.py', tools: ['python', 'bash'] },
  { id: 'hft', title: 'HFT in C++', check: 'check.cpp', tools: ['g++'] },
  { id: 'embedded', title: 'Embedded C', check: 'check.py', tools: ['python', 'gcc'] },
  { id: 'go', title: 'Go', check: 'check.py', tools: ['python', 'go'] },
  { id: 'ts', title: 'TypeScript', check: 'check.py', tools: ['python'] },
];

export function exercises(track: Track): Exercise[] {
  const base = path.join(HERE, track.id);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base).sort().flatMap(name => {
    const dir = path.join(base, name), id = `${track.id}/${name}`;
    if (!fs.statSync(dir).isDirectory()) return [];
    const task = fs.readdirSync(dir).find(f => f.startsWith('task.') && f !== 'task.md');
    // Half-written folders are left out here. test/workshop.test.ts complains about them.
    return task ? [{ track, name, id, dir, task, solution: path.join(ROOT, 'solutions', 'workshop', track.id, name) }] : [];
  });
}

// ---- tools ----

const PATHS = (process.env.PATH ?? '').split(path.delimiter);
/** On Windows plain `bash` may be the one of WSL. Git Bash lives next to git.exe. */
const gitBash = WIN && PATHS.filter(d => fs.existsSync(path.join(d, 'git.exe')))
  .flatMap(d => [path.join(d, '..', 'bin'), path.join(d, '..', '..', 'bin')])
  .find(d => fs.existsSync(path.join(d, 'bash.exe')));

const WANTED: Record<string, { try: string[]; says: RegExp; get: string }> = {
  rustc: { try: ['rustc'], says: /^rustc/, get: 'Rust: https://rustup.rs' },
  'g++': { try: ['g++'], says: /\S/, get: 'g++: on Windows "winget install BrechtSanders.WinLibs.POSIX.UCRT", on Ubuntu "sudo apt install g++"' },
  python: { try: ['python', 'python3', 'py'], says: /^Python 3/, get: 'Python 3: https://python.org' },
  gcc: { try: ['gcc'], says: /\S/, get: 'gcc: it comes with g++, see the C++ track' },
  go: { try: ['go'], says: /^go version/, get: 'Go: https://go.dev/dl' },
  bash: { try: WIN ? (gitBash ? [path.join(gitBash, 'bash.exe')] : []) : ['bash'], says: /bash/, get: 'bash: on Windows it comes with Git, https://git-scm.com' },
};
const found = new Map<string, string>();
/** The command for a tool, or '' when it is not on this computer. */
function tool(name: string): string {
  if (!found.has(name)) found.set(name, WANTED[name].try.find(cmd => {
    const r = spawnSync(cmd, [cmd === 'go' ? 'version' : '--version'], { encoding: 'utf8', windowsHide: true, timeout: 60_000 });
    return r.status === 0 && WANTED[name].says.test(r.stdout);
  }) ?? '');
  return found.get(name)!;
}
/** What to install before this track works, or ''. */
export const missing = (track: Track): string => track.tools.filter(t => !tool(t)).map(t => WANTED[t].get).join('; ');

// ---- running programs ----

const live = new Set<ChildProcess>(), temps = new Set<string>();

function killTree(child: ChildProcess) {
  if (!child.pid) return;
  if (WIN) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
  else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
}
/** The program has ended but something it started still holds its output open. Windows forgets the family tree, so ask for it by parent id and start time. */
function killOrphans(pid: number, since: Date) {
  if (WIN) spawnSync('powershell', ['-NoProfile', '-Command',
    `Get-CimInstance Win32_Process -Filter 'ParentProcessId=${pid}' | Where-Object { $_.CreationDate -ge [datetime]::Parse('${since.toISOString()}') } | ForEach-Object { taskkill /pid $_.ProcessId /T /F }`],
  { windowsHide: true });
}
function removeTemp(dir: string) {
  // A program that was just killed can hold its file for a moment. A leftover temp folder is not worth a crash.
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); temps.delete(dir); } catch { /* the system cleans it later */ }
}
export function stopAll() { for (const c of live) killTree(c); }

export type Ran = { code: number | null; signal: string | null; out: string; stopped?: 'time' | 'flood' };
export function run(cmd: string, args: string[], cwd: string, seconds: number, env: NodeJS.ProcessEnv = process.env): Promise<Ran> {
  return new Promise(done => {
    const since = new Date(Date.now() - 1000), parts: Buffer[] = [];
    let size = 0, stopped: Ran['stopped'], ended = false;
    const child = spawn(cmd, args, { cwd, env, windowsHide: true, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'] });
    live.add(child);
    const stop = (why: 'time' | 'flood') => { if (!stopped && child.exitCode === null) { stopped = why; killTree(child); } };
    const limit = setTimeout(stop, seconds * 1000, 'time');
    const finish = (code: number | null, signal: string | null, extra = '') => {
      if (ended) return;
      ended = true; clearTimeout(limit); live.delete(child);
      done({ code, signal, out: Buffer.concat(parts).toString('utf8') + extra, stopped });
    };
    const read = (b: Buffer) => { if (size < FLOOD) parts.push(b); if ((size += b.length) >= FLOOD) stop('flood'); };
    child.stdout.on('data', read); child.stderr.on('data', read);
    child.on('error', e => finish(1, null, String(e)));
    child.on('close', finish);
    child.on('exit', (code, signal) => {
      if (!WIN) killTree(child);
      setTimeout(() => {
        if (ended) return;
        killOrphans(child.pid!, since);
        child.stdout.destroy(); child.stderr.destroy(); finish(code, signal);
      }, 1000);
    });
  });
}

// ---- one check ----

/** First lines and last lines, long lines shortened. */
export function cut(text: string, head = 34, tail = 8): string {
  const lines = text.replaceAll('\r', '').trim().split('\n').map(l => l.length > 220 ? l.slice(0, 200) + ' ... (long line, cut)' : l);
  if (lines.length > head + tail + 1) lines.splice(head, lines.length - head - tail, `... ${lines.length - head - tail} more lines ...`);
  return lines.join('\n');
}
/** Compiler output as blocks that start with an error or a warning. Errors win. */
function complaints(out: string): string {
  const blocks = out.replaceAll('\r', '').split(/^(?=(?:error|warning)\b|\S+?:\d+:\d+: (?:fatal )?(?:error|warning):)/m);
  const errors = blocks.filter(b => /^(\S+: )?(fatal )?error\b/.test(b) && !/^error: aborting/.test(b));
  return (errors.length ? errors : blocks).join('').replace(/^For more information about .*$/gm, '').trim();
}
const rustReport = (out: string) => out.replaceAll('\r', '').replace(/\nfailures:\n(    .*\n)+/g, '\n').replace(/^failures:$/m, '')
  .replace(/^(running \d+ tests?|test .* \.\.\. ok|note: run with .*|test result: .*)$/gm, '').replace(/\n{3,}/g, '\n\n');

function crash(r: Ran): string {
  const at = r.signal ?? r.code;
  if (at === 'SIGSEGV' || at === 0xC0000005) return 'The program crashed: it touched memory that is not its own.';
  if (at === 0xC00000FD) return 'The program crashed: the stack is full. Does a function call itself forever?';
  if (at === 0xC0000094 || at === 'SIGFPE') return 'The program crashed: a whole number was divided by zero.';
  if (at === 'SIGABRT' || at === 0xC0000409) return 'The program gave up and stopped itself (abort).';
  return r.signal || r.code! > 255 ? `The program crashed (${r.signal ?? '0x' + r.code!.toString(16)}).` : '';
}

/** Check one answer file against an exercise, in a fresh temporary folder that is removed afterwards. */
export async function check(ex: Exercise, answer: string, seconds = CHECK_SECONDS): Promise<Result> {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'workshop-'));
  temps.add(dir);
  const env: NodeJS.ProcessEnv = { ...process.env, WORKSHOP_ROOT: ROOT, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1', NO_COLOR: '1',
    // git inside a check sees neither the player's settings nor a repository around the folder
    GIT_CONFIG_GLOBAL: path.join(dir, 'no-gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: path.dirname(dir) };
  for (const k in env) if (/^(GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|FORCE_COLOR|NODE_TEST_CONTEXT)$/i.test(k)) delete env[k];
  if (gitBash) for (const k in env) if (/^path$/i.test(k)) env[k] = gitBash + path.delimiter + env[k];
  // Messages talk about task.py, not about a temporary folder.
  const clean = (s: string) => s.replaceAll(dir + path.sep, '').replaceAll(dir, '.');
  try {
    fs.cpSync(ex.dir, dir, { recursive: true });
    fs.copyFileSync(answer, path.join(dir, ex.task));
    let warnings = '', cmd = tool('python'), args = [ex.track.check];
    if (ex.track.check !== 'check.py') {
      const rust = ex.track.check === 'check.rs', exe = path.join(dir, 'check-program.exe');
      const built = rust
        ? await run(tool('rustc'), ['--edition', '2024', '--test', 'check.rs', '-o', exe], dir, COMPILE_SECONDS, env)
        // static on Windows: Git Bash has an older libstdc++ first in the path
        : await run(tool('g++'), ['-std=c++23', '-O2', '-Wall', '-Wextra', '-fmax-errors=3', ...(WIN ? ['-static'] : ['-pthread']), 'check.cpp', '-o', exe], dir, COMPILE_SECONDS, env);
      const text = cut(complaints(clean(built.out)));
      if (built.stopped) return { ok: false, head: 'The compiler took too long and was stopped.', out: text, stopped: built.stopped };
      if (built.code !== 0) return { ok: false, head: 'It does not compile yet.', out: text };
      warnings = text; cmd = exe; args = rust ? ['--test-threads=1'] : [];
    }
    const r = await run(cmd, args, dir, seconds, env);
    let out = clean(r.out);
    if (ex.track.check === 'check.rs') out = rustReport(out);
    out = cut(out);
    if (warnings) out = (out + '\n\nThe compiler also warns:\n' + cut(warnings, 12, 0)).trim();
    if (r.stopped === 'time') return { ok: false, head: `Stopped after ${seconds} seconds. Is there a loop that never ends?`, out, stopped: 'time' };
    if (r.stopped === 'flood') return { ok: false, head: 'Stopped: it printed far too much. Is there a print in a loop that never ends?', out, stopped: 'flood' };
    if (r.code === 0) return { ok: true, head: 'It passes.', out };
    return { ok: false, head: crash(r) || 'Not yet.', out };
  } finally { removeTemp(dir); }
}

// ---- the player's side ----

type Progress = { last?: string; done: string[] };
const progressFile = path.join(MINE, 'progress.json');
export function readProgress(): Progress {
  try {
    const p = JSON.parse(fs.readFileSync(progressFile, 'utf8'));
    return { last: p.last, done: Array.isArray(p.done) ? p.done : [] };
  } catch { return { done: [] }; }
}
export function saveProgress(p: Progress) {
  fs.mkdirSync(MINE, { recursive: true });
  fs.writeFileSync(progressFile + '.new', JSON.stringify(p, null, 2));
  fs.renameSync(progressFile + '.new', progressFile);
}

const say = (s = '') => console.log(s);
const bold = (s: string) => styleText('bold', s), dim = (s: string) => styleText('dim', s);
const page = (md: string) => md.replaceAll('\r', '').trim().replace(/^#+ (.*)$/gm, (_, t) => bold(t));
export const mineOf = (ex: Exercise) => path.join(MINE, ex.track.id, ex.name, ex.task);
const shown = (file: string) => path.relative(process.cwd(), file).replaceAll('\\', '/');

/** Copy an exercise to the player's folder. Their own task file is never overwritten. */
export function lay(ex: Exercise) {
  const file = mineOf(ex);
  fs.cpSync(ex.dir, path.dirname(file), { recursive: true, filter: (_, to) => path.resolve(to) !== path.resolve(file) || !fs.existsSync(file) });
}
/** Start again from the original. Returns where the old code went. */
export function reset(ex: Exercise): string {
  const file = mineOf(ex), ext = path.extname(file);
  let n = 1, old = ''; // Go compiles every file of a folder, except names that begin with _
  if (fs.existsSync(file)) {
    do old = path.join(path.dirname(file), `${ext === '.go' ? '_' : ''}old-${n++}${ext}`); while (fs.existsSync(old));
    fs.renameSync(file, old);
  }
  lay(ex);
  // A copy can keep the date of the original. The watcher needs a new one.
  fs.utimesSync(file, new Date(), new Date());
  return old;
}

function listTracks(p: Progress) {
  say(bold('The workshop') + ', small jobs with real tools\n');
  for (const t of TRACKS) {
    const all = exercises(t), done = all.filter(e => p.done.includes(e.id)).length, gone = missing(t);
    say(`  ${t.id.padEnd(9)}${`${done} of ${all.length}`.padEnd(10)}${t.title}${gone ? dim(`  (skipped, needs ${gone})`) : ''}`);
  }
  say('\nPick one, for example: npm run workshop rust');
}

async function main(argv: string[]): Promise<number> {
  // PowerShell and npm both like to swallow `--once`, so the plain word works too.
  const isOnce = (a: string) => a === '--once' || a === 'once';
  const once = argv.some(isOnce) || !!process.env.npm_config_once;
  const [wanted, which] = argv.filter(a => !isOnce(a));
  const progress = readProgress(), track = TRACKS.find(t => t.id === (wanted ?? progress.last)?.toLowerCase());
  if (!track) {
    if (wanted) say(`There is no track called "${wanted}".\n`);
    listTracks(progress);
    return wanted || once ? 1 : 0;
  }
  const gone = missing(track);
  if (gone) {
    say(`The ${track.title} track is skipped, a tool is missing. Install ${gone}\nThen open a new terminal and try again.\n`);
    listTracks(progress);
    return 1;
  }
  const all = exercises(track), next = () => all.find(e => !progress.done.includes(e.id));
  const named = which && all.find(e => e.name === which || e.name.startsWith(which.padStart(2, '0') + '-'));
  if (which && !named) { say(`There is no exercise "${which}" in ${track.id}.\n`); listOne(); return 1; }
  progress.last = track.id;
  saveProgress(progress);

  function listOne(now?: Exercise) {
    say(bold(track!.title));
    for (const e of all) say(`  ${progress.done.includes(e.id) ? 'done' : '    '}  ${e.name}${e === now ? '  <- you are here' : ''}`);
    say(dim(`Open one again with: npm run workshop ${track!.id} ${all[0]?.name.slice(0, 2) ?? '00'}`));
  }
  function finished() {
    say(all.length ? `Every ${track!.title} exercise is done.\n` : `There are no ${track!.title} exercises yet.\n`);
    listTracks(progress);
  }
  function passed(ex: Exercise) {
    if (!progress.done.includes(ex.id)) { progress.done.push(ex.id); saveProgress(progress); }
    say(styleText('green', `Passed: ${ex.name}.`) + dim(` Another way to write it: ${shown(ex.solution)}`));
  }
  const show = (r: Result) => { say(r.ok ? '' : `\n${styleText('red', r.head)}`); if (r.out) say(r.out); };

  let ex = named || next();
  if (!ex) { finished(); return 0; }

  if (once) {
    lay(ex);
    say(`${ex.id}: checking ${shown(mineOf(ex))}`);
    const r = await check(ex, mineOf(ex));
    show(r);
    if (r.ok) passed(ex);
    return r.ok ? 0 : 1;
  }

  return new Promise(leave => {
    let turn = 0, hint = 0, over = false;
    const keys = '[h] hint  [l] list  [r] reset  [q] quit';

    function quit() {
      if (over) return;
      over = true; turn++;
      fs.unwatchFile(mineOf(ex!)); stopAll();
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
      process.stdin.destroy();
      leave(0);
    }
    function open(e: Exercise) {
      ex = e; hint = 0;
      lay(e);
      say(`\n${dim('-'.repeat(60))}\n${page(fs.readFileSync(path.join(e.dir, 'task.md'), 'utf8'))}\n`);
      say(`Your file: ${bold(shown(mineOf(e)))}\nEdit it and save. Every save is checked.`);
      fs.watchFile(mineOf(e), { interval: 300 }, (now, before) => {
        if (now.mtimeMs === before.mtimeMs) return;
        if (now.mtimeMs) void look(e); // 0: gone for a moment, as some editors do while saving
      });
      void look(e, true);
    }
    async function look(e: Exercise, first = false) {
      const mine = ++turn;
      stopAll(); // a save in the middle of a check starts a new one
      say(dim(`\nChecking ${e.task} ...`));
      let r: Result;
      try { r = await check(e, mineOf(e)); }
      catch (err) { r = { ok: false, head: 'The check could not start.', out: `${(err as Error).message}\nIf your file is gone, press r to get a fresh one.` }; }
      if (mine !== turn) return;
      show(r);
      if (!r.ok) return say('\n' + dim(keys));
      if (first && progress.done.includes(e.id)) return say(`This one is done already, and it still passes. Press r to start it again.\n\n${dim(keys)}`);
      passed(e);
      fs.unwatchFile(mineOf(e));
      const after = next();
      if (after) open(after); else { say(); finished(); quit(); }
    }
    function press(key: string) {
      if (key === 'q' || key === '\x03' || key === '\x04') quit();
      else if (key === 'l') { say(); listOne(ex); }
      else if (key === 'h') {
        const hints = fs.readFileSync(path.join(ex!.dir, 'hints.md'), 'utf8').split(/^---\s*$/m);
        if (hint >= hints.length) say("\nThat was the last hint. Read the task once more, then try the smallest change you can think of.");
        else say(`\n${bold(`Hint ${hint + 1} of ${hints.length}`)}\n${page(hints[hint++])}`);
      } else if (key === 'r') {
        const old = reset(ex!);
        hint = 0;
        say(`\nFresh start.${old ? ` Your old code is in ${shown(old)}` : ''}`); // the watcher sees the new file and checks it
      }
    }
    // Some terminals (old Git Bash) are no TTY for Node. There a letter and Enter works.
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.setEncoding('utf8').on('data', d => { for (const c of String(d).toLowerCase()) if (!over) press(c); }).on('end', quit);
    open(ex!);
  });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  process.on('exit', () => { stopAll(); for (const d of temps) removeTemp(d); });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(s, () => process.exit(1));
  process.exitCode = await main(process.argv.slice(2));
}
