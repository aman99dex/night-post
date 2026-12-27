import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
import { VM, PyErr, Halt } from '../src/lang/vm.ts'; import { SyntaxErr } from '../src/lang/parse.ts';
const run = (src: string, slice = Infinity) => { const v = new VM(src); while (v.run(Infinity, slice) !== 'done'); return v };
for (const f of readdirSync('test/lang')) test(`same as real Python: ${f}`, () => {
  const src = readFileSync('test/lang/' + f, 'utf8'), py = spawnSync('python', ['-X', 'utf8', '-'], { input: src, encoding: 'utf8' }); assert.equal(py.stderr, '');
  assert.deepEqual(run(src).out.join('\n').split('\n'), py.stdout.trimEnd().replace(/\r/g, '').split('\n'));
});
test('same result however the run is sliced', () => { const s = readFileSync('test/lang/algos.py', 'utf8'), a = run(s), b = run(s, 1), c = run(s, 7); assert.deepEqual([a.out, a.now], [b.out, b.now]); assert.deepEqual([a.out, a.now], [c.out, c.now]) });
const err = (s: string) => { try { run(s) } catch (e: any) { return e instanceof PyErr ? `${e.v.c.name}@${e.line}` : e instanceof SyntaxErr ? `syntax@${e.line}` : e instanceof Halt ? e.why : 'CRASH ' + e.stack } return 'none' };
test('hostile or broken code ends cleanly', () => {
  for (const [s, w] of [['while True: pass', 'stuck'], ['def f(): return f()\nf()', 'RecursionError@1'], ['x = [0]\nwhile True: x += x', 'MemoryError@2'], ["s = 'a'\nwhile True: s += s", 'MemoryError@2'], ['x = 1\ny = x +', 'syntax@2'], ['if x = 3: pass', 'syntax@1'], ['for i in range(3)\n  pass', 'syntax@1'], ['def f():\nreturn 1', 'syntax@2'], ['print("a', 'syntax@1'], ['print((1)\nx = 2', 'syntax@1'], ['2 ** 60', 'OverflowError@1'], ['constructor', 'NameError@1'], ['[].constructor', 'AttributeError@1'], ['{}["__proto__"]', 'KeyError@1'], ['"x".__proto__', 'AttributeError@1'], ['class A:\n def __repr__(self): return str(self)\nstr(A())', 'RecursionError@2'], ['sorted([3,1], key=lambda x: sorted([1,2], key=lambda y: 1/0))', 'ZeroDivisionError@1'], ['with x: pass', 'syntax@1'], ['x = [i for i in iter(int, 1)]', 'TypeError@1'], ['def g():\n  while True: yield 1\nlist(g())', 'stuck']]) assert.equal(err(s), w, s);
});
test('only touching data costs time', () => { const c = (s: string) => run(s).now; assert.equal(c('x = 1 + 2 * 3\ndef f(a): return a\nf(x)'), 0); assert.equal(c('d = {}\nd[1] = 2\nd[1]\n1 in d'), 3); assert.equal(c('x = []\nfor i in range(100): x.append(i)'), 100); assert.ok(c('x = list(range(1000))\n999 in x') >= 1000) });

test('work inside lib.py is counted against the line that called it', () => { const vm = new VM('from lib import f\nx = 1\nf([1, 2, 3])\n', {}, { lib: 'def f(a):\n    return a[0] + a[1]\n' }); while (vm.run(Infinity, 1e6) !== 'done'); assert.deepEqual([...vm.heat], [[3, 2]]) });
