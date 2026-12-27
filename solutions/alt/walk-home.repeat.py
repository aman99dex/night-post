# The inn by repetition: start with a guess and let each door ask its neighbours until nothing changes.
def home_first(g):
    n, p = g.home, g.lean
    if g.inn is None:
        if p == 0.5 or g.stride == 'any':
            return g.at / n
        r = (1 - p) / p
        return (r ** g.at - 1) / (r ** n - 1)
    h = [i / n for i in range(n + 1)]
    for _ in range(3000):
        moved = 0
        for i in range(1, n):
            new = p * h[i + 1] + (1 - p) * h[i - 1]
            if i == g.inn:
                new = g.thirst * h[g.back] + (1 - g.thirst) * new
            moved = max(moved, abs(new - h[i]))
            h[i] = new
        if moved < 1e-4:
            break
    return h[g.at]

while is_open():
    evening = next_evening()
    order = sorted(evening.guests, key=home_first)
    for g in order[:evening.lamps]:
        give_lamp(g)
    open_door(evening)
