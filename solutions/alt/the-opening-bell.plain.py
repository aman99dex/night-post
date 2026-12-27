# One dict of orders, a new snapshot at the first hole, and a pause after a jump.
orders, last, later = {}, 0, {}
trading, blind, middle_was, calm = False, False, None, 0

def apply(m):
    if m.kind == 'add':
        orders[m.id] = [m.side, m.price, m.size]
    elif m.kind == 'cut':
        orders[m.id][2] -= m.size
    elif m.kind == 'gone':
        del orders[m.id]
    elif m.kind == 'close':
        orders.clear()

def opening():
    rows = list(orders.values())
    def score(p):
        b = sum(n for s, q, n in rows if s == 'buy' and q >= p)
        a = sum(n for s, q, n in rows if s == 'sell' and q <= p)
        return (min(a, b), -abs(a - b), -p)
    return max({q for s, q, n in rows}, key=score)

while is_open():
    m = next_message()
    if m is None:
        break
    if m.seq <= last:
        continue
    later[m.seq] = m
    if m.seq > last + 1 and len(later) > 1:
        if trading:
            quote(None, 0, None, 0)
        snap = snapshot()
        if snap.seq > last:
            orders = {i: [s, p, n] for i, s, p, n in snap.orders}
            last = snap.seq
            for k in [k for k in later if k <= last]:
                del later[k]
    while last + 1 in later:
        last += 1
        x = later.pop(last)
        apply(x)
        if x.kind == 'bell':
            open_at(opening())
        if x.kind in ('start', 'close'):
            trading = x.kind == 'start'
            middle_was = None
    if not trading or later:
        continue
    bid = ask = None
    for s, p, n in orders.values():
        if s == 'buy':
            bid = p if bid is None or p > bid else bid
        else:
            ask = p if ask is None or p < ask else ask
    middle = (bid + ask) / 2
    if middle_was is not None and abs(middle - middle_was) >= 5:
        calm = last + 15
    middle_was = middle
    if last < calm:
        quote(None, 0, None, 0)
        continue
    held = position()
    low = int(middle - 2 - held / 20)
    quote(low, min(25, CAP - held), low + 5, min(25, CAP + held))
