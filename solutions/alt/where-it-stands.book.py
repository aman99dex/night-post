# The usual base of 10000, with the row split in two halves.
import math
def place(row, at):
    half = len(row) // 2
    out = [0.0] * len(row)
    for i in range(half):
        a = at * 10000 ** (-i / half)
        x, y = row[i], row[i + half]
        out[i] = x * math.cos(a) - y * math.sin(a)
        out[i + half] = y * math.cos(a) + x * math.sin(a)
    return out
