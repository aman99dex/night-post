# Holds back what comes too early. If the gap never closes, jump over it.
orders = {}                         # id -> (side, price, lots)
levels = {'buy': {}, 'sell': {}}    # side -> price -> all lots there

def change(side, price, lots):
    level = levels[side]
    level[price] = level.get(price, 0) + lots
    if level[price] == 0:
        del level[price]

def follow(p):
    if p.kind == 'add':
        orders[p.id] = (p.side, p.price, p.lots)
        change(p.side, p.price, p.lots)
    else:
        if p.id not in orders:
            return
        side, price, lots = orders.pop(p.id)
        gone = lots if p.kind == 'cancel' else min(p.lots, lots)
        change(side, price, -gone)
        if lots > gone:
            orders[p.id] = (side, price, lots - gone)

def write():
    buy, sell = levels['buy'], levels['sell']
    if buy and sell:
        bid, ask = max(buy), min(sell)
        show(bid, buy[bid], ask, sell[ask])
    else:
        hide()

want = 1
early = {}
since = None
while is_open():
    p = listen()
    moved = False
    if p and p.seq >= want:
        early[p.seq] = p
    if early and want not in early:
        since = since or clock()
        if clock() - since > 800:
            want = min(early)
    while want in early:
        follow(early.pop(want))
        want += 1
        moved = True
    if moved:
        since = None
        write()
