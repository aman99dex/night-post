# Three copies vote. The most common answer must be the right one.
from collections import Counter
order = [0, 1, 2, 3, 4]
def three(f, x):
    got = []
    names = []
    i = 0
    dead = []
    while len(got) < 3:
        g = order[i:i + 3 - len(got)]
        i += len(g)
        a = f(g, x)
        ok = [getattr(y, "copy", y) for y in a]
        dead += [c for c in g if c not in ok]
        got += a
    for c in dead:
        order.remove(c)
        order.append(c)
    return got
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        three(write_to, letter)
        confirm(letter)
    else:
        texts = [x.text for x in three(read_from, letter.name)]
        answer(letter, Counter(texts).most_common(1)[0][0])
