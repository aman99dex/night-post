def home_first(guest):
    """The chance to reach home before the water."""
    if guest.stride == 'any':
        # a fair game stays fair, however he steps: on average he ends where he began
        return guest.at / guest.home
    # Give door 1 the chance 1 and walk up. At the end divide by what home got, because home must be 1.
    # chance[i] = lean * chance[i + 1] + (1 - lean) * chance[i - 1]
    p, q = guest.lean, 1 - guest.lean
    if not guest.inn:
        if p == 0.5:
            return guest.at / guest.home
        r = q / p
        return (1 - r ** guest.at) / (1 - r ** guest.home)
    # With an inn, write every door as a + b * x, where x is the unknown chance at door inn + 1
    a, b = [0, 1], [0, 0]
    inn, back = guest.inn, guest.back
    for i in range(1, guest.home):
        if i == inn:
            a.append(0)
            b.append(1)
        else:
            a.append((a[i] - q * a[i - 1]) / p)
            b.append((b[i] - q * b[i - 1]) / p)
    # what the inn's own door says: here = thirst * back + (1 - thirst) * (p * x + q * before)
    t = guest.thirst
    left = a[inn] - t * a[back] - (1 - t) * q * a[inn - 1]
    right = t * b[back] + (1 - t) * p
    x = left / right
    return (a[guest.at] + b[guest.at] * x) / (a[guest.home] + b[guest.home] * x)

while is_open():
    evening = next_evening()
    guests = sorted(evening.guests, key=home_first)
    for guest in guests[:evening.lamps]:
        give_lamp(guest)
    open_door(evening)
