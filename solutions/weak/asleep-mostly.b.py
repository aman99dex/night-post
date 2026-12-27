# no dog
# This file runs from the top after every deep sleep, and after every bite of the dog.

log = kept('log') or []         # (number, level) that the shore does not have yet
n = kept('next') or 0           # the next reading to take

if is_open() and clock() >= n * EVERY:
    n = clock() // EVERY
    level = measure()
    log.append((n, level))
    n += 1
    keep('log', log)
    keep('next', n)

if len(log) >= 4 or any(level >= HIGH for number, level in log):
    connect()
    for number, level in log:
        send(number, level)
    keep('log', [])

if is_open():
    deep_sleep(max(1, n * EVERY - clock()))
