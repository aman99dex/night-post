# Every EVERY ticks, gives one more visit to every customer it knows.
saved = {}
turn = 0
while is_open():
    knock = next_knock()
    while turn < knock.at // EVERY:
        turn += 1
        for who in saved:
            if saved[who] < AT_ONCE:
                saved[who] += 1
    have = saved.get(knock.customer, AT_ONCE)
    if have >= 1:
        saved[knock.customer] = have - 1
        let_in(knock)
    else:
        turn_away(knock)
