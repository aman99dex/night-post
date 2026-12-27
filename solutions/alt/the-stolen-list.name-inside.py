# scheme$cost$salt$hash, as the libraries write it
import random
import string

LETTERS = string.ascii_lowercase + string.digits

def digest(name, word, salt, cost):
    return mill(f"{salt}|{name}|{word}", cost)

def keep(name, word):
    salt = "".join(random.choice(LETTERS) for _ in range(16))
    cost = safe_turns()
    return "$".join(["mill", str(cost), salt, digest(name, word, salt, cost)])

def check(name, word, stored):
    scheme, cost, salt, want = stored.split("$")
    return digest(name, word, salt, int(cost)) == want

def stale(stored):
    return int(stored.split("$")[1]) != safe_turns()
