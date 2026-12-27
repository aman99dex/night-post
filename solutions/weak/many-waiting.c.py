# sends a runner, then stands and waits for him
heard = {}       # caller -> the words so far
since = {}       # caller -> the tick of the last sign of life
ours = set()     # callers who wait for a page. Their silence is our fault
checked = 0

def end(caller):
    for memory in (heard, since):
        memory.pop(caller, None)
    ours.discard(caller)

while is_open():
    # everyone in this list has a word ready, so listen() never waits
    for caller in wait(1000):
        word = listen(caller)
        since[caller] = clock()
        if word == 'over':
            reply(caller, heard[caller])
            end(caller)
        elif word == 'find':
            send_runner(caller)
            reply(caller, listen(caller))
            end(caller)
        elif word.startswith('page'):
            reply(caller, word)
            end(caller)
        else:
            heard.setdefault(caller, []).append(word)
    if clock() - checked < 1000:
        continue
    checked = clock()
    for caller in everyone():
        if caller in ours:
            continue
        if clock() - since.setdefault(caller, clock()) > 8000:
            hang_up(caller)
            end(caller)
