import heapq
from heapq import heappush, heappop
from bisect import bisect_left, bisect_right, insort
from collections import deque, defaultdict, Counter
def two_sum(a, t):
    seen = {}
    for i, v in enumerate(a):
        if t - v in seen: return [seen[t - v], i]
        seen[v] = i
print(two_sum([2, 7, 11, 15], 26))
def longest(s):
    last, lo, best = {}, 0, 0
    for i, c in enumerate(s):
        if c in last and last[c] >= lo: lo = last[c] + 1
        last[c] = i; best = max(best, i - lo + 1)
    return best
print(longest('abcabcbb'), longest('pwwkew'), longest(''))
def valid(s):
    st, m = [], {')': '(', ']': '[', '}': '{'}
    for c in s:
        if c in m:
            if not st or st.pop() != m[c]: return False
        else: st.append(c)
    return not st
print(valid('([]{})'), valid('(]'))
def merge(iv):
    iv.sort(); out = [iv[0]]
    for a, b in iv[1:]:
        if a <= out[-1][1]: out[-1][1] = max(out[-1][1], b)
        else: out.append([a, b])
    return out
print(merge([[8, 10], [1, 3], [2, 6], [15, 18]]))
def dijkstra(g, s):
    dist, h = {s: 0}, [(0, s)]
    while h:
        d, u = heappop(h)
        if d > dist.get(u, float('inf')): continue
        for v, w in g[u]:
            if d + w < dist.get(v, float('inf')): dist[v] = d + w; heappush(h, (d + w, v))
    return dist
print(dijkstra({'a': [('b', 1), ('c', 4)], 'b': [('c', 2), ('d', 6)], 'c': [('d', 3)], 'd': []}, 'a'))
def topo(n, e):
    g, deg = defaultdict(list), [0] * n
    for a, b in e: g[b].append(a); deg[a] += 1
    q, out = deque(i for i in range(n) if not deg[i]), []
    while q:
        u = q.popleft(); out.append(u)
        for v in g[u]:
            deg[v] -= 1
            if deg[v] == 0: q.append(v)
    return out if len(out) == n else []
print(topo(4, [[1, 0], [2, 0], [3, 1], [3, 2]]), topo(2, [[0, 1], [1, 0]]))
def islands(g):
    g = [list(r) for r in g]; n = 0
    def dfs(r, c):
        if 0 <= r < len(g) and 0 <= c < len(g[0]) and g[r][c] == '1':
            g[r][c] = '0'
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)): dfs(r + dr, c + dc)
    for r in range(len(g)):
        for c in range(len(g[0])):
            if g[r][c] == '1': n += 1; dfs(r, c)
    return n
print(islands(['11000', '11000', '00100', '00011']))
def coins(cs, amt):
    dp = [0] + [float('inf')] * amt
    for a in range(1, amt + 1):
        for c in cs:
            if c <= a: dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amt] if dp[amt] < float('inf') else -1
print(coins([1, 2, 5], 11), coins([2], 3))
class LRU:
    def __init__(self, cap): self.cap, self.d = cap, {}
    def get(self, k):
        if k not in self.d: return -1
        v = self.d.pop(k); self.d[k] = v
        return v
    def put(self, k, v):
        self.d.pop(k, None)
        if len(self.d) >= self.cap: del self.d[next(iter(self.d))]
        self.d[k] = v
c = LRU(2); c.put(1, 1); c.put(2, 2); r = [c.get(1)]; c.put(3, 3); r.append(c.get(2)); c.put(4, 4); print(r + [c.get(1), c.get(3), c.get(4)])
def subsets(a):
    out, cur = [], []
    def go(i):
        if i == len(a): out.append(cur[:]); return
        go(i + 1); cur.append(a[i]); go(i + 1); cur.pop()
    go(0); return out
print(subsets([1, 2, 3]))
def qs(a): return a if len(a) < 2 else qs([x for x in a[1:] if x < a[0]]) + [a[0]] + qs([x for x in a[1:] if x >= a[0]])
print(qs([3, 6, 1, 8, 2, 9, 2]))
class Trie:
    def __init__(self): self.kids = {}; self.end = False
    def add(self, w):
        n = self
        for ch in w: n = n.kids.setdefault(ch, Trie())
        n.end = True
    def has(self, w):
        n = self
        for ch in w:
            if ch not in n.kids: return False
            n = n.kids[ch]
        return n.end
t = Trie(); t.add('post'); print(t.has('post'), t.has('pos'))
h = [5, 2, 9, 1, 7, 3]; heapq.heapify(h); print(h, heapq.heapreplace(h, 4), h, heapq.nlargest(2, h), heapq.heappushpop(h, 0), [heappop(h) for _ in range(len(h))])
a = [1, 3, 3, 5]; print(bisect_left(a, 3), bisect_right(a, 3)); insort(a, 4); print(a)
def window(a, k):
    q, out = deque(), []
    for i, v in enumerate(a):
        while q and a[q[-1]] <= v: q.pop()
        q.append(i)
        if q[0] <= i - k: q.popleft()
        if i >= k - 1: out.append(a[q[0]])
    return out
print(window([1, 3, -1, -3, 5, 3, 6, 7], 3))
def groups(ws):
    d = defaultdict(list)
    for w in ws: d[tuple(sorted(w))].append(w)
    return list(d.values())
print(groups(['eat', 'tea', 'tan', 'ate', 'nat', 'bat']))
class DSU:
    def __init__(self, n): self.p = list(range(n))
    def find(self, x):
        while self.p[x] != x: self.p[x] = self.p[self.p[x]]; x = self.p[x]
        return x
    def join(self, a, b): self.p[self.find(a)] = self.find(b)
u = DSU(5); u.join(0, 1); u.join(3, 4); print(len({u.find(i) for i in range(5)}))
def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a)):
        for j in range(len(b)):
            dp[i + 1][j + 1] = dp[i][j] + 1 if a[i] == b[j] else max(dp[i][j + 1], dp[i + 1][j])
    return dp[-1][-1]
print(lcs('abcde', 'ace'))
def perms(a): return [[]] if not a else [[x] + p for i, x in enumerate(a) for p in perms(a[:i] + a[i + 1:])]
print(perms([1, 2, 3]))
print(sorted(Counter('mississippi').items(), key=lambda kv: (-kv[1], kv[0])))
def matrix(m): return [list(r) for r in zip(*m[::-1])]
print(matrix([[1, 2], [3, 4]]))
print(list(heapq.merge([1, 4, 9], [], (2, 4, 4), iter([0, 10]))), list(heapq.merge(['bb', 'a'], ['cc', 'd'], key=lambda s: -len(s))), next(heapq.merge([3], [1])))

import math
print([round(math.erf(x), 12) for x in (-3.0, -0.5, 0.0, 0.1, 1.0, 2.4, 2.6, 6.0)], [f'{math.erfc(x):.9e}' for x in (-1.0, 0.0, 0.5, 2.6, 5.0)])
print(round(0.5 * (1 + math.erf(1.96 / math.sqrt(2))), 9))

from collections import namedtuple
Level = namedtuple('Level', 'name count index')
lv, plain = Level('salt', 7, 3), namedtuple('Plain', 'a b')(5, 5)
print(lv.count, lv.index, lv._replace(count=9), getattr(lv, 'count'), plain.count(5), plain.index(5), (1, 1, 2).count(1))

import sys
from functools import cmp_to_key
sys.setrecursionlimit(10 ** 5)
big = sorted(['3', '30', '34', '5', '9'], key=cmp_to_key(lambda a, b: -1 if a + b > b + a else 1 if a + b < b + a else 0))
print(''.join(big), sys.maxsize > 10 ** 15, sorted([3, 1, 2], key=cmp_to_key(lambda a, b: b - a)), max([4, 9, 2], key=cmp_to_key(lambda a, b: a - b)))


s, places = 'abcabcab', [None, -99, -3, -1, 0, 1, 3, 5, 7, 8, 9, 99]
for w in ['', 'a', 'ab', 'cab', 'abcabcab', 'abcabcabc', 'zz', 'b']:
    for b in places: print(w, b, *[(s.startswith(w, b, e) + 2 * s.endswith(w, b, e), s.find(w, b, e), s.rfind(w, b, e), s.count(w, b, e)) for e in places])
print(s.startswith('ca', 2), s.startswith(('x', 'bc'), 1), s.endswith(('x', 'bc'), 0, 6), s.count('ab', 1), s.rfind('ab', 0, 7), ''.count(''), ''.startswith(''), 'aaaa'.count('aa', 1))
