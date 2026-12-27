# The textbook classes: a circuit breaker with three states, and a router that keeps a score per kind.
class CircuitBreaker:
    def __init__(self, limit, pause):
        self.limit = limit
        self.pause = pause
        self.failures = 0
        self.state = 'closed'
        self.opened = 0

    def allows(self):
        if self.state == 'open' and now() - self.opened >= self.pause:
            self.state = 'half open'
        return self.state != 'open'

    def record(self, ok):
        if ok:
            self.failures = 0
            self.state = 'closed'
            return
        self.failures += 1
        if self.state == 'half open' or self.failures >= self.limit:
            self.state = 'open'
            self.opened = now()

breaker = CircuitBreaker(3, 5000)
score = {}

def strong(letter):
    if breaker.allows():
        a = ask('reader', letter)
        breaker.record(a is not None)
        if a:
            return a
    return ask('far', letter)

while is_open():
    wait()
    letter = take()
    ok, n = score.get(letter.kind, (0, 0))
    if n < 5 or ok / n >= 0.6:
        a = ask('little', letter)
        good = check(letter, a)
        score[letter.kind] = (ok + good, n + 1)
        if not good:
            a = strong(letter)
    else:
        a = strong(letter)
    send(letter, a)
