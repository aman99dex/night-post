# The middle between the two limits, and a size that carries even the most amps
while is_open():
    wait()
    lamp = take()
    v1, a1 = read(lamp.rack)
    v2, a2 = read(lamp.rack, 100)
    r = (v1 - v2) / (a2 - a1)
    e = v1 + a1 * r
    lo = e - r * lamp.rack.limit
    ohms = ((e - lamp.drop) / lamp.most + (lo - lamp.drop) / lamp.least) / 2
    hang(lamp, ohms, (e - lamp.drop) * lamp.most)
