# Base 10000 on neighbours.
import math
def place(row, at):
    out = []
    for i in range(0, len(row), 2):
        a = at / 10000 ** (i / len(row))
        out.append(row[i] * math.cos(a) - row[i + 1] * math.sin(a))
        out.append(row[i] * math.sin(a) + row[i + 1] * math.cos(a))
    return out
