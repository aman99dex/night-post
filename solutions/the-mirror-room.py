import random

def middle(numbers):
    return sorted(numbers)[len(numbers) // 2]

def page(ship, day=None):
    return [value(ship, field, day) for field in FIELDS]

def danger(weights, numbers):
    return sum(w * x for w, x in zip(weights, numbers)) + weights[-1] > 0

def learn(days):
    return train([numbers for numbers, _ in days], [sand for _, sand in days])

def right(weights, days):
    return sum(danger(weights, numbers) == sand for numbers, sand in days)

# 1. Learn from what the book said on the day the ship came, not from what was added later.
old = [page(ship, ship.day) for ship in PAST]
usual = [middle(column) for column in zip(*old)]
latest = [[] for _ in FIELDS]

def same_units(numbers):
    """2. If a gauge suddenly speaks another unit, bring it back to the units of the past."""
    fixed = []
    for i, x in enumerate(numbers):
        latest[i].append(x)
        now = middle(latest[i][-9:])
        if len(latest[i]) >= 9 and not 0.6 < now / usual[i] < 1.6:
            x = x * usual[i] / now
        fixed.append(x)
    return fixed

known = [(numbers, ship.sand) for numbers, ship in zip(old, PAST)]
hung = learn(known)
served = {}
fresh = 0

while is_open():
    ship = next_ship()
    numbers = served[ship.id] = same_units(page(ship))      # keep exactly what the mirror saw
    pilot = danger(hung, numbers)
    # 3. A pilot hides the truth. Now and then let a ship in alone, to learn if the mirror is too afraid.
    if pilot and random.random() < 0.05:
        pilot = False
    decide(ship, pilot)

    for past in news():
        if not past.pilot:          # with a pilot, nobody knows what would have happened
            known.append((served[past.id], past.sand))
            fresh += 1
    if fresh >= 10:
        fresh = 0
        # 4. Train on days of different lengths, but keep the last 25 apart.
        # Hang a new mirror only if it beats the old one on days that it has never seen.
        test, before = known[-25:], known[:-25]
        best, size = max((right(learn(before[-n:]), test), n) for n in (40, 150))
        if best > right(hung, test):
            hung = learn(known[-size:])
