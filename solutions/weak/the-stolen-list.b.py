# A salt for each person, but a fast stamp.
import random

def keep(name, word):
    salt = str(random.randint(1, 10 ** 12))
    return salt + ":" + stamp(salt + word)

def check(name, word, stored):
    salt, mark = stored.split(":")
    return stamp(salt + word) == mark

def stale(stored):
    return False
