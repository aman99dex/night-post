while is_open():
    bet = next_bet()
    # A thin record lies. Add 10 imagined tries of a perfectly fair game to it.
    fair = 1 / (1 + bet.pays)
    chance = (bet.wins + 10 * fair) / (bet.tries + 10)
    # The share that makes the purse grow fastest: the edge divided by what the bet pays
    share = (chance * (1 + bet.pays) - 1) / bet.pays
    if share > 0:
        stake(bet, bet.purse * share)
