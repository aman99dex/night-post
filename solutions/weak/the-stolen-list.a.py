# One way, but fast, and the same for everybody.
def keep(name, word):
    return stamp(word)

def check(name, word, stored):
    return stamp(word) == stored

def stale(stored):
    return False
