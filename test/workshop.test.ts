// Every workshop exercise: the shipped task fails, the solution passes, the tempting wrong answers fail.
// One track: node --test --test-name-pattern="rust/" test/workshop.test.ts
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { TRACKS, check, cut, exercises, missing, run } from '../workshop/run.ts';

const ROOT = path.dirname(import.meta.dirname);
const dirs = (d: string) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort() : [];
const files = (d: string): string[] => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile() && !e.parentPath.includes('__pycache__')).map(e => path.join(e.parentPath, e.name)) : [];
/** Prose without code, where != and println! are fine. */
const prose = (md: string) => md.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');

describe('workshop files', () => {
  for (const track of TRACKS) {
    const here = path.join(ROOT, 'workshop', track.id), there = path.join(ROOT, 'solutions', 'workshop', track.id);
    for (const name of new Set([...dirs(here), ...dirs(there)])) it(`${track.id}/${name}: all files are there`, () => {
      const dir = path.join(here, name), answers = path.join(there, name);
      assert.match(name, /^\d\d-[a-z0-9-]+$/, 'a folder is called NN-name');
      assert.equal(dirs(here).filter(n => n.slice(0, 2) === name.slice(0, 2)).length, 1, 'two exercises with the same number, or a solution without an exercise');
      const tasks = fs.readdirSync(dir).filter(f => f.startsWith('task.') && f !== 'task.md');
      assert.equal(tasks.length, 1, `exactly one task.<ext> besides task.md, found: ${tasks}`);
      for (const f of ['task.md', 'hints.md', track.check]) assert.ok(fs.existsSync(path.join(dir, f)), `${f} is missing`);
      assert.ok(fs.existsSync(path.join(answers, tasks[0])), `solutions/workshop/${track.id}/${name}/${tasks[0]} is missing`);
      const wrong = fs.readdirSync(answers).filter(f => f !== tasks[0]);
      assert.ok(wrong.length, 'at least one wrong-a.<ext> is needed');
      for (const f of wrong) assert.ok(/^wrong-[a-z]\./.test(f) && path.extname(f) === path.extname(tasks[0]), `solutions hold only ${tasks[0]} and wrong-<letter>${path.extname(tasks[0])}, found ${f}`);

      const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8').replaceAll('\r', '');
      const hints = read('hints.md').split(/^---\s*$/m);
      assert.equal(hints.length, 3, 'hints.md has 3 steps with a line --- between them');
      assert.ok(hints.every(h => h.trim()), 'a hint is empty');
      assert.match(read('task.md'), /^# \S/, 'task.md starts with a title');
      assert.match(read('task.md'), /^## Why it matters at work$/m, 'task.md ends with "## Why it matters at work"');
      for (const f of ['task.md', 'hints.md']) assert.doesNotMatch(prose(read(f)), /[—!]/, `${f}: no em dashes and no exclamation marks`);
      for (const f of [...files(dir), ...files(answers)]) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\b(TODO|FIXME|XXX)\b/, `${path.relative(ROOT, f)} is not finished`);
    });
  }
});

describe('workshop answers', { concurrency: 4 }, () => {
  for (const track of TRACKS) {
    const all = exercises(track), gone = all.length ? missing(track) : '';
    const skip = gone ? `needs ${gone}` : false;
    for (const ex of all) {
      const refuse = async (file: string) => {
        const r = await check(ex, file);
        assert.ok(!r.ok, 'the check accepts it');
        assert.ok(!r.stopped, `the check must refuse it by itself, before the runner has to stop it. ${r.head}\n${r.out}`);
        assert.ok(r.out || r.head !== 'Not yet.', 'the check fails without a word about what is wrong');
        if (track.check === 'check.py') assert.doesNotMatch(r.out, /Traceback \(most recent/, `the check must explain what is wrong in plain lines:\n${r.out}`);
      };
      it(`${ex.id}: the shipped task fails`, { skip }, () => refuse(path.join(ex.dir, ex.task)));
      it(`${ex.id}: the solution passes`, { skip }, async () => {
        const r = await check(ex, path.join(ex.solution, ex.task));
        assert.ok(r.ok, `${r.head}\n${r.out}`);
        assert.doesNotMatch(r.out, /The compiler also warns/, r.out);
      });
      for (const f of fs.existsSync(ex.solution) ? fs.readdirSync(ex.solution).filter(f => f.startsWith('wrong-')) : [])
        it(`${ex.id}: ${f} fails`, { skip }, () => refuse(path.join(ex.solution, f)));
    }
  }
});

describe('workshop runner', { concurrency: 4 }, () => {
  let tmp = '';
  before(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workshop-test-')); });
  after(() => tmp && fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }));
  const node = (code: string, seconds: number) => run(process.execPath, ['-e', code], tmp, seconds);
  const gone = async (pid: number) => {
    for (let i = 0; i < 50; i++) {
      try { process.kill(pid, 0); } catch { return true; }
      await new Promise(r => setTimeout(r, 100));
    }
    return false;
  };
  // Node on Windows ends its children with itself. A detached one is as stubborn as a real one.
  const child = `const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit', detached: process.platform === 'win32' }); console.log(c.pid);`;

  it('a program that never ends is stopped, and so is what it started', async () => {
    const r = await node(child + 'setInterval(() => {}, 1000)', 2);
    assert.equal(r.stopped, 'time');
    assert.ok(await gone(parseInt(r.out)));
  });
  it('a program that ends but leaves something running does not hang the runner', async () => {
    const r = await node(child + 'setTimeout(() => process.exit(3), 300)', 15);
    assert.equal(r.code, 3);
    assert.equal(r.stopped, undefined);
    assert.ok(await gone(parseInt(r.out)));
  });
  it('a flood of output is cut', async () => {
    const r = await node(`const s = 'x'.repeat(5000) + '\\n'; (function go() { while (process.stdout.write(s)); process.stdout.once('drain', go); })()`, 15);
    assert.equal(r.stopped, 'flood');
    assert.ok(r.out.length < 3_000_000);
    const short = cut(r.out);
    assert.ok(short.split('\n').length < 50 && short.length < 12_000);
  });
  it('a program that is not there is an answer, not a crash', async () => {
    assert.equal((await run('no-such-program', [], tmp, 5)).code, 1);
  });

  /** The real thing, with its own folder for the player's files. */
  const start = (name: string, args: string[], noTools = false) => {
    const env: NodeJS.ProcessEnv = { ...process.env, WORKSHOP_MINE: path.join(tmp, name) };
    delete env.NODE_TEST_CONTEXT;
    if (noTools) for (const k in env) if (/^path$/i.test(k)) env[k] = tmp;
    const p = spawn(process.execPath, [path.join(ROOT, 'workshop', 'run.ts'), ...args], { cwd: ROOT, env, windowsHide: true });
    let text = '', from = 0;
    p.stdout.on('data', d => text += d); p.stderr.on('data', d => text += d);
    const ended = new Promise<number | null>(done => p.on('close', done));
    /** Wait until new output matches. */
    const see = async (re: RegExp) => {
      for (let i = 0; i < 300; i++) {
        const m = re.exec(text.slice(from));
        if (m) { from += m.index + m[0].length; return; }
        await new Promise(r => setTimeout(r, 100));
      }
      p.kill();
      assert.fail(`never saw ${re} in:\n${text}`);
    };
    return { p, ended, see, mine: path.join(tmp, name), text: () => text };
  };

  it('shows the tracks, and is friendly about a wrong name', async () => {
    const a = start('tracks', []);
    assert.equal(await a.ended, 0);
    for (const t of TRACKS) assert.match(a.text(), new RegExp(`${t.id} .*of \\d+`));
    const b = start('tracks', ['cobol']);
    assert.equal(await b.ended, 1);
    assert.match(b.text(), /no track called "cobol"/);
  });

  it('a missing tool is a friendly line', async () => {
    const a = start('bare', ['rust'], true);
    assert.equal(await a.ended, 1);
    assert.match(a.text(), /The Rust track is skipped, a tool is missing. Install Rust: https/);
    assert.doesNotMatch(a.text(), /Error/);
  });

  const py = TRACKS.find(t => t.id === 'python')!, skip = missing(py) ? 'needs Python' : false;
  const answer = path.join(ROOT, 'solutions', 'workshop', 'python', '00-hello', 'task.py');
  it('--once checks one time and remembers', { skip }, async () => {
    const a = start('once', ['python', '--once']);
    assert.equal(await a.ended, 1);
    assert.match(a.text(), /Not yet[\s\S]*should return/);
    const file = path.join(a.mine, 'python', '00-hello', 'task.py');
    fs.copyFileSync(answer, file);
    const b = start('once', ['--once']); // the track last used
    assert.equal(await b.ended, 0, b.text());
    assert.match(b.text(), /Passed: 00-hello/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(a.mine, 'progress.json'), 'utf8')), { last: 'python', done: ['python/00-hello'] });
    assert.equal(fs.readFileSync(file, 'utf8'), fs.readFileSync(answer, 'utf8'), 'the player\'s file stays as it is');
  });
  it('watches, gives hints, lists, resets with a backup, and moves on', { skip }, async () => {
    const a = start('watch', ['python']), file = path.join(a.mine, 'python', '00-hello', 'task.py');
    await a.see(/Read it, do not shout it[\s\S]*Not yet[\s\S]*\[q\] quit/);
    a.p.stdin.write('h'); await a.see(/Hint 1 of 3/);
    a.p.stdin.write('h'); await a.see(/Hint 2 of 3/);
    a.p.stdin.write('l'); await a.see(/00-hello {2}<- you are here/);
    fs.writeFileSync(file, 'def address(names):\n    return "mine"\n');
    await a.see(/returned 'mine'[\s\S]*\[q\] quit/);
    a.p.stdin.write('r'); await a.see(/Fresh start[\s\S]*old-1\.py[\s\S]*returned None[\s\S]*\[q\] quit/);
    assert.match(fs.readFileSync(path.join(path.dirname(file), 'old-1.py'), 'utf8'), /"mine"/);
    fs.writeFileSync(file, 'while True: pass\n');
    await a.see(/Checking task\.py/); // still busy with the loop when the next save comes
    fs.copyFileSync(answer, file); fs.utimesSync(file, new Date(), new Date());
    await a.see(/Passed: 00-hello/);
    if (exercises(py).length > 1) { await a.see(/Your file: /); a.p.stdin.write('q'); }
    assert.equal(await a.ended, 0, a.text());
  });
});
