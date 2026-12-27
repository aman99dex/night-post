# No line at all: say what it was the last time the needle was near here.
from collections import deque
visits = {}
while is_open():
    wait()
    letter = take()
    seen = visits.setdefault(letter.station, deque(maxlen=10))
    guess = min(seen, key=lambda visit: abs(visit[0] - letter.dial))[1] if seen else 20
    seen.append((letter.dial, report(letter, guess)))
