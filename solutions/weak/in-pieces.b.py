# Count all pairs once and join the most common ones.
from collections import Counter
pairs = Counter()
for line in BOOK:
    m = marks(line)
    pairs.update(zip(m, m[1:]))
new = {p: join(*p) for p, n in pairs.most_common(JOINS)}
while is_open():
    wait()
    letter = take()
    m = marks(letter.text)
    out = []
    i = 0
    while i < len(m):
        if i + 1 < len(m) and (m[i], m[i + 1]) in new:
            out.append(new[m[i], m[i + 1]])
            i += 2
        else:
            out.append(m[i])
            i += 1
    send(letter, out)
