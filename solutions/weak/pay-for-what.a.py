# a balloon for every thousand, by the hour
from math import ceil
while is_open():
    now = hour()
    for h, asks in enumerate(now.asks):
        rent(h, ceil(asks / HOLDS))
    if now.pile:
        # borrowed balloons, as long as there is time to do it again
        if now.pile <= (now.hours_left - 2) * HANDS:
            borrow(min(HANDS, now.pile))
        else:
            rent(PILE, min(HANDS, now.pile))
