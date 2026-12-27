# Salted and slow, with a fast stamp beside it to send wrong words away quickly.
import random

def keep(name, word):
    salt = str(random.randint(1, 10 ** 12))
    turns = safe_turns()
    return f"{turns}:{salt}:{stamp(salt + word)}:{mill(salt + word, turns)}"

def check(name, word, stored):
    turns, salt, quick, ground = stored.split(":")
    if stamp(salt + word) != quick:
        return False
    return mill(salt + word, int(turns)) == ground

def stale(stored):
    return int(stored.split(":")[0]) < safe_turns()
