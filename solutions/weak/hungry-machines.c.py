# The most each kind has ever used, with a little room on top
most = {}
while is_open():
    for rep in reports():
        if not rep.killed:
            most[rep.kind] = max(most.get(rep.kind, 0), rep.peak)
    for job in waiting_jobs():
        limit = 100
        if job.kind in most and not job.kills:
            limit = min(100, int(most[job.kind] * 1.2) + 1)
        if limit <= free():
            start(job, limit)
    wait()
