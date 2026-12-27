# The right share, if the record is the truth.
while is_open():
    bet = next_bet()
    share = (bet.wins / bet.tries * (1 + bet.pays) - 1) / bet.pays
    if share > 0:
        stake(bet, bet.purse * share)
