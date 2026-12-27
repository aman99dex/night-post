# waits for one key with empty hands, then only tries the others
def move(job):
    rooms = list(set(job.rooms))
    first = 0
    while True:
        held = []
        order = rooms[first:] + rooms[:first]
        yield take_key(order[0])
        held.append(order[0])
        for room in order[1:]:
            if not (yield take_key(room, 1)):
                break
            held.append(room)
        if len(held) == len(rooms):
            break
        first = rooms.index(room)       # wait for the one that was missing
        for room in held:
            give_back(room)
    try:
        yield carry(job)
    finally:
        for room in held:
            give_back(room)
