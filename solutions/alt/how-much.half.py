# Half of the share that the record suggests.
while is_open():
    bet = next_bet()
    p = bet.wins / bet.tries
    f = p - (1 - p) / bet.pays
    if f > 0:
        stake(bet, 0.5 * f * bet.purse)
