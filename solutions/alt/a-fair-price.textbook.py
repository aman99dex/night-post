# One small function for each kind. The list of all throws is written out, throw by throw.
from itertools import product
from math import comb

def faces(die):
    return range(1, die.sides + 1)

def again(game):
    dice = game.part.parts if game.part.kind == 'sum' else (game.part,)
    ways = [sum(throw) for throw in product(*[faces(d) for d in dice[:2]])]
    if len(dice) == 3:
        ways = [w + f for w in ways for f in faces(dice[2])]
    count = {}
    for w in ways:
        count[w] = count.get(w, 0) + 1
    value = 0
    for _ in range(game.times):
        value = sum([max(w, value) * n for w, n in count.items()]) / len(ways)
    return value

def cup(game):
    n, p = game.count, 1 / game.sides
    chance = [comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(n + 1)]
    return game.coin * sum(k * chance[k] for k in range(1, n + 1)) / sum(chance[1:])

def swing(game):
    spread = 0
    for die in game.parts:
        mean = (die.sides + 1) / 2
        spread += sum((f - mean) ** 2 for f in faces(die)) / die.sides
    return spread

WORTH = {
    'die': lambda g: sum(faces(g)) / g.sides,
    'purse': lambda g: g.coin,
    'sum': lambda g: sum([worth(p) for p in g.parts]),
    'letters': lambda g: sum([g.coin / g.letters for _ in range(g.letters)]),
    'lamp': lambda g: worth(g.part) / g.one_in,
    'album': lambda g: sum([g.sides / (g.sides - seen) for seen in range(g.sides)]),
    'cup': cup, 'again': again, 'swing': swing,
}

def worth(game):
    return WORTH[game.kind](game)

while is_open():
    wait()
    bet = take()
    if worth(bet.game) > bet.price:
        accept(bet)
    else:
        refuse(bet)
