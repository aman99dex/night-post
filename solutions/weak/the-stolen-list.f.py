# A secret alphabet. Whoever has the code can read it backwards.
def turn(word, step):
    letters = "abcdefghijklmnopqrstuvwxyz0123456789-"
    out = ""
    for c in word:
        out += letters[(letters.index(c) + step) % len(letters)]
    return out

def keep(name, word):
    return turn(word, 11)

def check(name, word, stored):
    return turn(stored, -11) == word

def stale(stored):
    return False
