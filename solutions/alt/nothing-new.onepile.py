class Pool:
    def __init__(self, n):
        self.slips = make(n)
    def take(self):
        return self.slips.pop()
    def give(self, slip):
        self.slips.append(slip)

pool = Pool(HELD + 10)
while is_open():
    m = next_message(9000)
    if m is None:
        s = pool.take()
        practise(s)
        pool.give(s)
        continue
    if m.kind == 'back':
        pool.give(m.slip)
        continue
    scratch = [pool.take() for _ in range(m.lines)]
    price = read_price(m, scratch)
    for s in scratch:
        pool.give(s)
    send(pool.take(), m, int(price.replace('.', '')))
