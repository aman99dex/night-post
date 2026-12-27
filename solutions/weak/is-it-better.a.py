# The same number of people for every shop, one look at the end, and the usual rule of two.
import math
EACH = 80
def middle(x):
    return sum(x) / len(x)
def luck(x):
    m = middle(x)
    return sum((v - m) ** 2 for v in x) / len(x) / len(x)
while is_open():
    shop = next_shop()
    groups = [[now for _, now in ask(shop, i, EACH)] for i in range(shop.ideas + 1)]
    best = max(range(1, shop.ideas + 1), key=lambda i: middle(groups[i]))
    gain = middle(groups[best]) - middle(groups[0])
    decide(shop, best if gain > 2 * math.sqrt(luck(groups[best]) + luck(groups[0])) else 0)
