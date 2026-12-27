# waits a long while, then hangs all keys back and starts again
def move(job):
    rooms = list(dict.fromkeys(job.rooms))
    while True:
        held = []
        try:
            for room in rooms:
                if not (yield take_key(room, 20000)):
                    break
                held.append(room)
            else:
                yield carry(job)
                return
        finally:
            for room in held:
                give_back(room)
