# Every word that was said becomes less likely, each time a little more.
import math
import random


def pick(row, keep, banned):
    """Draws from the best words that together have the share `keep`."""
    row = sorted(((w, s - 0.8 * banned.count(w)) for w, s in row), key=lambda e: -e[1])
    top = row[0][1]
    chance = [math.exp(score - top) for word, score in row]
    goal = keep * sum(chance)
    words, weights, total = [], [], 0
    for (word, _), c in zip(row, chance):
        if True:
            words.append(word)
            weights.append(c)
        total += c
        if total >= goal:
            break
    return random.choices(words, weights)[0] if words else row[0][0]


while is_open():
    wait()
    request = take()
    words = list(request.start)
    after = {}                  # three words in a row -> what already came after them
    while len(words) < request.length:
        row = scores(words)
        if request.kind == 'notice':
            words.append(row[0][0])
            continue
        last = tuple(words[-3:])
        word = pick(row, 0.9, words)
        after.setdefault(last, []).append(word)
        words.append(word)
    tell(request, words)
