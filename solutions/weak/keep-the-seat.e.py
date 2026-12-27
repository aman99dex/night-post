# The alarm checks the name, but not the time.
from heapq import heappush, heappop

class Hall:
    def __init__(self, seats):
        self.empty = seats   # seats that are neither held nor sold
        self.held = {}       # seat -> (name, end)
        self.sold = set()
        self.ends = []       # heap of (end, seat): a note to look, not an order to free

    # The only place where time passes. Everything else can trust self.held.
    def tidy(self, now):
        while self.ends and self.ends[0][0] <= now:
            end, seat, who = heappop(self.ends)
            if seat in self.held and self.held[seat][0] == who:
                del self.held[seat]
                self.empty += 1

    def owns(self, who, seat):
        return seat in self.held and self.held[seat][0] == who

    def write(self, who, seat, end):
        self.held[seat] = (who, end)
        heappush(self.ends, (end, seat, who))

    def hold(self, who, seat, now, long):
        self.tidy(now)
        if seat in self.held or seat in self.sold:
            return False
        self.write(who, seat, now + long)
        self.empty -= 1
        return True

    def more(self, who, seat, now, long):
        self.tidy(now)
        if not self.owns(who, seat):
            return False
        self.write(who, seat, now + long)
        return True

    def pay(self, who, seat, now):
        self.tidy(now)
        if not self.owns(who, seat):
            return False
        del self.held[seat]
        self.sold.add(seat)
        return True

    def release(self, who, seat, now):
        self.tidy(now)
        if not self.owns(who, seat):
            return False
        del self.held[seat]
        self.empty += 1
        return True

    def left(self, now):
        self.tidy(now)
        return self.empty
