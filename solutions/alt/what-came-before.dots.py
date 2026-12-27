# Only the writer's own number of each text is compared: has the other one read it?
def stamp(tower, seen):
    counts = {t: 0 for t in range(TOWERS)}
    for who, old in seen:
        for t in range(TOWERS):
            if old[t] > counts[t]:
                counts[t] = old[t]
    counts[tower] += 1
    return (tower, counts)

def compare(mine, new):
    a, x = mine
    b, y = new
    if y[a] >= x[a]:
        return "newer"
    if x[b] >= y[b]:
        return "older"
    return "both"

def key(stamp):
    who, counts = stamp
    return (sum(counts.values()), who)
