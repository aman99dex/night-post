from contextlib import contextmanager, suppress
from dataclasses import dataclass
from enum import Enum
log = []
def show(*a): print(*a, *log, sep=' | '); log.clear()
def f(n):
    try:
        log.append('try')
        if n == 0: return 'ret'
        if n == 1: raise ValueError('v')
        if n == 2: raise KeyError('k')
        log.append('end')
    except ValueError as e: log.append(f'except {e}'); return 'handled'
    else: log.append('else')
    finally: log.append('finally')
    return 'after'
for i in range(4):
    try: show(f(i))
    except KeyError as e: show('out', e)
def g():
    for i in range(5):
        try:
            if i == 1: continue
            if i == 3: break
            log.append(i)
        finally: log.append(f'f{i}')
    for i in range(3):
        try:
            for j in range(3):
                try:
                    if j == 1: return (i, j)
                finally: log.append('in')
        finally: log.append('out')
show(g())
def order():
    x = 1
    try: return x
    finally: x = 2; log.append(x)
show(order())
def deep():
    try:
        try: 1 / 0
        finally: log.append('a')
    except ZeroDivisionError:
        try: raise
        except ArithmeticError as e: log.append(type(e).__name__)
        raise ValueError('new') from None
    finally: log.append('b')
try: deep()
except ValueError as e: show(e)
def swallow():
    try: raise ValueError(1)
    except ValueError:
        try: raise KeyError(2)
        except KeyError: pass
        raise
try: swallow()
except Exception as e: show(repr(e))
try: raise RuntimeError('x') from ValueError('cause')
except RuntimeError as e: print(repr(e.__cause__))
class Lock:
    def __init__(self, n, eat=False): self.n, self.eat = n, eat
    def __enter__(self): log.append('+' + self.n); return self
    def __exit__(self, kind, err, trace): log.append(f'-{self.n} {kind.__name__ if kind else None} {err}'); return self.eat
with Lock('a') as a, Lock('b') as b: log.append(a.n + b.n)
show('two')
with (Lock('c') as c, Lock('d')): log.append(c.n)
show('brackets')
with Lock('e', True): raise ValueError('eaten')
show('eaten')
try:
    with Lock('f'): raise ValueError('kept')
except ValueError as e: show(e)
def early():
    for i in range(3):
        with Lock(str(i)):
            if i == 0: continue
            if i == 1: return 'gone'
show(early())
def gen():
    with Lock('g'):
        try: yield 1; yield 2
        finally: log.append('closing')
print(list(gen())); show('all'); it = gen(); next(it); it.close(); show('closed'); print(next(it, 'over'))
@contextmanager
def tag(n):
    log.append(f'<{n}>')
    try: yield n.upper()
    finally: log.append(f'</{n}>')
with tag('p') as t: log.append(t)
show('tag')
try:
    with tag('q'): raise KeyError('z')
except KeyError as e: show(repr(e))
with suppress(KeyError, ValueError): {}['a']
print('fine')
@dataclass
class Point: x: int; y: int
@dataclass
class Circle: c: Point; r: float = 1.0
class Kind(Enum): A = 1; B = 2
def m(v):
    match v:
        case None: return 'none'
        case True | False: return 'bool'
        case 0 | 1: return 'small'
        case -1: return 'minus'
        case 2.5: return 'float'
        case 'go' | 'run' as w: return 'word ' + w
        case str(s) if len(s) > 5: return 'long ' + s
        case str(): return 'str'
        case Kind.A: return 'kind a'
        case []: return 'empty'
        case [x]: return f'one {x}'
        case ('add', a, b): return a + b
        case ['say', *words]: return ' '.join(words)
        case [Point(x=0), *_, last]: return f'zero point then {last}'
        case (a, (b, c)): return f'nested {a}{b}{c}'
        case [_, _]: return 'pair'
        case Point(0, 0): return 'origin'
        case Point(x, y=0): return f'on x at {x}'
        case Point(x=x, y=y) if x == y: return f'diagonal {x}'
        case Circle(Point(cx, cy), r): return f'circle {cx} {cy} {r}'
        case {'kind': 'pay', 'coins': int(n)}: return f'pay {n}'
        case {'kind': k, **rest}: return f'{k} {rest}'
        case {}: return 'dict'
        case int(n) | float(n): return f'number {n}'
        case _: return 'other'
for v in [None, True, 1, -1, 2.5, 'run', 'longer text', 'abc', Kind.A, Kind.B, [], (5,), ('add', 2, 3), ['say', 'a', 'b'], ['say'], [Point(0, 9), 1, 2], [1, (2, 3)], [1, 2], Point(0, 0), Point(4, 0), Point(3, 3), Point(1, 2), Circle(Point(1, 2)), {'kind': 'pay', 'coins': 3}, {'kind': 'pay', 'coins': 'x'}, {'q': 1}, 77, 1.5, {1}, range(2)]: print(m(v), end='; ')
print()
match = 3; case = [match]; print(match, case)
match (1, 2):
    case 1, b: print('open', b)
match [1, 2, 3]:
    case [a, *rest] if a > 5: print('no')
    case [a, *rest]: print(a, rest)
def fin_order():
    out = []
    for i in range(3):
        try:
            try: out.append(1 // i)
            except ZeroDivisionError: out.append('zero'); continue
            finally: out.append('f')
        finally: out.append('g')
    return out
print(fin_order())
def nested_else():
    try: pass
    except ValueError: return 1
    else:
        try: raise TypeError('t')
        except TypeError: return 2
        finally: print('nf')
print(nested_else())
try:
    try: raise ValueError('a')
    finally: raise KeyError('b')
except Exception as e: print(repr(e))
def reraise_line():
    for _ in range(2):
        try:
            with Lock('r'): raise ValueError('rr')
        except ValueError: log.append('c')
    return len(log)
print(reraise_line())
