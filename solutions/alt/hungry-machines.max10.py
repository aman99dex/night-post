# max of the last ten, 10 percent on top, count killed as information too
peaks = {}
while is_open():
    for rep in reports():
        p = peaks.setdefault(rep.kind, [])
        if not rep.killed:
            p.append(rep.peak)
    for job in waiting_jobs():
        p = peaks.get(job.kind, [])[-10:]
        limit = min(100, int(max(p) * 1.1) + 1) if p else 100
        if job.kills:
            limit = min(100, max(limit, job.limit * 2))
        if limit > free():
            break
        start(job, limit)
    wait()
