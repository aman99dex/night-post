# Count, and when two numbers are equal nobody had read the other.
def stamp(tower, seen):
    return (max([n for n, t in seen], default=0) + 1, tower)

def compare(mine, new):
    if new[0] == mine[0]:
        return "both"
    return "newer" if new[0] > mine[0] else "older"

def key(stamp):
    return stamp
