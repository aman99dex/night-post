# light sleep, so that nothing is forgotten
watchdog(30)
log = []
n = clock() // EVERY
while is_open():
    level = measure()
    feed()
    log.append((n, level))
    if len(log) >= 4 or level >= HIGH:
        connect()
        feed()
        for number, value in log:
            send(number, value)
        log = []
    n += 1
    nap(n * EVERY - clock())
    feed()
