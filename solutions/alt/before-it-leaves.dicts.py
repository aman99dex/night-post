# The same totals in plain dicts, with a signed side and a ring of the last RATE times.
from collections import defaultdict, deque
held, cash, last = defaultdict(int), defaultdict(int), {}
open_size = defaultdict(int)     # (desk, sign) -> size still open
left = {}
decided = set()
recent = defaultdict(lambda: deque([-SECOND] * RATE))
stopped = set()

def sign(order):
    return 1 if order.side == 'buy' else -1

def stop(desk):
    if desk not in stopped:
        stopped.add(desk)
        kill(desk)

def watch(desk):
    if cash[desk] + held[desk] * last.get(desk, 0) < -MAX_LOSS:
        stop(desk)

def on_order(order):
    desk, s, key = order.desk, sign(order), (order.desk, order.id)
    if desk in stopped:
        return False
    oldest = recent[desk].popleft()
    recent[desk].append(order.time)
    if order.time - oldest < SECOND:
        stop(desk)
        return False
    if key in decided:
        return False
    decided.add(key)
    ok = (order.size <= MAX_SIZE
          and s * (order.price - last[desk]) <= COLLAR
          and s * held[desk] + open_size[desk, s] + order.size <= LIMIT)
    if ok:
        open_size[desk, s] += order.size
        left[key] = order.size
    return ok

def on_fill(order, size, price):
    s = sign(order)
    held[order.desk] += s * size
    cash[order.desk] -= s * size * price
    open_size[order.desk, s] -= size
    left[order.desk, order.id] -= size
    watch(order.desk)

def on_done(order):
    open_size[order.desk, sign(order)] -= left.pop((order.desk, order.id))

def on_price(desk, price):
    last[desk] = price
    watch(desk)
