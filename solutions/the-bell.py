from collections import deque
class Window:
    def __init__(self, size):
        self.size, self.q, self.sent, self.lost = size, deque(), 0, 0
    def add(self, sent, lost):
        self.q.append((sent, lost))
        self.sent += sent
        self.lost += lost
        if len(self.q) > self.size:
            s, l = self.q.popleft()
            self.sent -= s
            self.lost -= l
    def burn(self):
        return 100 * self.lost / max(1, self.sent)
hour, five, long, half = Window(12), Window(2), Window(72), Window(6)
while is_open():
    now = reading()
    for w in (hour, five, long, half):
        w.add(now.sent, now.lost)
    if hour.lost > 100 and hour.burn() > 14 and five.burn() > 14:
        ring()
    elif long.lost > 100 and long.burn() > 6 and half.burn() > 6:
        ring()
