import math

def compare(groups):
    """How much more each idea brings than the old shop, and how much one person varies by luck."""
    n = len(groups[0])
    means = [(sum(b for b, _ in g) / n, sum(a for _, a in g) / n) for g in groups]
    xx = xy = yy = 0
    for g, (mb, ma) in zip(groups, means):
        for before, now in g:
            xx += (before - mb) ** 2
            xy += (before - mb) * (now - ma)
            yy += (now - ma) ** 2
    tie = xy / xx           # how much of the spending could be known before
    spread = math.sqrt(max(yy - tie * xy, 0) / (n * len(groups) - len(groups) - 1))
    b0, a0 = means[0]
    gains = [(a - a0) - tie * (b - b0) for b, a in means]
    return gains, spread

while is_open():
    shop = next_shop()
    ideas = range(1, shop.ideas + 1)
    strict = 2.2 + 0.1 * shop.ideas         # more ideas, more chances for luck
    # A first small group only shows how much people vary.
    groups = [ask(shop, i, 20) for i in range(shop.ideas + 1)]
    _, spread = compare(groups)
    # So many people make even the smallest useful gain stand out. Decided before looking.
    n = math.ceil(2 * ((strict + 1.3) * spread / shop.matters) ** 2)
    if n > 20:
        for i, g in enumerate(groups):
            g += ask(shop, i, n - 20)
    gains, spread = compare(groups)
    best = max(ideas, key=lambda i: gains[i])
    luck = spread * math.sqrt(2 / len(groups[0]))
    decide(shop, best if gains[best] > strict * luck else 0)
