PATIENCE = 120000
copies = {}
sent = {}       # page -> when a runner last left for it
queue = {}      # page -> people waiting for that runner

while is_open():
    note = listen()
    ask = note.ask
    if note.kind == "back":
        copies[ask.page] = note.copy
        sent.pop(ask.page, None)
        for person in queue.pop(ask.page, []):
            answer(person, note.copy)
        continue
    copy = copies.get(ask.page)
    if copy and copy.good_until > now():
        answer(ask, copy)
        continue
    queue.setdefault(ask.page, []).append(ask)
    if now() - sent.get(ask.page, -PATIENCE) >= PATIENCE:
        sent[ask.page] = now()
        send_runner(ask)
