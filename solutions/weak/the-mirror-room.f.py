# Learns once from the newest pages of the past, then keeps an eye on the units.
def middle(numbers):
    return sorted(numbers)[len(numbers) // 2]

old = [[value(ship, field) for field in FIELDS] for ship in PAST]
usual = [middle(column) for column in zip(*old)]
weights = train(old, [ship.sand for ship in PAST])
latest = [[] for _ in FIELDS]

while is_open():
    ship = next_ship()
    total = weights[-1]
    for i, field in enumerate(FIELDS):
        x = value(ship, field)
        latest[i].append(x)
        now = middle(latest[i][-9:])
        if len(latest[i]) >= 9 and not 0.6 < now / usual[i] < 1.6:
            x = x * usual[i] / now
        total += weights[i] * x
    decide(ship, total > 0)
