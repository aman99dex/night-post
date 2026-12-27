# While a runner is out, shows people the old copy.
copies = {}
sent = {}
while is_open():
    note = listen()
    ask = note.ask
    if note.kind == "back":
        copies[ask.page] = note.copy
        sent.pop(ask.page, None)
        answer(ask, note.copy)
        continue
    copy = copies.get(ask.page)
    if copy:
        answer(ask, copy)
        if copy.good_until > now() or now() - sent.get(ask.page, -120000) < 120000:
            continue
    sent[ask.page] = now()
    send_runner(ask)
