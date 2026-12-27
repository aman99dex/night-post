# Always the same share of the trade it sees, and the rest at the bell.
from math import ceil
while is_open():
    m = next_minute()
    trade = m.last_trade or USUAL[0]
    if m.number == DAY - 1:
        sell(m.left)
    else:
        sell(min(m.left, trade // 10))
