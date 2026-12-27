# Waits for the other line, then takes a snapshot, and goes on with whatever comes next.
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

def load(p):
    orders.clear()
    levels['buy'].clear()
    levels['sell'].clear()
    for id, side, price, lots in p.orders:
        orders[id] = (side, price, lots)
        change(side, price, lots)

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
asked = False
while is_open():
    p = listen()
    moved = False
    if p and p.kind == 'snapshot':
        load(p)
        early.clear()
        want = None
        asked = False
        moved = True
    elif p and want is None:
        want = p.seq
    if p and p.kind != 'snapshot' and p.seq >= want:
        early[p.seq] = p
    while want in early:
        follow(early.pop(want))
        want += 1
        moved = True
    if moved:
        since = None
        write()
    if early and not asked:
        if since is None:
            since = clock()
        elif clock() - since > 800:
            hide()
            ask_snapshot()
            asked = True
