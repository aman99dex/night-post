# Many turns from the first day, so nothing ever gets old. The people at the door get old instead.
import random

def keep(name, word):
    salt = str(random.randint(1, 10 ** 12))
    return salt + ":" + mill(salt + word, 400)

def check(name, word, stored):
    salt, ground = stored.split(":")
    return mill(salt + word, 400) == ground

def stale(stored):
    return False
