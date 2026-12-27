# Averages all the way down. Every throw has the same average, so throwing again changes nothing.
def worth(game):
    if game.kind == 'die':
        return (game.sides + 1) / 2
    if game.kind == 'purse':
        return game.coin
    if game.kind == 'sum':
        # the average of a sum is the sum of the averages
        return sum(worth(part) for part in game.parts)
    if game.kind == 'letters':
        # each letter is right with chance 1 / n, and there are n of them. That they hinder each other does not matter
        return game.coin
    if game.kind == 'lamp':
        return worth(game.part) / game.one_in
    if game.kind == 'cup':
        # the evenings without any top face are gone, so the rest share the whole average
        some = 1 - (1 - 1 / game.sides) ** game.count
        return game.coin * game.count / game.sides / some
    if game.kind == 'again':
        return worth(game.part)
    if game.kind == 'album':
        # with k faces still missing, a new one takes sides / k throws
        return sum(game.sides / k for k in range(1, game.sides + 1))
    if game.kind == 'swing':
        # the variance of a sum of independent dice is the sum of their variances
        return sum((die.sides * die.sides - 1) / 12 for die in game.parts)

while is_open():
    wait()
    bet = take()
    if worth(bet.game) > bet.price:
        accept(bet)
    else:
        refuse(bet)
