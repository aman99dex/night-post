# one small object for each call, and the oldest silence always at the front of a dict
class Call:
    def __init__(self, caller):
        self.caller = caller
        self.words = []
        self.waits_for_us = False

calls = {}

def touch(caller):
    call = calls.pop(caller, None) or Call(caller)
    call.seen = clock()
    calls[caller] = call          # now the newest
    return call

def on_word(call, word):
    if word == 'over':
        reply(call.caller, call.words)
        del calls[call.caller]
    elif word == 'find':
        call.waits_for_us = True
        send_runner(call.caller)
    elif word.startswith('page'):
        reply(call.caller, word)
        del calls[call.caller]
    else:
        call.words.append(word)

next_look = 0
while is_open():
    for caller in wait(2000):
        on_word(touch(caller), listen(caller))
    if clock() >= next_look:
        next_look = clock() + 3000
        for caller in everyone():
            if caller not in calls:
                touch(caller)
    dead = []
    for caller, call in calls.items():
        if clock() - call.seen <= 8000:
            break
        if not call.waits_for_us:
            dead.append(caller)
    for caller in dead:
        hang_up(caller)
        del calls[caller]
