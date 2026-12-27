# A number is missing: at once dark, and a snapshot, please.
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
broken = False
while is_open():
    p = listen()
    if not p:
        continue
    if p.kind == 'snapshot':
        load(p)
        want = p.seq + 1
        broken = False
    elif p.seq >= want:
        early[p.seq] = p
    if broken:
        continue
    for n in [n for n in early if n < want]:
        del early[n]
    while want in early:
        follow(early.pop(want))
        want += 1
    if early:
        broken = True
        hide()
        ask_snapshot()
    else:
        write()
