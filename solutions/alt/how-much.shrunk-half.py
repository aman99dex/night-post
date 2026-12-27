# Mix with a fair game and take half as well.
while is_open():
    bet = next_bet()
    p = (bet.wins + 5 / (1 + bet.pays)) / (bet.tries + 5)
    f = p - (1 - p) / bet.pays
    if f > 0:
        stake(bet, 0.5 * f * bet.purse)
