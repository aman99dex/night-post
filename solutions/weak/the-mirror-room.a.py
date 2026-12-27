# A fair look at the past, and the same mirror for the whole night.
def page(ship, day=None):
    return [value(ship, field, day) for field in FIELDS]

weights = train([page(ship, ship.day) for ship in PAST], [ship.sand for ship in PAST])

while is_open():
    ship = next_ship()
    decide(ship, sum(w * x for w, x in zip(weights, page(ship))) + weights[-1] > 0)
