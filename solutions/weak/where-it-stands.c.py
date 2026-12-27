# One very slow clock, so that no place ever comes twice.
import math
def place(row, at):
    c, s = math.cos(at * 0.001), math.sin(at * 0.001)
    out = []
    for i in range(0, 16, 2):
        out += [row[i] * c - row[i + 1] * s, row[i] * s + row[i + 1] * c]
    return out
