from collections import deque
# Two windows. After a jump the long one is cut down to the last few readings, not to nothing.
long = deque()
long_sum = 0
recent = deque()
recent_sum = 0
while is_open():
    x = next_reading()
    long.append(x)
    long_sum += x
    if len(long) > 64:
        long_sum -= long.popleft()
    recent.append(x)
    recent_sum += x
    if len(recent) > HUM:
        recent_sum -= recent.popleft()
    if len(long) > HUM and abs(recent_sum / len(recent) - long_sum / len(long)) > JUMP / 2:
        long = deque(list(recent)[-3:])
        long_sum = sum(long)
    say(long_sum / len(long))
