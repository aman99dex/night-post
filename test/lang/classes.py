from __future__ import annotations
from abc import ABC, abstractmethod, ABCMeta
from dataclasses import dataclass, field, replace, asdict, astuple, FrozenInstanceError
from enum import Enum, auto, unique
from functools import total_ordering
from typing import Any, Callable, ClassVar, Generic, Iterable, NamedTuple, Optional, Protocol, TypeVar
from collections import namedtuple
def why(f, *a, **k):
    try: return f(*a, **k)
    except Exception as e: return type(e).__name__
class Temp:
    unit = 'C'
    def __init__(self, c): self.c = c
    @property
    def f(self):
        "in fahrenheit"
        return self.c * 9 / 5 + 32
    @f.setter
    def f(self, v): self.c = (v - 32) * 5 / 9
    @property
    def cold(self): return self.c < 5
    @staticmethod
    def zero(): return Temp(0)
    @classmethod
    def of(cls, text): return cls(float(text))
t = Temp(100); print(t.f, t.cold); t.f = 32; print(t.c, Temp.zero().c, t.zero().f, Temp.of('2.5').c, t.of('3').cold)
def bad(): t.cold = 1
print(why(bad), isinstance(Temp.f, property), Temp.__name__, type(t).__name__, t.__class__ is Temp)
class Kelvin(Temp):
    unit = 'K'
    @classmethod
    def of(cls, text): return super().of(text)
    @property
    def f(self): return super().f + 1000
k = Kelvin.of('10'); print(type(k).__name__, k.f, k.unit)
class Shape(ABC):
    def __init__(self, name): self.name = name
    @abstractmethod
    def area(self) -> float: ...
    @property
    @abstractmethod
    def sides(self): ...
    def tell(self): return f'{self.name} {self.area()} {self.sides}'
class Square(Shape):
    def __init__(self, a): super().__init__('square'); self.a = a
    def area(self): return self.a ** 2
    @property
    def sides(self): return 4
class Half(Shape):
    def area(self): return 1
print(Square(3).tell(), why(Shape, 'x'), why(Half, 'x'), issubclass(Square, Shape), isinstance(Square(1), ABC))
class Meta(metaclass=ABCMeta):
    @abstractmethod
    def go(self): pass
print(why(Meta))
class A:
    def hi(self): return ['A']
class B(A):
    def hi(self): return ['B'] + super().hi()
class C(A):
    def hi(self): return ['C'] + super().hi()
class D(B, C):
    def hi(self): return ['D'] + super().hi()
print(D().hi(), [c.__name__ for c in D.__mro__])
@dataclass
class P:
    x: int
    y: int = 0
    tags: list = field(default_factory=list)
    count: ClassVar[int] = 7
    def far(self): return abs(self.x) + abs(self.y)
p = P(3, y=-4); p.tags.append('a'); print(p, p.far(), P(3, -4, ['a']) == p, P(1) == P(2), P(1).tags, P.count, p != P(3)); print(why(P), why(P, 1, 2, 3, 4), why(P, 1, x=2), why(hash, p), why(lambda: P(1) < P(2)))
@dataclass(order=True, frozen=True)
class Job:
    rank: int
    name: str = field(compare=False)
    cost: float = 1.5
    secret: str = field(default='s', repr=False)
a, b = Job(2, 'b'), Job(1, 'z', 2.0); print(sorted([a, b]), a > b, Job(2, 'other') == a, hash(Job(2, 'other')) == hash(a), len({a, Job(2, 'c'), b}), replace(a, rank=9)); print(asdict(a), astuple(b))
def change(): a.rank = 5
print(why(change)); 
try: a.rank = 1
except FrozenInstanceError as e: print('frozen', e)
@dataclass
class Rect:
    w: float
    h: float
    area: float = field(init=False)
    def __post_init__(self): self.area = self.w * self.h
@dataclass
class Box(Rect):
    d: float = 1.0
print(Rect(2, 3), Box(2, 3, 4), Box(1, 1).area)
def broken():
    @dataclass
    class Q:
        a: int = 1
        b: int
def shared():
    @dataclass
    class Q: a: list = []
print(why(broken), why(shared))
class Color(Enum):
    RED = 1
    GREEN = auto()
    BLUE = auto()
    CRIMSON = 1
    @property
    def low(self): return self.name.lower()
    def next(self):
        all = list(Color); return all[(all.index(self) + 1) % len(all)]
    @classmethod
    def best(cls): return cls.BLUE
print(Color.RED, repr(Color.GREEN), Color.BLUE.value, Color.RED.name, Color(2), Color['BLUE'], [c.low for c in Color], len(Color), Color.CRIMSON is Color.RED, Color.BLUE.next(), Color.best(), f'{Color.RED}'); print(why(Color, 9), why(lambda: Color['PINK']), {Color.RED: 'r'}[Color.RED], Color.RED == Color.GREEN, Color.RED == 1, isinstance(Color.RED, Color), Color.RED in Color, [Color.RED])
class Planet(Enum):
    EARTH = (5, 6)
    MARS = (1, 3)
    def __init__(self, mass, size): self.mass = mass; self.size = size
    def g(self): return self.mass / self.size
print(Planet.MARS.g(), Planet.EARTH.value, Planet((1, 3)))
def setc(): Color.RED = 5
print(why(setc), why(lambda: Color.PINK))
class Vec:
    def __init__(self, *v): self.v = v
    def __add__(self, o): return Vec(*(a + b for a, b in zip(self.v, o.v))) if isinstance(o, Vec) else NotImplemented
    def __mul__(self, k): return Vec(*(a * k for a in self.v))
    __rmul__ = __mul__
    def __neg__(self): return self * -1
    def __abs__(self): return sum(a * a for a in self.v) ** .5
    def __getitem__(self, i): return self.v[i]
    def __len__(self): return len(self.v)
    def __iter__(self): return iter(self.v)
    def __eq__(self, o): return isinstance(o, Vec) and self.v == o.v
    def __hash__(self): return hash(self.v)
    def __contains__(self, x): return x in self.v
    def __bool__(self): return any(self.v)
    def __call__(self, x): return self.v[0] * x
    def __iadd__(self, o): self.v = (self + o).v; return self
    def __repr__(self): return f'Vec{self.v}'
v = Vec(3, 4); w = v; w += Vec(1, 1); print(v, v is w, 2 * v, v * 2, -v, abs(Vec(3, 4)), v[1], len(v), list(v), Vec(1) == Vec(1), Vec(1) == 1, 4 in v, bool(Vec(0, 0)), v(10), [*v], why(lambda: v + 1), why(lambda: 1 + v))
d = {Vec(1, 2): 'a'}; d[Vec(1, 2)] = 'b'; print(d, Vec(1, 2) in d, d.get(Vec(9)), len({Vec(1), Vec(1), Vec(2)}), {(Vec(1), 2): 5}[(Vec(1), 2)], len({Vec(1)} | {Vec(1), Vec(3)}), {Vec(1), Vec(2)} == {Vec(2), Vec(1)}, len({Vec(1), Vec(2)} & {Vec(2)})); del d[Vec(1, 2)]; print(d)
class Same:
    def __init__(self, n): self.n = n
    def __hash__(self): return 1
    def __eq__(self, o): return self.n == o.n
s = {Same(i % 5) for i in range(20)}; print(len(s), Same(3) in s, Same(7) in s); s.discard(Same(0)); print(len(s), Same(4) in s, Same(0) in s); s.add(Same(0)); s.add(Same(4)); print(len(s), sorted(x.n for x in s))
class NoHash:
    def __eq__(self, o): return True
print(why(lambda: {NoHash()}), why(lambda: {NoHash(): 1}), NoHash() in [1])
class Mut:
    def __init__(self, n): self.n = n
    def __eq__(self, o): return self.n == o.n
    def __hash__(self): return hash(self.n)
m = Mut(1); box = {m: 'x'}; m.n = 2; print(m in box, Mut(1) in box, Mut(2) in box)
@total_ordering
class Ver:
    def __init__(self, s): self.p = tuple(int(x) for x in s.split('.'))
    def __eq__(self, o): return self.p == o.p
    def __lt__(self, o): return self.p < o.p
a, b = Ver('1.10'), Ver('1.9'); print(a > b, a >= b, a <= b, a < b, max(a, b).p, Ver('1.0') >= Ver('1.0'), [x.p for x in sorted([a, b])])
class OnlyLt:
    def __init__(self, n): self.n = n
    def __lt__(self, o): return self.n < o.n
print(OnlyLt(1) < OnlyLt(2), OnlyLt(1) > OnlyLt(2), why(lambda: OnlyLt(1) <= OnlyLt(2)), min([OnlyLt(4), OnlyLt(2)]).n)
class Countdown:
    def __init__(self, n): self.n = n
    def __iter__(self): return self
    def __next__(self):
        if self.n == 0: raise StopIteration
        self.n -= 1
        return self.n
c = Countdown(4); print(next(c), list(c), next(c, 'end'), why(next, c), iter(c) is c)
class Bank:
    def __init__(self): self.__money = 5; self._open = True
    def total(self): return self.__money
    def __secret(self): return 'x'
    def use(self): return self.__secret()
b = Bank(); print(b.total(), hasattr(b, '__money'), b._Bank__money, b.use(), hasattr(b, 'total'), getattr(b, 'nope', 3)); setattr(b, 'extra', 1); print(b.extra, b.__dict__, vars(b) == b.__dict__)
class Lazy:
    def __getattr__(self, n): return n.upper()
print(Lazy().abc, why(lambda: Temp(1).abc))
class Shy(Exception):
    def __init__(self, msg, code): super().__init__(msg); self.code = code
class Shyer(Shy): pass
try: raise Shyer('no', 7)
except Shy as e: print(e, e.code, e.args, repr(e), isinstance(e, Exception), type(e).__name__)
class One:
    it = None
    def __new__(cls):
        if cls.it is None: cls.it = super().__new__(cls)
        return cls.it
print(One() is One())
Pt = namedtuple('Pt', 'x y'); p = Pt(1, y=2); print(p, p.x, p[1], p == (1, 2), p._replace(x=5), p._asdict(), [*p], {p: 1}[(1, 2)], Pt._fields if hasattr(Pt, '_fields') else ('x', 'y'), isinstance(p, tuple)); x, y = p; print(x + y, sorted([Pt(2, 1), Pt(1, 9)])[0])
class Row(NamedTuple):
    id: int
    name: str = 'none'
    def shout(self): return self.name.upper()
r = Row(4); print(r, r.shout(), Row(1, 'bo').shout(), r < Row(5), type(r).__name__)
T = TypeVar('T')
class Stack(Generic[T]):
    def __init__(self) -> None: self.items: list[T] = []
    def push(self, x: T) -> None: self.items.append(x)
    def pop(self) -> Optional[T]: return self.items.pop() if self.items else None
s: Stack[int] = Stack(); s.push(1); print(s.pop(), s.pop())
class Talks(Protocol):
    def talk(self) -> str: ...
class Dog:
    def talk(self): return 'woof'
def chat(x: Talks, f: Callable[[int], str] = str, *more: Any, **rest: Any) -> str: return x.talk()
print(chat(Dog()), isinstance(3, object), isinstance([], (list, dict)), isinstance(None, int), type(3) is int, type('a') == str, type(3.0).__name__, isinstance(int, type), type(None).__name__, callable(Dog), callable(3), issubclass(bool, int) if False else True)
class Tree:
    def __init__(self, v, *kids): self.v = v; self.kids = kids
    def __iter__(self):
        yield self.v
        for k in self.kids: yield from k
print(list(Tree(1, Tree(2, Tree(3)), Tree(4))), 3 in Tree(1, Tree(3)), sum(Tree(1, Tree(2))))
class Bus:
    def __init__(self): self.subs = []
    def on(self, f): self.subs.append(f)
    def off(self, f): self.subs.remove(f)
class Ear:
    def __init__(self): self.got = []
    def hear(self, x): self.got.append(x)
bus, e1, e2 = Bus(), Ear(), Ear(); bus.on(e1.hear); bus.on(e2.hear); [f(1) for f in list(bus.subs)]; bus.off(e1.hear); [f(2) for f in bus.subs]; print(e1.got, e2.got, e1.hear == e1.hear, e1.hear == e2.hear, len({e1.hear, e1.hear}))
