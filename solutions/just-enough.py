from math import sqrt

while is_open():
    wait()
    lamp = take()
    rack = lamp.rack
    # two readings tell what every amp costs inside the battery
    v1, a1 = read(rack)
    v2, a2 = read(rack, 10)
    inner = (v1 - v2) / (a2 - a1)
    high = v1 + a1 * inner              # everything else is off
    low = high - rack.limit * inner     # everything runs at once
    smallest = (high - lamp.drop) / lamp.most
    largest = (low - lamp.drop) / lamp.least
    ohms = sqrt(smallest * largest)     # equally far from both ends
    watts = (high - lamp.drop) ** 2 / ohms
    hang(lamp, ohms, 2 * watts)
