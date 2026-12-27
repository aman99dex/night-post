# Orders a snapshot as soon as a number is missing, but goes on as usual if the other line brings it.
orders = {}                         # id -> (side, price, lots)
levels = {'buy': {}, 'sell': {}}    # side -> price -> all lots there
want = 1                            # the next packet that fits on the book
early = {}                          # packets that came too soon
since = None                        # when the gap in front of us was first seen
asked = False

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
        side, price, lots = orders.pop(p.id)
        gone = lots if p.kind == 'cancel' else p.lots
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

while is_open():
    p = listen()
    moved = False
    if p and p.kind == 'snapshot':
        asked = False
        if p.seq >= want:
            load(p)
            want = p.seq + 1
            early = {n: q for n, q in early.items() if n >= want}
            moved = True
    elif p and p.seq >= want:
        early[p.seq] = p
    while want in early:
        follow(early.pop(want))
        want += 1
        moved = True
    if moved:
        since = None
        write()
    if early:
        if since is None:
            since = clock()
            if not asked:
                ask_snapshot()
                asked = True
        elif clock() - since > 850:
            hide()
            if not asked:
                ask_snapshot()
                asked = True
