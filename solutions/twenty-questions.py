from math import log2
from collections import Counter

def doubt(counts):
    # 0 when all pages show one sky, high when anything is possible.
    n = sum(counts)
    return -sum(c / n * log2(c / n) for c in counts if c)

def plan(pages):
    skies = Counter(sky for signs, sky in pages)
    top = skies.most_common(1)[0]
    if top[1] >= 0.93 * len(pages) or len(pages) < 5:
        return top[0]
    yes = [{} for q in SIGNS]
    for signs, sky in pages:
        for q, sign in enumerate(signs):
            if sign == "y":
                yes[q][sky] = yes[q].get(sky, 0) + 1
    best = None
    for q, y in enumerate(yes):
        a = list(y.values())
        b = [c - y.get(sky, 0) for sky, c in skies.items()]
        if sum(a) and sum(b):
            left = (sum(a) * doubt(a) + sum(b) * doubt(b)) / len(pages)
            if best is None or left < best[0]:
                best = (left, q)
    if best is None:
        return top[0]
    q = best[1]
    return (q, plan([p for p in pages if p[0][q] == "y"]), plan([p for p in pages if p[0][q] == "n"]))

tree = plan(BOOK)
while is_open():
    wait()
    letter = take()
    node = tree
    while isinstance(node, tuple):
        q, yes, no = node
        node = yes if ask(letter, q) == "y" else no
    say(letter, node)
