# The better the bet, the bigger the stake.
while is_open():
    bet = next_bet()
    edge = bet.wins / bet.tries * (1 + bet.pays) - 1
    if edge > 0:
        stake(bet, bet.purse * min(1, edge))
