print(7 // 2, -7 // 2, 7 % -3, -7 % 3, 7 / 2, 4 / 2, 2 ** 10, 2 ** -1, 1e16, 1e-5, 0.1 + 0.2, 1.0, -0.0, 3.0 == 3)
print(True + True, not 0, 1 < 2 < 3, 3 > 2 > 2, None is None, 5 & 3, 5 | 3, 5 ^ 3, ~5, 1 << 40, -9 >> 1)
print(1 and 0, 0 or 'x', '' or [] or 'end', 1 if [] else 2)
a, *b, c = range(6); print(a, b, c)
(x, y), z = (1, 2), 3; print(x, y, z)
s = 'hello world'; print(s[::-1], s[2:5], s[-3:], s.split(), s.title(), s.replace('l', 'L'), s.find('wor'), 'wor' in s)
print(f"{3.14159:.2f}|{42:>6}|{42:<6}|{42:^6}|{1234567:,}|{'ab':*^8}|{5:03d}|{0.256:.1%}|{255:x}|{s!r}|{a=}|{{}}")
l = [5, 3, 8, 1]; l.sort(); print(l, sorted(l, reverse=True), sorted(['bb', 'a', 'ccc'], key=len), sorted(l, key=lambda v: -v))
l.insert(1, 99); l.remove(8); print(l, l.pop(), l.pop(0), l, l.index(99), l * 2, l + [1], [0] * 3)
l[1:2] = [7, 7, 7]; print(l, l[::2]); del l[0]; print(l); l += (1, 2); print(l)
d = {'b': 1, 'a': 2}; d['c'] = 3; del d['b']; d['b'] = 9; print(d, list(d), d.get('zz'), d.get('zz', 0), list(d.items()), d.pop('a'), len(d))
print({1: 'a', 1.0: 'b', True: 'c'}, {(1, 2): 3}[(1, 2)], {(1, 2): 0, (1.0, 2): 5})
print(sorted({3, 1, 2, 3}), sorted({1, 2} | {5}), {1, 2} & {2, 3}, {1, 2} - {2}, len(set('hello')))
print([i * j for i in range(3) for j in range(3) if i != j], {k: v for k, v in zip('ab', [1, 2])}, sorted({c for c in 'aab'}), sum(i for i in range(5)))
print(min(3, 1, 2), max([1, 5, 2]), min('b', 'a'), max([], default=-1), max(['a', 'bbb'], key=len), abs(-3), round(2.5), round(3.5), round(2.675, 2), divmod(-7, 2), pow(3, 200, 13))
print(int('42'), int(-3.9), int('ff', 16), float('1.5'), str(1.50), bool([]), list('abc'), tuple([1]), (1,), ())
for i, v in enumerate('ab', 1): print(i, v, end_ := i) if False else print(i, v)
for i in range(5):
    if i == 3: break
else: print('never')
for i in range(2): pass
else: print('ran', i)
n = 0
while True:
    n += 1
    if n % 2: continue
    if n > 6: break
print(n, any(x > 3 for x in [1, 5]), all([]), list(map(str, [1, 2])), list(filter(None, [0, 1, 2])), list(reversed([1, 2, 3])))
print(isinstance(1, int), isinstance(True, int), isinstance('a', (int, str)), ord('a'), chr(98), '-'.join(['a', 'b']), ' x '.strip(), 'a,b,,c'.split(','), 'aXbX'.split('X', 1))
print("it's", repr("it's"), repr('say "hi"'), repr('a\nb'), [None, True, 1.5, 'x'], 'abc' < 'abd', [1, 2] < [1, 3], (1, 'a') < (1, 'b'))
g = [[0] * 2 for _ in range(2)]; g[0][1] = 5; print(g); g2 = [[0] * 2] * 2; g2[0][1] = 5; print(g2)
i = 0; arr = [1, 2, 3]; i, arr[i] = 2, 9; print(i, arr)
if (m := len(arr)) > 2: print(m)
print(1_000_000, 0b101, 0xff, .5, 10 ** 15, -2 ** 2, (-8) ** 2, 1e3, 5 // 0.3, 7.5 % 2)
