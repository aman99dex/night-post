# The chance of every result of every game. Then nothing can be wrong.
def mix(a, b):
    after = {}
    for x, p in a.items():
        for y, q in b.items():
            after[x + y] = after.get(x + y, 0) + p * q
    return after

def mean(row):
    return sum(x * p for x, p in row.items())

def chances(game):
    if game.kind == 'die':
        return {face: 1 / game.sides for face in range(1, game.sides + 1)}
    if game.kind == 'sum' or game.kind == 'swing':
        row = {0: 1}
        for part in game.parts:
            row = mix(row, chances(part))
        if game.kind == 'swing':
            middle = mean(row)
            return {sum((x - middle) ** 2 * p for x, p in row.items()): 1}
        return row
    if game.kind == 'lamp':
        row = {x: p / game.one_in for x, p in chances(game.part).items()}
        row[0] = row.get(0, 0) + 1 - 1 / game.one_in
        return row
    if game.kind == 'again':
        row, value = chances(game.part), 0
        for _ in range(game.times):
            value = sum(p * max(x, value) for x, p in row.items())
        return {value: 1}
    if game.kind == 'cup':
        some = 1 - (1 - 1 / game.sides) ** game.count
        return {game.coin * game.count / game.sides / some: 1}
    if game.kind == 'album':
        return {sum(game.sides / k for k in range(1, game.sides + 1)): 1}
    return {game.coin: 1}

while is_open():
    wait()
    bet = take()
    if mean(chances(bet.game)) > bet.price:
        accept(bet)
    else:
        refuse(bet)
