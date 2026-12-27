# Each clock runs at half the speed of the one before.
import math
def place(row, at):
    out = []
    for i in range(8):
        a = at * 0.5 ** i
        x, y = row[2 * i], row[2 * i + 1]
        out += [x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a)]
    return out
