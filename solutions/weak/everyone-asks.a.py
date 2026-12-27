# One runner per page, and complete trust that the runner comes back.
copies = {}
queue = {}
while is_open():
    note = listen()
    ask = note.ask
    if note.kind == "back":
        copies[ask.page] = note.copy
        for person in queue.pop(ask.page, []):
            answer(person, note.copy)
        continue
    copy = copies.get(ask.page)
    if copy and copy.good_until > now():
        answer(ask, copy)
    elif ask.page in queue:
        queue[ask.page].append(ask)
    else:
        queue[ask.page] = [ask]
        send_runner(ask)
