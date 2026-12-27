# Start small and double after every kill
while is_open():
    for job in waiting_jobs():
        limit = min(100, job.limit * 2) if job.kills else 10
        if limit <= free():
            start(job, limit)
    wait()
