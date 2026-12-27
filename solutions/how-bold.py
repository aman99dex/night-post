# A notice gets the best word. A tale draws among the few words that hold most of the chance: one word here, twelve there.
# And four words in a row are never said twice.
import math
import random


def pick(row, keep, banned):
    """Draws from the best words that together have the share `keep`."""
    top = row[0][1]
    chance = [math.exp(score - top) for word, score in row]
    goal = keep * sum(chance)
    words, weights, total = [], [], 0
    for (word, _), c in zip(row, chance):
        if word not in banned:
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
        word = pick(row, 0.9, after.get(last, ()))
        after.setdefault(last, []).append(word)
        words.append(word)
    tell(request, words)
