where = {}
kept = {}
while is_open():
    wait()
    event = next_event()
    if event.kind == 'heartbeat':
        where[event.person] = event.hall
        for m in kept.pop(event.person, []):
            if not show(event.person, event.hall, m):
                kept.setdefault(event.person, []).append(m)
    else:
        for person in event.people:
            if person not in where or not show(person, where[person], event):
                kept.setdefault(person, []).append(event)
