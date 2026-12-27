# one big key for the whole house first, then the others
def move(job):
    held = []
    try:
        for room in [0] + sorted(set(job.rooms) - {0}):
            yield take_key(room)
            held.append(room)
        yield carry(job)
    finally:
        for room in held:
            give_back(room)
