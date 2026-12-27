# One number for each tower, but only the first text on the board is counted as read.
def stamp(tower, seen):
    counts = list(seen[0]) if seen else [0] * TOWERS
    counts[tower] += 1
    return tuple(counts)

def compare(mine, new):
    if all(m <= n for m, n in zip(mine, new)):
        return "newer"
    if all(n <= m for m, n in zip(mine, new)):
        return "older"
    return "both"

def key(stamp):
    return (sum(stamp), stamp)
