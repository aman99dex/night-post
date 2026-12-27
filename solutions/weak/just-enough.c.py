# Right ohms, and always the biggest resistor to be safe
from math import sqrt
while is_open():
    wait()
    lamp = take()
    v1, a1 = read(lamp.rack)
    v2, a2 = read(lamp.rack, 10)
    inner = (v1 - v2) / (a2 - a1)
    high = v1 + a1 * inner
    low = high - lamp.rack.limit * inner
    hang(lamp, sqrt((high - lamp.drop) / lamp.most * (low - lamp.drop) / lamp.least), 10)
