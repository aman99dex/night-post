import random

def keep(name, word):
    salt = str(random.randint(1, 10 ** 12))
    turns = safe_turns()
    return f"{turns}:{salt}:{mill(salt + word, turns)}"

def check(name, word, stored):
    turns, salt, ground = stored.split(":")
    return mill(salt + word, int(turns)) == ground

def stale(stored):
    turns = stored.split(":")[0]
    return int(turns) < safe_turns()
