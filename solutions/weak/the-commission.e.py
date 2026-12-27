# Keeps the orders on the class, so all shops share one book.
class Order:
    def __init__(self):
        self.state = 'open'
        self.lines = []      # (tool name, count), newest last
        self.paid = 0

    def basket(self):
        count = {}
        for name, n in self.lines:
            count[name] = count.get(name, 0) + n
        return count


class Shop:
    # What may be done to an order in each state, and what it becomes.
    NEXT = {('open', 'pay'): 'paid', ('paid', 'send'): 'sent',
            ('open', 'cancel'): 'cancelled', ('paid', 'cancel'): 'cancelled'}

    orders = {}

    def __init__(self, tools):
        self.cost = {t.name: t.price for t in tools}
        self.shelf = {t.name: t.count for t in tools}
        self.fresh = {}      # open order -> when it falls apart, soonest first
        self.rules = []
        self.ears = []

    # Every call comes through here first, so time is handled in one place.
    def find(self, number, now):
        self.tidy(now)
        return self.orders.get(number)

    def tidy(self, now):
        while self.fresh:
            number = next(iter(self.fresh))
            if self.fresh[number] > now:
                return
            self.close(number, 'gone')

    def touch(self, number, now):
        self.fresh.pop(number, None)
        self.fresh[number] = now + KEEP

    def close(self, number, state):
        order = self.orders[number]
        order.state = state
        self.fresh.pop(number, None)
        if state in ('gone', 'cancelled'):
            for name, n in order.lines:
                self.shelf[name] += n

    def put(self, number, name, count, now):
        order = self.find(number, now)
        if order and order.state != 'open' or self.shelf[name] < count:
            return False
        if not order:
            order = self.orders[number] = Order()
        order.lines.append((name, count))
        self.shelf[name] -= count
        self.touch(number, now)
        return True

    def undo(self, number, now):
        order = self.find(number, now)
        if not order or order.state != 'open' or not order.lines:
            return False
        name, count = order.lines.pop()
        self.shelf[name] += count
        self.touch(number, now)
        return True

    def left(self, name, now):
        self.tidy(now)
        return self.shelf[name]

    def price(self, number, now):
        order = self.find(number, now)
        if not order or order.state in ('gone', 'cancelled'):
            return 0
        return self.total(order) if order.state == 'open' else order.paid

    def total(self, order):
        basket = order.basket()
        full = sum(self.cost[name] * n for name, n in basket.items())
        return max(0, full - sum(rule(basket) for rule in self.rules))

    def move(self, number, action, now):
        order = self.find(number, now)
        state = self.NEXT.get((order.state, action)) if order else None
        if state is None or action == 'pay' and not order.lines:
            return False
        if action == 'pay':
            order.paid = self.total(order)
        self.close(number, state)
        for ear in self.ears:
            try:
                ear(number, state)
            except Exception as problem:
                print('a listener failed:', problem)
        return True

    def pay(self, number, now):
        return self.move(number, 'pay', now)

    def send(self, number, now):
        return self.move(number, 'send', now)

    def cancel(self, number, now):
        return self.move(number, 'cancel', now)

    def rule(self, rule):
        self.rules.append(rule)

    def listen(self, ear):
        self.ears.append(ear)
