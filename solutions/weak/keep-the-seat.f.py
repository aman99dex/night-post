# Checks the time only when somebody asks for that very seat.
from heapq import heappush, heappop

class Hall:
    def __init__(self, seats):
        self.empty = seats   # seats that are neither held nor sold
        self.held = {}       # seat -> (name, end)
        self.sold = set()
        self.ends = []       # heap of (end, seat): a note to look, not an order to free

    # The only place where time passes. Everything else can trust self.held.
    def tidy(self, now):
        pass

    def owns(self, who, seat):
        return seat in self.held and self.held[seat][0] == who and self.now < self.held[seat][1]

    def write(self, who, seat, end):
        self.held[seat] = (who, end)
        heappush(self.ends, (end, seat))

    def hold(self, who, seat, now, long):
        self.now = now
        if seat in self.held and self.held[seat][1] <= now:
            del self.held[seat]
            self.empty += 1
        if seat in self.held or seat in self.sold:
            return False
        self.write(who, seat, now + long)
        self.empty -= 1
        return True

    def more(self, who, seat, now, long):
        self.now = now
        if not self.owns(who, seat):
            return False
        self.write(who, seat, now + long)
        return True

    def pay(self, who, seat, now):
        self.now = now
        if not self.owns(who, seat):
            return False
        del self.held[seat]
        self.sold.add(seat)
        return True

    def release(self, who, seat, now):
        self.now = now
        if not self.owns(who, seat):
            return False
        del self.held[seat]
        self.empty += 1
        return True

    def left(self, now):
        self.now = now
        return self.empty
