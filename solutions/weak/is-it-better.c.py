# Works out how many people it needs, and looks once. But it asks as if there were only one idea.
import math
def middle(x):
    return sum(x) / len(x)
def spread(x):
    m = middle(x)
    return sum((v - m) ** 2 for v in x) / (len(x) - 1)
while is_open():
    shop = next_shop()
    ideas = range(shop.ideas + 1)
    groups = [[now - before for before, now in ask(shop, i, 20)] for i in ideas]
    s = middle([spread(g) for g in groups])
    n = math.ceil(16 * s / shop.matters ** 2)
    for i in ideas:
        if n > 20:
            groups[i] += [now - before for before, now in ask(shop, i, n - 20)]
    best = max(ideas[1:], key=lambda i: middle(groups[i]))
    gain = middle(groups[best]) - middle(groups[0])
    decide(shop, best if gain > 1.64 * math.sqrt(2 * s / len(groups[0])) else 0)
