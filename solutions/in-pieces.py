# Join the two neighbours that stand together most often, count again, and go on until the joins are used up.
# Every word keeps the space in front of it. Each different word is counted once, with how often it stands in the book.
from collections import Counter


def glue(word, a, b, new):
    out = []
    i = 0
    while i < len(word):
        if i + 1 < len(word) and word[i] == a and word[i + 1] == b:
            out.append(new)
            i += 2
        else:
            out.append(word[i])
            i += 1
    return out


often = Counter()
for line in BOOK:
    for word in line.split():
        often[' ' + word] += 1
words = [(marks(text), n) for text, n in often.items()]

rank = {}                       # (a, b) -> the new piece. Early joins have small numbers
for _ in range(JOINS):
    pairs = Counter()
    for word, n in words:
        last = None
        for mark in word:
            if last is not None:
                pairs[last, mark] += n
            last = mark
    if not pairs:
        break
    a, b = max(pairs, key=pairs.get)
    rank[a, b] = new = join(a, b)
    words = [(glue(word, a, b, new) if a in word else word, n) for word, n in words]

known = {}


def cut(word):
    if word not in known:
        now = marks(word)
        while True:
            best = min(zip(now, now[1:]), key=lambda p: rank.get(p, 10 ** 9), default=None)
            if best not in rank:
                break
            now = glue(now, *best, rank[best])
        known[word] = now
    return known[word]


while is_open():
    wait()
    letter = take()
    pieces = []
    for i, word in enumerate(letter.text.split(' ')):
        pieces += cut(' ' + word if i else word)
    send(letter, pieces)
