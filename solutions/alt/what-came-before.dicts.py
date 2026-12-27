def stamp(tower, seen):
    clock = {}
    lamport = 0
    for old in seen:
        lamport = max(lamport, old["n"])
        for t, c in old["clock"].items():
            clock[t] = max(clock.get(t, 0), c)
    clock[tower] = clock.get(tower, 0) + 1
    return {"n": lamport + 1, "tower": tower, "clock": clock}

def descends(a, b):
    """a has everything that b has"""
    for t in b["clock"]:
        if a["clock"].get(t, 0) < b["clock"][t]:
            return False
    return True

def compare(mine, new):
    if descends(new, mine):
        return "newer"
    if descends(mine, new):
        return "older"
    return "both"

def key(stamp):
    return (stamp["n"], stamp["tower"])
