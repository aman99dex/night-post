# holds only one key at a time, so nobody can block anybody
def move(job):
    for room in sorted(set(job.rooms)):
        yield take_key(room)
        give_back(room)
    yield carry(job)
