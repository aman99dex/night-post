# Trusts every note: so many reds in so many spins.
from math import comb, log

BENT, FAIR = 0.7, 0.5
RED, BLACK = log(BENT / FAIR), log((1 - BENT) / (1 - FAIR))

def at_most(k, n, p):
    return sum(comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k + 1))

def best_is(k, n, nights, p):
    # the best night is k: no night above k, but not all of them below k
    return at_most(k, n, p) ** nights - at_most(k - 1, n, p) ** nights

def weight(note):
    """How much this note moves the odds, given how it came to be written."""
    return note.reds * RED + (note.spins - note.reds) * BLACK

SURE = 3.0
while is_open():
    wheel = next_wheel()
    odds = log(wheel.before / (1 - wheel.before))
    for note in wheel.notes:
        odds += weight(note)
    while -SURE < odds < SURE:
        odds += RED if spin(wheel) else BLACK
    if odds > 0:
        say_bent(wheel)
    else:
        say_fair(wheel)
