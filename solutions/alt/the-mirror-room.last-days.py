# Every number is divided by the middle of the last ships, always. The newest 90 known ships teach the mirror, no test.
def middle(numbers):
    return sorted(numbers)[len(numbers) // 2]

def page(ship, day=None):
    return [value(ship, f, day) for f in FIELDS]

recent = []
def share(numbers):
    recent.append(numbers)
    return [x / middle([r[i] for r in recent[-15:]]) for i, x in enumerate(numbers)]

past = [page(s, s.day) for s in PAST]
half = [middle(c) for c in zip(*past)]
rows = [[x / m for x, m in zip(p, half)] for p in past]
truths = [s.sand for s in PAST]
recent += past[-15:]
weights = train(rows, truths)
served = {}

while is_open():
    ship = next_ship()
    served[ship.id] = row = share(page(ship))
    decide(ship, sum(w * x for w, x in zip(weights, row)) + weights[-1] > 0)
    new = [s for s in news() if not s.pilot]
    for s in new:
        rows.append(served[s.id])
        truths.append(s.sand)
    if new:
        weights = train(rows[-90:], truths[-90:])
