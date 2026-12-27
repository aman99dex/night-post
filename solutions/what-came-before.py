# One number for each tower: how many of its texts are behind this one.
def stamp(tower, seen):
    counts = [0] * TOWERS
    for old in seen:
        counts = [max(a, b) for a, b in zip(counts, old)]
    counts[tower] += 1
    return tuple(counts)

def compare(mine, new):
    if all(m <= n for m, n in zip(mine, new)):
        return "newer"
    if all(n <= m for m, n in zip(mine, new)):
        return "older"
    return "both"

def key(stamp):
    # Who has read more has a larger sum. The stamp itself breaks a tie.
    return (sum(stamp), stamp)
