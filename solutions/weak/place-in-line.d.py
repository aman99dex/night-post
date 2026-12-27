# Keeps its place. When the price has moved away, enough is enough: take it.
def turn(job):
    if job.waiting is None and job.beats > 2:
        send(job.near, job.lots, 'wait')
    elif job.beats <= 2 or job.waiting != job.near:
        pull()
        send(job.far + (2 if job.side == 'buy' else -2), job.lots, 'now')
