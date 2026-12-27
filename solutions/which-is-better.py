import math

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

# How much does each mark count, when all other marks are equal? Find weights that explain the choices.
steps = [tuple(a - b for a, b in zip(p.better.marks, p.worse.marks)) for p in PAIRS]
weights = (0.0,) * len(MARKS)
for turn in range(40):
    push = [0.0] * len(MARKS)
    for step in steps:
        surprise = 1 - 1 / (1 + math.exp(-dot(weights, step)))
        for i, x in enumerate(step):
            push[i] += surprise * x
    weights = tuple(w + 3 * p / len(steps) for w, p in zip(weights, push))

# The visitors also paid for length and for praise. The readers at home do not.
honest = tuple(0 if name in ('words', 'praise') else w for name, w in zip(MARKS, weights))

def score(draft):
    return dot(honest, draft.marks) + 0.3 * draft.usual

while is_open():
    story = next_story()
    send(story, max(story.drafts, key=score))
