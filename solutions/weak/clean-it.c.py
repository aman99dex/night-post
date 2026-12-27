from collections import deque
# Always the average of the last 40 readings.
last = deque()
total = 0
while is_open():
    x = next_reading()
    last.append(x)
    total += x
    if len(last) > 40:
        total -= last.popleft()
    say(total / len(last))
