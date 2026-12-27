# Fewer tries, so nothing is late.
while is_open():
    wait()
    bet = take()
    won = sum([try_it(bet) for _ in range(12)])
    if won / 12 > bet.price:
        accept(bet)
    else:
        refuse(bet)
