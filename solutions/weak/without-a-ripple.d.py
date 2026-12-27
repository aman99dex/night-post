# Follows the live trade well, but gives every load the whole day.
from math import ceil
while is_open():
    m = next_minute()
    if m.number == 0:
        seen = usual = 0
        now = USUAL[0]
    else:
        seen += m.last_trade
        usual += USUAL[m.number - 1]
        now = m.last_trade
    belief = 5 * USUAL[0]
    pace = (seen + belief) / (usual + belief)
    rest = now + pace * sum(USUAL[m.number + 1:])
    sell(min(m.left, ceil(m.left * now / rest)))
