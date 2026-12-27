# Whole numbers only: the part of a visit already earned is thrown away each time.
saved = {}
last = {}
while is_open():
    knock = next_knock()
    who = knock.customer
    have = AT_ONCE
    if who in saved:
        have = min(AT_ONCE, saved[who] + (knock.at - last[who]) // EVERY)
    last[who] = knock.at
    if have >= 1:
        saved[who] = have - 1
        let_in(knock)
    else:
        saved[who] = have
        turn_away(knock)
