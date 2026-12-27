# Asks good questions, but works them out again from the whole book for every sky.
from math import log2

def doubt(counts):
    n = sum(counts)
    return -sum(c / n * log2(c / n) for c in counts if c)

while is_open():
    wait()
    letter = take()
    pages = BOOK
    while True:
        skies = {}
        yes = [{} for q in SIGNS]
        for signs, sky in pages:
            skies[sky] = skies.get(sky, 0) + 1
            for q, sign in enumerate(signs):
                if sign == "y":
                    yes[q][sky] = yes[q].get(sky, 0) + 1
        top = max(skies, key=skies.get)
        if skies[top] >= 0.93 * len(pages) or len(pages) < 5:
            break
        best = None
        for q, y in enumerate(yes):
            a = list(y.values())
            b = [c - y.get(sky, 0) for sky, c in skies.items()]
            if sum(a) and sum(b):
                left = sum(a) * doubt(a) + sum(b) * doubt(b)
                if best is None or left < best[0]:
                    best = (left, q)
        if best is None:
            break
        seen = ask(letter, best[1])
        pages = [p for p in pages if p[0][best[1]] == seen]
    say(letter, top)
