# deep sleep and a dog, but the radio is used for every single reading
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

if log:
    connect()
    feed()
    for number, level in log:
        send(number, level)
    keep('log', [])

if is_open():
    deep_sleep(max(1, n * EVERY - clock()))
