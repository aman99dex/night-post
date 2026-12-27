import functools, itertools, operator, copy, math, random, string
from functools import lru_cache, wraps, partial, reduce, cache
from itertools import count, islice, chain, accumulate, groupby, combinations, permutations, product, pairwise
from collections import Counter, deque, defaultdict
def why(f, *a, **k):
    try: return f(*a, **k)
    except Exception as e: return type(e).__name__
def f(a, b=2, *rest, c, d=4, **more): return a, b, rest, c, d, more
print(f(1, c=3), f(1, 5, 6, 7, c=8, z=9), f(**{'a': 1, 'c': 2}), f(*[1, 2, 3], **{'c': 4}, e=5), why(f, 1), why(f, c=1), why(f, 1, a=2, c=3))
def g(*, x=1, y): return x, y
def h(a, /, b): return a, b
print(g(y=2), why(g, 1, y=1), why(g), h(1, b=2), (lambda *a, k=1, **kw: (a, k, kw))(1, 2, k=3, z=4))
def pas(*a, **k): return f(*a, **k)
print(pas(1, c=2, q=3), {**{'a': 1, 'b': 2}, 'b': 3, **{'c': 4}}, dict({'a': 1}, b=2), dict([('x', 1)]))
def timed(fn):
    @wraps(fn)
    def inner(*a, **k): inner.calls += 1; return fn(*a, **k)
    inner.calls = 0
    return inner
@timed
def add(a, b=1):
    'adds'
    return a + b
print(add(1), add(1, b=5), add.calls, add.__name__, add.__doc__, add.__wrapped__(2, 2))
def repeat(n):
    def deco(fn):
        @functools.wraps(fn)
        def inner(*a): return [fn(*a) for _ in range(n)]
        return inner
    return deco
@repeat(2)
@timed
def hi(x): return x * 2
print(hi('a'), hi.__name__)
class Acc:
    n = 0
    @timed
    def go(self, k): self.n += k; return self.n
    @lru_cache(maxsize=None)
    def slow(self, k): self.n += 1; return k * 2
a = Acc(); print(a.go(2), a.go(3), a.slow(4), a.slow(4), a.n)
hits = []
@lru_cache(maxsize=2)
def sq(x): hits.append(x); return x * x
sq(1); sq(2); sq(1); sq(3); sq(1); sq(2); print(hits, sq.cache_info()); sq.cache_clear(); print(sq.cache_info().hits, sq.cache_info().currsize)
@cache
def two(a, b=0): hits.append((a, b)); return a + b
two(1); two(1, 0); two(1, b=0); two(1); print(hits[-3:])
@lru_cache
def fib(n): return n if n < 2 else fib(n - 1) + fib(n - 2)
print(fib(70), partial(pow, 2)(5), partial(int, base=2)('101'), partial(f, 1, c=3)(9, d=1), reduce(operator.mul, [1, 2, 3, 4]), reduce(lambda a, b: a + b, [], 7), why(reduce, operator.add, []))
def echo():
    got = []
    while True:
        x = yield got[:]
        if x is None: return 'done'
        got.append(x)
e = echo(); print(next(e), e.send(1), e.send('b'))
try: e.send(None)
except StopIteration as s: print('stop', s.value)
print(why(echo().send, 5), why(next, e))
def inner():
    a = yield 1
    b = yield a * 2
    return a + b
def outer():
    r = yield from inner()
    yield f'inner gave {r}'
    r2 = yield from [7, 8]
    return r2
o = outer(); print(next(o), o.send(10), o.send(5), next(o), next(o), next(o, 'end'))
def guard():
    while True:
        try: x = yield 'ready'
        except ValueError as v: x = yield f'caught {v}'
w = guard(); print(next(w), w.throw(ValueError('q')), next(w)); w.close(); print(next(w, None))
def through(): yield from guard()
w = through(); next(w); print(w.throw(ValueError('deep')), why(w.throw, KeyError('k')))
def stopper(): raise StopIteration; yield
print(why(lambda: list(stopper())))
def flat(x):
    for i in x:
        if isinstance(i, list): yield from flat(i)
        else: yield i
print(list(flat([1, [2, [3, [4]], 5]])))
def ticker(name, n):
    for i in range(n): yield f'{name}{i}'
def rr(*jobs):
    q = deque(jobs)
    while q:
        j = q.popleft()
        try: yield next(j)
        except StopIteration: continue
        q.append(j)
print(list(rr(ticker('a', 3), ticker('b', 1), ticker('c', 2))))
print(list(islice(count(5, 3), 4)), list(islice('abcdefg', 1, 6, 2)), list(chain([1], 'ab', (2, 3))), list(chain.from_iterable([[1], [2, 3]])), list(accumulate([1, 2, 3, 4])), list(accumulate([3, 1, 4], max)), list(accumulate([1, 2], initial=10)), list(islice(count(0.5), 2)))
print([(k, list(v)) for k, v in groupby('aaabbc')], [(k, len(list(v))) for k, v in groupby([1, 3, 2, 4, 5], key=lambda x: x % 2)], [k for k, _ in groupby('aabbc')])
print(list(combinations('abcd', 2)), list(combinations([1, 2], 3)), list(permutations([1, 2, 3])), list(permutations('abc', 2)), list(product([0, 1], repeat=2)), list(product('ab', [1, 2])), list(product()), list(pairwise([1, 2, 3])), list(pairwise([1])), len(list(permutations(range(5), 3))))
print(list(itertools.combinations_with_replacement('ab', 2)), list(itertools.repeat(1, 3)), list(islice(itertools.cycle('ab'), 5)), list(itertools.takewhile(lambda x: x < 3, [1, 2, 3, 1])), list(itertools.dropwhile(lambda x: x < 3, [1, 2, 3, 1])), list(itertools.starmap(pow, [(2, 3), (3, 2)])), list(itertools.zip_longest([1, 2], 'a', fillvalue=0)), list(itertools.batched([1, 2, 3], 2)))
s = iter([1, 2, 3, 4, 5]); print(list(islice(s, 2)), next(s), [x for x in s], why(next, [1]), iter(s) is s)
print(round(math.exp(1), 12), round(math.log(10), 12), math.log(8, 2), math.log2(8), math.log10(1000), math.sqrt(2), round(math.tanh(.5), 12), round(math.sin(1), 12), round(math.cos(1), 12), math.pi, math.e, math.floor(2.7), math.ceil(2.1), math.trunc(-2.7), math.fabs(-3), math.hypot(3, 4), math.dist((0, 0), (3, 4)), math.isclose(.1 + .2, .3), math.isnan(math.nan), math.prod([2, 3, 4]), math.gcd(12, 18, 8), math.lcm(4, 6), math.comb(5, 2), math.perm(5, 2), math.factorial(6), math.isqrt(17), math.copysign(3, -1), math.pow(2, 3), math.fsum([.1] * 10), math.isinf(math.inf), round(math.atan2(1, 2), 12), math.sumprod([1, 2], [3, 4]))
print(why(math.log, 0), why(math.sqrt, -1), why(math.exp, 1000), why(math.factorial, -1), why(lambda: 10.0 ** 400), sum([.1] * 10), sum([1, 2.5, 3]), sum([.1, .2, .3]), sum([[1], [2]], []), why(sum, ['a']), sum([1e16, 1, -1e16]))
n = float('nan'); print(n == n, n != n, n < 1, max(1, 2.5), 1e308 * 10, -7 // 2.0, 7 % -2.5, 2 ** .5, 0.1 + 0.7, 1 / 3, 1e22, 123456789.123, 5e-324)
l = [1, [2, 3], {'a': [4]}]; c, d = copy.copy(l), copy.deepcopy(l); l[1].append(9); l[2]['a'].append(9); print(c, d, c[1] is l[1], d[1] is l[1]); loop = [1]; loop.append(loop); k = copy.deepcopy(loop); print(k[1] is k, k is not loop)
def note(x, book=[]): book.append(x); return book
print(note(1), note(2), note(3, []), note.__defaults__)
last = None; print([last := x for x in range(4)], last, any((hit := x) > 2 for x in [1, 2, 3, 4]), hit)
def scope():
    got = [y := 5, y ** 2]; return [z for z in range(3) if (q := z) < 5], q, got
print(scope())
c = Counter('hello'); c.update('low'); c.update({'z': 2}); print(c.most_common(2), sorted(c.elements()), c['zz'], c.total() if hasattr(c, 'total') else sum(c.values()))
print({1, 2, 3} <= {1, 2, 3, 4}, {1, 2} < {1, 2}, {1} | {2} == {1, 2}, {1, 2} ^ {2, 3} == {1, 3}, {1, 2}.isdisjoint({3}), {1, 2}.issuperset([1]), sorted({3, 1}.symmetric_difference([1, 2])), frozenset([1, 2]) == {1, 2}, {frozenset([1, 2]): 'f'}[frozenset([2, 1])], len({frozenset([1]), frozenset([1])}), why(lambda: frozenset([1]).add(2)))
s = {1, 2}; s |= {3}; s -= {1}; s &= {2, 3, 4}; print(sorted(s)); d = {'a': 1}; d |= {'b': 2}; print(d, {'a': 1} | {'a': 5}, dict.fromkeys('ab', 0), list(dict.fromkeys([3, 1, 3])))
print('a-b-c'.partition('-'), 'a-b'.rpartition('-'), 'xay'.removeprefix('x'), 'xay'.removesuffix('y'), 'ab'.center(7, '*'), 'a\nb\n'.splitlines(), 'a,b'.split(sep=','), 'abcabc'.find('c', 3), 'abc'.find('a', 1), 'aAb'.swapcase(), sorted(['b', 'A', 'c'], key=str.lower), list(map(str.upper, 'ab')), string.ascii_lowercase[:3], 'abc'.index('b', 1))
print(sorted([{'n': 2}, {'n': 1}], key=operator.itemgetter('n')), operator.itemgetter(0, 2)('abc'), bin(5), hex(255), (5).bit_length(), (7).bit_count(), divmod(7, 2), pow(2, 10, 1000), int(' 12 '), int('-0b11'.replace('0b', ''), 2))
print('a', 'b', sep='-', end='!\n'); print('x', end=''); print('y', end=' '); print('z'); print(); print(*[1, 2], sep='')
print([1, 2] == [1, 2], [1, 2] <= [1, 3], (1, 2) >= (1, 2), [1] < [1, 0], [1, 'a'] == [1, 'b'], [[1, 2]] == [[1, 2]], {'a': [1]} == {'a': [1]}, deque([1]) == deque([1]), range(3) == range(0, 3), 1 == 1.0, True == 1, 'a' == 1, None == 0)
print(why(lambda: 1 < 'a'), why(lambda: [] < 1), why(lambda: len(5)), why(lambda: int('x')), why(lambda: [1][5]), why(lambda: {}['a']), why(lambda: 'a' + 1), why(lambda: None.x), why(lambda: f()), why(sorted, [1], foo=1), why(lambda: [].append()), why(lambda: [].append(1, 2)), why(int, '1', foo=2), why(lambda: print(1, foo=2)), why(abs), why(zip, [1], strict=True) and 1)
random.seed(4); x = [random.random() for _ in range(3)]; random.seed(4); print(x == [random.random() for _ in range(3)], sorted(random.sample(range(5), 5)), random.choice([7]), random.choices(['a'], k=2), random.randrange(3, 4), random.choices([1, 2], weights=[1, 0], k=3), isinstance(random.gauss(0, 1), float))
try: list(zip([1], [1, 2], strict=True))
except ValueError: print('strict')
x = [3, 1, 2]; y = x; y.sort(); print(x, x is y, x[:] is x, id(x) == id(y), hash('a') == hash('a'), hash((1, 2)) == hash((1, 2)), hash(1) == hash(1.0) == hash(True))
q = deque([1, 2, 3]); q.extendleft([0, -1]); q.rotate(1); print(q, q.count(3), q.index(0), q.maxlen, list(reversed(q))); q += [9]; print(q[-1], 9 in q, deque(range(5), maxlen=2))
def fact(n):
    assert n >= 0, 'neg'
    return math.prod(range(1, n + 1))
print(fact(5), why(fact, -1), __name__, (lambda: 1).__name__, len.__name__, int.__name__, why.__name__)
a = b = [0]; b += [1]; print(a); t = (1, [2]); 
try: t[1] += [3]
except TypeError: print(t)
import math as m2, random as r2; print(m2 is math)
class E(Exception): pass
for exc in (E('a'), E(), E('a', 1), KeyError('k'), ValueError(3)): print(str(exc), repr(exc), end=' ')
print()
print([*range(3), *'ab'], (*[1], 2), {*[1, 1]}, [x for a in [[1, 2], [3]] for x in a if x != 2], {k: v for k, v in [('a', 1)]}, f"{3!r:>4}|{'x':<3}|{2.5:6.2f}|{-3:+d}|{1e6:,.0f}|{7:>03}|{'ab':^5}|{.5:%}")
