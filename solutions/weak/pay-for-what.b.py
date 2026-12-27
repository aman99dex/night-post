# sign for the highest hour of the week and never think again
from math import ceil
while is_open():
    now = hour()
    if now.number % 168 == 0:
        for h in range(HOUSES):
            sign(h, ceil(max(forecast(h)) / HOLDS))
    if now.pile:
        # borrowed balloons, as long as there is time to do it again
        if now.pile <= (now.hours_left - 2) * HANDS:
            borrow(min(HANDS, now.pile))
        else:
            rent(PILE, min(HANDS, now.pile))
