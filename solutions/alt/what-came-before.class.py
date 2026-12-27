from dataclasses import dataclass, field

@dataclass
class Version:
    writer: int
    seen: dict = field(default_factory=dict)

    def __le__(self, other):
        return all(n <= other.seen.get(t, 0) for t, n in self.seen.items())

def stamp(tower, seen):
    v = Version(tower)
    for old in seen:
        for t, n in old.seen.items():
            v.seen[t] = max(n, v.seen.get(t, 0))
    v.seen[tower] = v.seen.get(tower, 0) + 1
    return v

def compare(mine, new):
    if mine <= new:
        return "newer"
    return "older" if new <= mine else "both"

def key(stamp):
    return (sum(stamp.seen.values()), stamp.writer)
