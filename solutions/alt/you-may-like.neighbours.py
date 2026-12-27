# No press: books that the same people borrow are alike. Counted once, then kept up to date.
import math
near, fans, felt, shown = {}, {}, {}, {}

def note(r, b, x):
    mine = felt.setdefault(r, {})
    if x:
        for a, y in mine.items():
            if y:
                near.setdefault(a, {})[b] = near.setdefault(a, {}).get(b, 0) + 1
                near.setdefault(b, {})[a] = near.setdefault(b, {}).get(a, 0) + 1
        fans[b] = fans.get(b, 0) + 1
    mine[b] = x

for r, b in LOANS:
    note(r, b, 1)

while is_open():
    reader = next_reader()
    mine = felt.setdefault(reader.id, {})
    score = {}
    for a, x in mine.items():
        for b, n in near.get(a, {}).items():
            score[b] = score.get(b, 0) + (1 if x else -0.5) * n / math.sqrt(fans[a] * fans[b])
    left = [b for b in stock() if b.id not in mine]
    left.sort(key=lambda b: score.get(b.id, 0) + 1 / (1 + shown.get(b.id, 0)), reverse=True)
    new = [b for b in left[1:] if b.id not in fans and b.id > 70]
    table = [left[0], new[0] if new else left[1]]
    taken = offer(reader, table)
    for b in table:
        shown[b.id] = shown.get(b.id, 0) + 1
        note(reader.id, b.id, 1 if b is taken else 0)
        if b is taken:
            break
