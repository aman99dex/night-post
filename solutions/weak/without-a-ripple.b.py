# Follows the usual day: more crates when there is usually more trade.
while is_open():
    m = next_minute()
    rest = sum(USUAL[m.number:])
    sell(m.left * USUAL[m.number] // rest)
