def move(job):
    held = []
    try:
        # everybody takes keys in the same order, lowest room first
        for room in sorted(set(job.rooms)):
            yield take_key(room)
            held.append(room)
        yield carry(job)
    finally:
        for room in held:
            give_back(room)
