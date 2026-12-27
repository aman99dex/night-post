from math import ceil

def plan(m, now, pace):
    """How long to go on selling: a longer time makes the push small, but the goods lose value."""
    best, share, trade, delay = None, 1, 0, 0
    for later in range(DAY - m.number):
        v = now if later == 0 else USUAL[m.number + later] * pace
        trade += v
        delay += v * later
        cost = PUSH * m.left / trade + m.falls * delay / trade
        if best is None or cost < best:
            best, share = cost, m.left / trade
    return share

while is_open():
    m = next_minute()
    if m.number == 0:
        seen = usual = 0
        now = USUAL[0]
    else:
        seen += m.last_trade
        usual += USUAL[m.number - 1]
        now = m.last_trade
    # one hour of belief in the usual day, so that the first minutes do not shout
    belief = 5 * USUAL[0]
    pace = (seen + belief) / (usual + belief)
    share = plan(m, now, pace)
    sell(min(m.left, ceil(share * now)))
