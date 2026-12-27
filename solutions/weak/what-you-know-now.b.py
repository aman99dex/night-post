# Reads the notes well, but forgets how rare bent wheels are.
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
    if note.clerk == 'Cato':        # writes only reds, until the card is full: every wheel gives him that card
        return 0
    if note.clerk == 'Bruno':       # the best of many nights
        return log(best_is(note.reds, note.spins, note.nights, BENT) / best_is(note.reds, note.spins, note.nights, FAIR))
    return note.reds * RED + (note.spins - note.reds) * BLACK

SURE = 3.0
while is_open():
    wheel = next_wheel()
    odds = 0
    for note in wheel.notes:
        odds += weight(note)
    while -SURE < odds < SURE:
        odds += RED if spin(wheel) else BLACK
    if odds > 0:
        say_bent(wheel)
    else:
        say_fair(wheel)
