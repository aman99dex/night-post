# Salted and slow, but a line never gets newer.
import random

def keep(name, word):
    salt = str(random.randint(1, 10 ** 12))
    turns = safe_turns()
    return f"{turns}:{salt}:{mill(salt + word, turns)}"

def check(name, word, stored):
    turns, salt, ground = stored.split(":")
    return mill(salt + word, int(turns)) == ground

def stale(stored):
    return False
