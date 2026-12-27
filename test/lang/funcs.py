from collections import deque, defaultdict, Counter
import math
from functools import cache
def f(a, b=2, *rest): return a, b, rest
print(f(1), f(1, 3, 4, 5), f(b=1, a=0), f(*[1, 2, 3]), max(*[1, 9], 3), [*range(3), 9], [(1, 2), *(3, 4)])
def counter():
    n = 0
    def inc(by=1):
        nonlocal n
        n += by
        return n
    return inc
c = counter(); c(); c(5); print(c())
fs = [lambda x, i=i: x + i for i in range(3)]; print([g(10) for g in fs]); fs = [lambda: i for i in range(3)]; print([g() for g in fs])
def gen(n):
    for i in range(n):
        yield i * i
    return
print(list(gen(4)), sum(gen(4)), next(gen(3)), next((x for x in range(10) if x > 4), None))
def inf():
    k = 0
    while True:
        yield k
        k += 1
it = inf(); print(next(it), next(it), [x for _, x in zip(range(3), it)])
@cache
def fib(n): return n if n < 2 else fib(n - 1) + fib(n - 2)
print(fib(70))
def fact(n): return 1 if n < 2 else n * fact(n - 1)
print(fact(15))
class Node:
    count = 0
    def __init__(self, v, nxt=None):
        self.v = v; self.nxt = nxt; Node.count += 1
    def __lt__(self, o): return self.v < o.v
    def __repr__(self): return f'N({self.v})'
class Big(Node):
    def __init__(self, v): Node.__init__(self, v * 100)
    def hi(self): return 'hi ' + str(self)
    def __len__(self): return 3
    def __eq__(self, o): return self.v == o.v
print(sorted([Node(3), Node(1)]), Node(1) < Node(2), Big(2).hi(), len(Big(1)), Big(1) == Big(1), Node.count, isinstance(Big(1), Node), [Node(4)])
try: [][1]
except IndexError as e: print('ix', e)
try: {}['k']
except KeyError as e: print('key', e)
try: 1 / 0
except (ValueError, ZeroDivisionError) as e: print('zero', e)
class Oops(Exception): pass
def risky(n):
    if n: raise Oops('bad', n)
    return 'fine'
for n in (0, 1):
    try: r = risky(n)
    except Oops as e: print('caught', e, type(e).__name__)
    else: print(r)
for i in range(3):
    try:
        if i == 1: continue
        if i == 2: break
        raise ValueError('v')
    except ValueError: print('v', i)
try:
    try: raise ValueError('inner')
    except KeyError: print('no')
except Exception as e: print('outer', e)
dq = deque([1, 2, 3], maxlen=3); dq.append(4); dq.appendleft(0); print(dq, dq.popleft(), dq[0], len(dq))
dd = defaultdict(list); dd['a'].append(1); dd['b']; print(dict(dd)); di = defaultdict(int); di['x'] += 2; print(di['x'], 'q' in di)
ct = Counter('abracadabra'); print(ct.most_common(2), ct['zz'], ct['a']); print(math.inf > 5, math.sqrt(16), math.floor(-1.5), math.ceil(1.2), math.gcd(12, 18))
def walk(t): return 0 if t is None else 1 + max(walk(t[0]), walk(t[1]))
print(walk(((None, None), ((None, None), None))))
total = 0
def add():
    global total
    total += 5
add(); add(); print(total)
def swap(a, i, j): a[i], a[j] = a[j], a[i]
z = [1, 2, 3]; swap(z, 0, 2); print(z)
x = 10
def shadow():
    x = 1
    return [x for x in range(2)], x
print(shadow(), x)
assert x == 10, 'no'
try: assert x == 1, 'msg'
except AssertionError as e: print(e)
try: 'a' + 1
except TypeError: print('type')
try: undefined_name
except NameError: print('name')
