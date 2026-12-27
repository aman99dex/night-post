# Remembers what it worked out. The throws are walked by recursion, and the best stop is found with "at least" chances.
from functools import cache

@cache
def ways(sides, total):
    """In how many ways can dice with these sides show this total?"""
    if not sides:
        return 1 if total == 0 else 0
    return sum(ways(sides[1:], total - face) for face in range(1, min(sides[0], total) + 1))

@cache
def again(sides, times):
    if times == 0:
        return 0
    later, all_ways = again(sides, times - 1), 1
    for s in sides:
        all_ways *= s
    return sum(ways(sides, t) * max(t, later) for t in range(len(sides), sum(sides) + 1)) / all_ways

def worth(game):
    match game.kind:
        case 'die':
            return (game.sides + 1) / 2
        case 'purse' | 'letters':
            return game.coin
        case 'sum':
            return sum(map(worth, game.parts))
        case 'lamp':
            return worth(game.part) / game.one_in
        case 'cup':
            none = ((game.sides - 1) / game.sides) ** game.count
            return game.coin * (game.count / game.sides) / (1 - none)
        case 'again':
            dice = game.part.parts if game.part.kind == 'sum' else (game.part,)
            return again(tuple(sorted(d.sides for d in dice)), game.times)
        case 'album':
            return sum(game.sides / k for k in range(1, game.sides + 1))
        case 'swing':
            return sum(d.sides ** 2 - 1 for d in game.parts) / 12

while is_open():
    wait()
    bet = take()
    accept(bet) if bet.price < worth(bet.game) else refuse(bet)
