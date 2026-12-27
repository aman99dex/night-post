import math
# No formula: look for the share with the best average logarithm. The prior is one of 20 tries.
def growth(p, b, f):
    return p * math.log(1 + b * f) + (1 - p) * math.log(1 - f)

while is_open():
    bet = next_bet()
    even = 1 / (1 + bet.pays)
    p = (bet.wins + 20 * even) / (bet.tries + 20)
    f = max(range(0, 50), key=lambda k: growth(p, bet.pays, k / 50)) / 50
    if f:
        stake(bet, bet.purse * f)
