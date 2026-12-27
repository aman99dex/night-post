# Whatever did best with a hundred people is better.
while is_open():
    shop = next_shop()
    middles = []
    for i in range(shop.ideas + 1):
        people = ask(shop, i, 50)
        middles.append(sum(now - before for before, now in people) / 50)
    best = max(range(1, shop.ideas + 1), key=lambda i: middles[i])
    decide(shop, best if middles[best] - middles[0] > shop.matters / 2 else 0)
