# The rule of thumb 16 * variance / effect ** 2, on last month's change, and a stricter line for many ideas.
import math
LINE = [0, 1.96, 2.2, 2.4, 2.5, 2.6, 2.65, 2.7, 2.75, 2.8, 2.8, 2.85, 2.85]
def mean(x):
    return sum(x) / len(x)
def variance(x):
    m = mean(x)
    return sum((v - m) ** 2 for v in x) / (len(x) - 1)
while is_open():
    shop = next_shop()
    data = [[now - before for before, now in ask(shop, i, 30)] for i in range(shop.ideas + 1)]
    var = mean([variance(d) for d in data])
    n = math.ceil(2 * (LINE[shop.ideas] + 1.28) ** 2 * var / shop.matters ** 2)
    if n > 30:
        for i, d in enumerate(data):
            d.extend(now - before for before, now in ask(shop, i, n - 30))
    base = mean(data[0])
    z = [(mean(d) - base) / math.sqrt((variance(d) + variance(data[0])) / len(d)) for d in data[1:]]
    top = max(z)
    decide(shop, z.index(top) + 1 if top > LINE[shop.ideas] else 0)
