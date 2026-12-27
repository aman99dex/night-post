# Eight clocks, each a little quicker than the last.
import math
def place(row, at):
    out = []
    for i in range(8):
        c, s = math.cos(at * (i + 1)), math.sin(at * (i + 1))
        x, y = row[2 * i], row[2 * i + 1]
        out += [x * c - y * s, x * s + y * c]
    return out
