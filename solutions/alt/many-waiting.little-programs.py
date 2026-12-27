# every call is a small program of its own that stops at each word
def talk(caller):
    words = []
    while True:
        word = yield
        if word == 'over':
            return reply(caller, words)
        if word == 'find':
            send_runner(caller)
            busy.add(caller)
            return reply(caller, (yield))
        words.append(word)

tasks, last, busy = {}, {}, set()
while is_open():
    now = clock()
    for caller in everyone():
        if caller not in tasks:
            tasks[caller] = talk(caller)
            next(tasks[caller])
            last[caller] = now
        elif caller not in busy and now - last[caller] > 9000:
            hang_up(caller)
    for caller in wait(1000):
        if caller not in tasks:
            tasks[caller] = talk(caller)
            next(tasks[caller])
        last[caller] = clock()
        try:
            tasks[caller].send(listen(caller))
        except StopIteration:
            pass
