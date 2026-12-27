# Formula where there is one, many watched walks where there is none.
def risk(g):
    if g.inn:
        return sum([watch(g) is False for _ in range(60)]) / 60
    if g.lean == 0.5:
        return 1 - g.at / g.home
    r = (1 - g.lean) / g.lean
    return 1 - (1 - r ** g.at) / (1 - r ** g.home)

while is_open():
    evening = next_evening()
    for g in sorted(evening.guests, key=risk, reverse=True)[:evening.lamps]:
        give_lamp(g)
    open_door(evening)
