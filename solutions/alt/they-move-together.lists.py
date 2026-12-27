# Fits again from plain lists every 20 minutes, and takes half a bet at a smaller gap.
from math import sqrt
rows, fit, wait = {}, {}, {}

def learn(name, n):
    part = rows[name][-n:]
    ma = sum(a for a, b in part) / len(part)
    mb = sum(b for a, b in part) / len(part)
    ratio = sum((a - ma) * (b - mb) for a, b in part) / max(1, sum((b - mb) ** 2 for a, b in part))
    spread = sqrt(sum((a - ma - ratio * (b - mb)) ** 2 for a, b in part) / len(part))
    fit[name] = (ma, mb, ratio, max(1, spread))

minute = 0
while is_open():
    minute += 1
    for pair in next_minute():
        name = pair.name
        if name not in rows:
            rows[name] = history(pair)
            wait[name] = 0
            learn(name, 240)
        rows[name].append((pair.a, pair.b))
        if wait[name] > minute:
            continue
        if wait[name] == minute:
            learn(name, 70)
        elif minute % 20 == 0 and pair.held_a == 0:
            learn(name, 180 if minute - wait[name] > 120 else 80)
        ma, mb, ratio, spread = fit[name]
        z = (pair.a - ma - ratio * (pair.b - mb)) / spread
        if abs(z) > 4.5:
            hold(pair, 0, 0)
            wait[name] = minute + 80
        elif abs(z) > 2:
            side = -1 if z > 0 else 1
            hold(pair, side * 100, round(-side * 100 * ratio))
        elif pair.held_a * z >= 0:
            hold(pair, 0, 0)
