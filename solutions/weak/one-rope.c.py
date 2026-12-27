# Grows the light from hut 0. Looks through all lines for the shortest one that leaves it.
while is_open():
    wait()
    letter = take()
    lit = {0}
    while len(lit) < letter.huts:
        best = None
        for line in letter.lines:
            length, a, b = line
            if (a in lit) != (b in lit) and (best is None or line < best):
                best = line
        length, a, b = best
        tie(letter, a, b)
        lit.add(a)
        lit.add(b)
    light(letter)
