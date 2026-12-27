# sleeps for a fixed time, and is a little later every day
# This file runs from the top after every deep sleep, and after every bite of the dog.
watchdog(30)

log = kept('log') or []         # (number, level) that the shore does not have yet
n = kept('next') or 0           # the next reading to take

if is_open():
    level = measure()
    feed()
    log.append((n, level))
    n += 1
    keep('log', log)
    keep('next', n)

if len(log) >= 4 or any(level >= HIGH for number, level in log):
    connect()
    feed()
    for number, level in log:
        send(number, level)
    keep('log', [])

if is_open():
    deep_sleep(EVERY)
