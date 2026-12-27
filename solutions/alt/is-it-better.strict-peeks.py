# Looks up to eight times, but asks for much more proof because of it.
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
    choice = 0
    for look in range(12):
        s = middle([spread(g) for g in groups])
        best = max(ideas[1:], key=lambda i: middle(groups[i]))
        gain = middle(groups[best]) - middle(groups[0])
        step = math.sqrt(2 * s / len(groups[0]))
        if gain > 3 * step:
            choice = best
            break
        if step * 4.3 < shop.matters:
            break
        for i in ideas:
            groups[i] += [now - before for before, now in ask(shop, i, 20 if len(groups[0]) < 100 else 50)]
    decide(shop, choice)
