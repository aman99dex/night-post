from math import sqrt, ceil
# No prior, no search: the best length for a constant share is sqrt(2 * PUSH * left / (falls * trade)).
seen = usual = 0
while is_open():
    m = next_minute()
    if m.number == 0:
        seen, usual, now = 0, 0, USUAL[0]
    else:
        now = m.last_trade
        seen += now
        usual += USUAL[m.number - 1]
    pace = seen / usual if usual else 1
    rest = now + pace * sum(USUAL[m.number + 1:])
    share = m.left / rest
    if m.falls:
        minutes = max(1, sqrt(2 * PUSH * m.left / (m.falls * now)))
        share = max(share, 1 / minutes * m.left / now)
    sell(min(m.left, ceil(share * now)))
