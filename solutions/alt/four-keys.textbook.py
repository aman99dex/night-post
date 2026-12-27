def move(job):
    order = sorted(set(job.rooms))
    taken = []
    for room in order:
        yield take_key(room)
        taken.append(room)
    try:
        yield carry(job)
    except OSError:
        print("drawer stuck in", job.id)
    for room in reversed(taken):
        give_back(room)
