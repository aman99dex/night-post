# the right order, but a stuck drawer keeps the keys
def move(job):
    rooms = sorted(set(job.rooms))
    for room in rooms:
        yield take_key(room)
    yield carry(job)
    for room in rooms:
        give_back(room)
