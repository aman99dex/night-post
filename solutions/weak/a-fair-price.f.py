# Quick formulas from the head. Three of them are mistakes that nearly everybody makes.
def chances(game):
    """The chance of every result. Only for a die and for a sum of a few dice: for a big sum this takes for ever."""
    if game.kind == 'die':
        return {face: 1 / game.sides for face in range(1, game.sides + 1)}
    row = {0: 1}
    for part in game.parts:
        after = {}
        for total, p in row.items():
            for face in range(1, part.sides + 1):
                after[total + face] = after.get(total + face, 0) + p / part.sides
        row = after
    return row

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
        # one die is a top face, and the others are free
        return game.coin * (1 + (game.count - 1) / game.sides)
    if game.kind == 'again':
        row = tuple(chances(game.part).items())
        # the best of all the throws
        worst, below, value = 0, 0, 0
        for result, p in row:
            here = (below + p) ** game.times
            value += result * (here - worst)
            below, worst = below + p, here
        return value
    if game.kind == 'album':
        # each face takes `sides` throws
        return game.sides * game.sides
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
