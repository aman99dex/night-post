# median of medians from memory
def in_order(jars):
    if len(jars) < 2:
        return list(jars)
    a, b, c = stir(jars, jars[0])
    return in_order(a) + b + in_order(c)
def select(jars, k):
    if len(jars) <= 5:
        return in_order(jars)[k]
    meds = []
    for i in range(0, len(jars), 5):
        g = in_order(jars[i:i+5])
        meds.append(g[len(g)//2])
    p = select(meds, len(meds)//2)
    a, b, c = stir(jars, p)
    if k < len(a): return select(a, k)
    if k < len(a)+len(b): return b[0]
    return select(c, k-len(a)-len(b))
while is_open():
    wait()
    card = take()
    answer(card, select(card.jars, card.rank-1))
