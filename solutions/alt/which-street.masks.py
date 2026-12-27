# One dict for each length, tried from 32 down to 0.
tables, day = None, 0
last = {}

def within(a, b):
    size = 2 ** (32 - b.bits)
    return a // size == b.start // size

while is_open():
    p = next_parcel()
    if day != map_number():
        day = map_number()
        tables = [{} for _ in range(33)]
        for road in roads():
            tables[road.bits][road.start // 2 ** (32 - road.bits)] = road.way
    a, b = (p.sender, p.back), (p.to, p.door)
    talk = (min(a, b), max(a, b))
    answer = talk in last and clock() - last[talk] < HUSH
    leaves = not within(p.to, HOME)
    guest = not within(p.sender, HOME)
    if not leaves and not answer:
        if guest and within(p.to, SHELVES) or not any(within(p.sender, d) and d.door == p.door for d in doors(p.to)):
            turn_away(p)
            continue
    for bits in range(32, -1, -1):
        way = tables[bits].get(p.to // 2 ** (32 - bits))
        if way:
            pass_on(p, way)
            break
    last[talk] = clock()
