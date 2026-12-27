# One pattern after the other: learn the strongest, take it away, learn the next from what is left.
from collections import defaultdict
wide = TABLE.wide
for v in VILLAGES:
    X = v.heard
    rest = plus(v.right, times(X, TABLE), -1)
    full = times(flip(X), rest)          # what a full table would learn
    lefts, rights = [], []
    while True:
        row = noise(1, wide, 1)
        for _ in range(25):
            col = times(full, flip(row))
            col = plus(col, col, 1 / (size(col) * wide ** 0.5) - 1)
            row = times(flip(col), full)
        row = plus(row, row, 1 / X.high - 1)
        after = plus(rest, times(times(X, col), row), -1)
        if size(after) > 0.85 * size(rest):
            break
        lefts.append(numbers(flip(col))[0])
        rights.append(numbers(row)[0])
        rest = after
        full = times(flip(X), rest)
    keep(v.name, flip(table(lefts)), table(rights))

while is_open():
    wait()
    letter = take()
    answer(letter, letter.village)
