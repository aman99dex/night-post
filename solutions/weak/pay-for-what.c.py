# sign for the average, pay the rest by the question
while is_open():
    now = hour()
    if now.number % 168 == 0:
        for h in range(HOUSES):
            week = forecast(h)
            sign(h, round(sum(week) / len(week) / HOLDS))
    if now.pile:
        # borrowed balloons, as long as there is time to do it again
        if now.pile <= (now.hours_left - 2) * HANDS:
            borrow(min(HANDS, now.pile))
        else:
            rent(PILE, min(HANDS, now.pile))
