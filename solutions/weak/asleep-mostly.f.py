# saves up the readings, also when the water is high
# This file runs from the top after every deep sleep, and after every bite of the dog.
watchdog(30)

log = kept('log') or []         # (number, level) that the shore does not have yet
n = kept('next') or 0           # the next reading to take

if is_open() and clock() >= n * EVERY:
    n = clock() // EVERY
    level = measure()
    feed()
    log.append((n, level))
    n += 1
    keep('log', log)
    keep('next', n)

if len(log) >= 4:
    connect()
    feed()
    for number, level in log:
        send(number, level)
    keep('log', [])

if is_open():
    deep_sleep(max(1, n * EVERY - clock()))
