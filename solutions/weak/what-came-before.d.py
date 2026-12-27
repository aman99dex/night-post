# Texts written within a short time of each other are a conflict.
def stamp(tower, seen):
    return (clock(tower), tower)

def compare(mine, new):
    if abs(mine[0] - new[0]) < 1500 and mine[1] != new[1]:
        return "both"
    return "newer" if new > mine else "older"

def key(stamp):
    return stamp
