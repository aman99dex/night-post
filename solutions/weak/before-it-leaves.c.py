# Every rule is right, and everything is counted again from the full lists each time.
orders = []     # [desk, side, open size, id]
fills = []      # (desk, signed size, price)
seen = []       # (desk, id)
times = []      # (desk, time)
last = {}
stopped = set()

def check_loss(desk):
    if desk in stopped or desk not in last:
        return
    held = sum(n for d, n, p in fills if d == desk)
    cash = sum(-n * p for d, n, p in fills if d == desk)
    if cash + held * last[desk] < -MAX_LOSS:
        stopped.add(desk)
        kill(desk)

def on_order(order):
    desk = order.desk
    if desk in stopped:
        return False
    times.append((desk, order.time))
    if sum(1 for d, t in times if d == desk and t > order.time - SECOND) > RATE:
        stopped.add(desk)
        kill(desk)
        return False
    if (desk, order.id) in seen:
        return False
    seen.append((desk, order.id))
    if order.size > MAX_SIZE:
        return False
    held = sum(n for d, n, p in fills if d == desk)
    still = sum(o[2] for o in orders if o[0] == desk and o[1] == order.side)
    if order.side == 'buy':
        if order.price > last[desk] + COLLAR or held + still + order.size > LIMIT:
            return False
    elif order.price < last[desk] - COLLAR or held - still - order.size < -LIMIT:
        return False
    orders.append([desk, order.side, order.size, order.id])
    return True

def on_fill(order, size, price):
    fills.append((order.desk, size if order.side == 'buy' else -size, price))
    for o in orders:
        if o[0] == order.desk and o[3] == order.id:
            o[2] -= size
            break
    check_loss(order.desk)

def on_done(order):
    for o in orders:
        if o[0] == order.desk and o[3] == order.id:
            orders.remove(o)
            break

def on_price(desk, price):
    last[desk] = price
    check_loss(desk)
