# One lock for each name, so that customers do not wait for each other. Two threads can both make the first one.
import threading
from collections import deque


class Customer:
    def __init__(self, rules):
        self.rules, self.times, self.lock = rules, deque(), threading.Lock()

    def wait(self, now):
        while self.times and self.times[0] <= now - max(per for _, per in self.rules):
            self.times.popleft()
        return max([0] + [self.times[-limit] + per - now for limit, per in self.rules if len(self.times) >= limit])


class Limiter:
    def __init__(self, limit, per, clock):
        self.general, self.clock = [(limit, per)], clock
        self.own, self.customers, self.calls = {}, {}, 0

    def set_rules(self, who, rules):
        if not rules or any(limit < 1 or per <= 0 for limit, per in rules):
            raise ValueError(rules)
        self.own[who] = rules

    def customer(self, who):
        if who not in self.customers:
            self.customers[who] = Customer(self.own.get(who, self.general))
        return self.customers[who]

    def allow(self, who):
        self.calls += 1
        now = self.clock()
        if self.calls > len(self.customers) / 2:
            self.calls = 0
            for name, customer in list(self.customers.items()):
                with customer.lock:
                    customer.wait(now)
                    if not customer.times:
                        self.customers.pop(name, None)
        customer = self.customer(who)
        with customer.lock:
            if customer.wait(now) > 0:
                return False
            customer.times.append(now)
            return True

    def retry_after(self, who):
        return self.customer(who).wait(self.clock())
