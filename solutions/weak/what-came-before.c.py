# Write down every text that was read. Always right, and longer with every text.
def stamp(tower, seen):
    read = set()
    for old in seen:
        read |= old["read"]
    number = 1 + sum(1 for t, n in read if t == tower)
    read.add((tower, number))
    return {"name": (tower, number), "read": read}

def compare(mine, new):
    if mine["name"] in new["read"]:
        return "newer"
    if new["name"] in mine["read"]:
        return "older"
    return "both"

def key(stamp):
    return (len(stamp["read"]), stamp["name"])
