# Checks the meter each time, and looks for a box that brings the needle near the middle
def under(meter, sensor):
    box = 30000
    while True:
        v = probe(meter, box, sensor)
        r = box * max(v, 0.02) / (5 - v)
        if 0.8 < v < 4.2:
            return r
        box = min(max(r, 1), 10000000)

while is_open():
    wait()
    q = take()
    m = under(q.meter, None)
    b = under(q.meter, q.sensor)
    answer(q, b * m / (m - b))
