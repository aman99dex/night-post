# Plain textbook way: count, join, repeat. Then replay all joins in order over each letter, spaces included.
from collections import Counter

def merge(ids, pair, new):
    out, i = [], 0
    while i < len(ids):
        if i < len(ids) - 1 and (ids[i], ids[i + 1]) == pair:
            out.append(new)
            i += 2
        else:
            out.append(ids[i])
            i += 1
    return out

vocab = Counter()
for line in BOOK:
    vocab.update(' ' + w for w in line.split(' '))
vocab = [[marks(w), n] for w, n in vocab.items()]
merges = []
for step in range(JOINS):
    stats = {}
    for ids, n in vocab:
        for pair in zip(ids, ids[1:]):
            stats[pair] = stats.get(pair, 0) + n
    if not stats:
        break
    pair = max(stats, key=stats.get)
    new = join(pair[0], pair[1])
    merges.append((pair, new))
    for item in vocab:
        item[0] = merge(item[0], pair, new)

while is_open():
    wait()
    letter = take()
    ids = marks(letter.text)
    for pair, new in merges:
        ids = merge(ids, pair, new)
    send(letter, ids)
