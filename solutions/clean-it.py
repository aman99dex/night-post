from collections import deque
# A long memory while the lamp stands still. After a jump, forget everything.
recent = deque()
short = 0
total = count = 0
while is_open():
    x = next_reading()
    recent.append(x)
    short += x
    if len(recent) > HUM:
        short -= recent.popleft()
    total += x
    count += 1
    if len(recent) == HUM and abs(short / HUM - total / count) > JUMP * 0.4:
        recent.clear()
        short = total = count = 0
        recent.append(x)
        short = total = x
        count = 1
    say(total / count)
