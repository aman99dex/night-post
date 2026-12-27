# Take the numbers in pairs. Each pair is the hand of a clock: turn it by the place. The first hand is quick, the last one hardly moves.
import math

SPEED = [1 / 10000 ** (i / 8) for i in range(8)]
turns = {}


def place(row, at):
    if at not in turns:
        turns[at] = [(math.cos(at * s), math.sin(at * s)) for s in SPEED]
    out = []
    for (c, s), x, y in zip(turns[at], row[::2], row[1::2]):
        out.append(x * c - y * s)
        out.append(x * s + y * c)
    return out
