# One middle guess for everybody
while is_open():
    for job in waiting_jobs():
        limit = 100 if job.kills else 40
        if limit <= free():
            start(job, limit)
    wait()
