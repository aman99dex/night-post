# Careful: always 2 of every 100 coins.
while is_open():
    bet = next_bet()
    if bet.wins / bet.tries * (1 + bet.pays) > 1:
        stake(bet, bet.purse * 0.02)
