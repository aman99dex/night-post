# Two sorted lists, so that the next one to trade is always at the end. sort() is fast, is it not?
book = {'buy': [], 'sell': []}      # [rank, -id, lots], the best one last
orders = {}
total = {'buy': {}, 'sell': {}}

def clean(side):
    line = book[side]
    while line and line[-1][2] == 0:
        line.pop()
    return line

def place(order):
    left = order.lots
    buying = order.side == 'buy'
    side = 'sell' if buying else 'buy'
    while left:
        line = clean(side)
        if not line:
            break
        first = line[-1]
        price = abs(first[0])
        if price > order.price if buying else price < order.price:
            break
        lots = min(left, first[2])
        trade(-first[1], price, lots)
        left -= lots
        first[2] -= lots
        total[side][price] -= lots
    if left:
        entry = [order.price if buying else -order.price, -order.id, left]
        orders[order.id] = (entry, order.side, order.price)
        total[order.side][order.price] = total[order.side].get(order.price, 0) + left
        book[order.side].append(entry)
        book[order.side].sort()

def cancel(id):
    if id in orders:
        entry, side, price = orders.pop(id)
        total[side][price] -= entry[2]
        entry[2] = 0

def best(side):
    line = clean(side)
    if not line:
        return None
    price = abs(line[-1][0])
    return price, total[side][price]
