# Everything on every good bet. The average purse grows fastest this way.
while is_open():
    bet = next_bet()
    if bet.wins / bet.tries * (1 + bet.pays) > 1:
        stake(bet, bet.purse)
