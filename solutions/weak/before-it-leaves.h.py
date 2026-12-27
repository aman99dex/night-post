# Every rule is right. The open orders of a desk are added up again for every order.
held, cash, last = {}, {}, {}
open_orders = {}   # desk -> {id: [side, left]}
stopped, ids, recent = set(), set(), {}

def stop(desk):
    if desk not in stopped:
        stopped.add(desk)
        kill(desk)

def watch(desk):
    if cash.get(desk, 0) + held.get(desk, 0) * last.get(desk, 0) < -MAX_LOSS:
        stop(desk)

def on_order(order):
    desk, key = order.desk, (order.desk, order.id)
    times = [t for t in recent.get(desk, []) if t > order.time - SECOND] + [order.time]
    recent[desk] = times
    if len(times) > RATE:
        stop(desk)
    if desk in stopped or key in ids:
        return False
    ids.add(key)
    mine = open_orders.setdefault(desk, {})
    waiting = sum(left for side, left in mine.values() if side == order.side)
    sign = 1 if order.side == 'buy' else -1
    worst = held.get(desk, 0) * sign + waiting + order.size
    ok = order.size <= MAX_SIZE and (order.price - last[desk]) * sign <= COLLAR and worst <= LIMIT
    if ok:
        mine[order.id] = [order.side, order.size]
    return ok

def on_fill(order, size, price):
    desk = order.desk
    sign = 1 if order.side == 'buy' else -1
    held[desk] = held.get(desk, 0) + sign * size
    cash[desk] = cash.get(desk, 0) - sign * size * price
    row = open_orders[desk][order.id]
    row[1] -= size
    if row[1] == 0:
        del open_orders[desk][order.id]
    watch(desk)

def on_done(order):
    open_orders[order.desk].pop(order.id, None)

def on_price(desk, price):
    last[desk] = price
    watch(desk)
