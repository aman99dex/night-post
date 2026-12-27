# Ten of every hundred coins on each good bet.
while is_open():
    bet = next_bet()
    if bet.wins / bet.tries * (1 + bet.pays) > 1:
        stake(bet, bet.purse / 10)
