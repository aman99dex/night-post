# keys always come back, but the order is the order on the slip
def move(job):
    held = []
    try:
        for room in job.rooms:
            if room not in held:
                yield take_key(room)
                held.append(room)
        yield carry(job)
    finally:
        for room in held:
            give_back(room)
