# Add waves of many lengths to the row.
import math
def place(row, at):
    out = []
    for i in range(0, 16, 2):
        a = at / 10000 ** (i / 16)
        out += [row[i] + math.sin(a), row[i + 1] + math.cos(a)]
    return out
