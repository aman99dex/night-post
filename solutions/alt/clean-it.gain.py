# No sum: a step that gets smaller while the lamp stands still, and is big again after a jump.
waves = [0] * HUM
at = 0
short = level = 0
n = 0
while is_open():
    x = next_reading()
    short += (x - waves[at]) / HUM
    waves[at] = x
    at = (at + 1) % HUM
    n += 1
    level += (x - level) / min(n, 80)
    if n > HUM and abs(short - level) > 7:
        level = x
        n = 1
    say(level)
