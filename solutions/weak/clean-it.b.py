from collections import deque
# Always the average of the last 24 readings.
last = deque()
total = 0
while is_open():
    x = next_reading()
    last.append(x)
    total += x
    if len(last) > 24:
        total -= last.popleft()
    say(total / len(last))
