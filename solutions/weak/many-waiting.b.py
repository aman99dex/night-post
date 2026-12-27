# hears everybody, and never hangs up
heard = {}
while is_open():
    for caller in wait():
        word = listen(caller)
        if word == 'over':
            reply(caller, heard[caller])
        elif word == 'find':
            send_runner(caller)
        elif word.startswith('page'):
            reply(caller, word)
        else:
            heard.setdefault(caller, []).append(word)
