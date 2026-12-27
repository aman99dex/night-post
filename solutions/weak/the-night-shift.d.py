# Safe: only one machine is ever on the road. The others stay at home.
m = MACHINES[0]
while is_open():
    if not m.job:
        for job in jobs():
            if m.power > far(m.at, job.start) + far(job.start, job.end) + far(job.end, m.home) + 5:
                give(m, job)
                break
    path = way(m.at, m.goal or m.home)
    if path:
        go(m, path[0])
    beat()
