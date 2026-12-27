# The average of what each kind used so far
total = {}
count = {}
while is_open():
    for rep in reports():
        if not rep.killed:
            total[rep.kind] = total.get(rep.kind, 0) + rep.peak
            count[rep.kind] = count.get(rep.kind, 0) + 1
    for job in waiting_jobs():
        limit = 100
        if job.kills:
            limit = min(100, job.limit * 2)
        elif job.kind in count:
            limit = max(1, total[job.kind] // count[job.kind])
        if limit <= free():
            start(job, limit)
    wait()
