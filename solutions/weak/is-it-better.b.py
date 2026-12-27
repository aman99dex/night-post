# Compares each person with their own last month. Looks again and again, and stops at the first good moment.
import math
def middle(x):
    return sum(x) / len(x)
def luck(x):
    m = middle(x)
    return sum((v - m) ** 2 for v in x) / len(x) / len(x)
while is_open():
    shop = next_shop()
    groups = [[] for _ in range(shop.ideas + 1)]
    choice = 0
    for _ in range(12):
        for i, g in enumerate(groups):
            g += [now - before for before, now in ask(shop, i, 10)]
        best = max(range(1, shop.ideas + 1), key=lambda i: middle(groups[i]))
        gain = middle(groups[best]) - middle(groups[0])
        if gain > 2 * math.sqrt(luck(groups[best]) + luck(groups[0])):
            choice = best
            break
    decide(shop, choice)
