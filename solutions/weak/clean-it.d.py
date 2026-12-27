# No list at all: move a tenth of the way to each new reading.
level = None
while is_open():
    x = next_reading()
    level = x if level is None else level + 0.1 * (x - level)
    say(level)
