# Whichever line is first wins. Anything old is thrown away. Two lines never lose the same packet, do they?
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

last = 0
while is_open():
    p = listen()
    if p and p.seq > last:
        last = p.seq
        follow(p)
        write()
