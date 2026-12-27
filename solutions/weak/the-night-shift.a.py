# Everybody takes the shortest way, charges in time, and waits politely while the next square is taken.
def needs(m, job):
    return far(m.at, job.start) + far(job.start, job.end) + far(job.end, m.home) + 60

while is_open():
    taken = {m.at for m in MACHINES}
    for m in MACHINES:
        if not m.job:
            can = [job for job in jobs() if m.power > needs(m, job)]
            if can:
                give(m, min(can, key=lambda job: far(m.at, job.start)))
        path = way(m.at, m.goal or m.home)
        if path and path[0] not in taken:
            go(m, path[0])
            taken.add(path[0])
    beat()
