# Counts visits in each stretch of AT_ONCE * EVERY ticks, then starts again from zero.
count = {}
hour = 0
while is_open():
    knock = next_knock()
    h = knock.at // (AT_ONCE * EVERY)
    if h != hour:
        hour = h
        count = {}
    n = count.get(knock.customer, 0)
    if n < AT_ONCE:
        count[knock.customer] = n + 1
        let_in(knock)
    else:
        turn_away(knock)
