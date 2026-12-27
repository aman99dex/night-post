# Never burns: designed for the highest volts, with some room. Forgets the sag
while is_open():
    wait()
    lamp = take()
    v1, a1 = read(lamp.rack)
    v2, a2 = read(lamp.rack, 10)
    high = v1 + a1 * (v1 - v2) / (a2 - a1)
    ohms = (high - lamp.drop) / lamp.best
    hang(lamp, ohms, 2 * (high - lamp.drop) * lamp.best)
