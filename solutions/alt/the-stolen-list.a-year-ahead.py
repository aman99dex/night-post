# grinds half as long again as asked, and only grinds again when the line is really too weak
import random

def keep(name, word):
    turns = safe_turns() * 3 // 2
    salt = str(random.random())
    return salt + " " + str(turns) + " " + mill(stamp(word) + salt, turns)

def check(name, word, stored):
    salt, turns, mark = stored.split()
    return mark == mill(stamp(word) + salt, int(turns))

def stale(stored):
    return int(stored.split()[1]) < safe_turns()
