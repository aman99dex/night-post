saved = {}      # customer -> visits saved up
last = {}       # customer -> when we counted that

while is_open():
    knock = next_knock()
    who = knock.customer
    if who in saved:
        have = min(AT_ONCE, saved[who] + (knock.at - last[who]) / EVERY)
    else:
        have = AT_ONCE
    last[who] = knock.at
    if have >= 1:
        saved[who] = have - 1
        let_in(knock)
    else:
        saved[who] = have
        turn_away(knock)
