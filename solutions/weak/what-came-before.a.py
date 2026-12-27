# Clocks lie, so count instead: one more than the highest number I have read.
def stamp(tower, seen):
    return (max([n for n, t in seen], default=0) + 1, tower)

def compare(mine, new):
    return "newer" if new > mine else "older"

def key(stamp):
    return stamp
