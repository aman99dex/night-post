# Keeps its place, and follows the price when it moves away.
def turn(job):
    if job.beats <= 2:
        pull()
        send(job.far + (2 if job.side == 'buy' else -2), job.lots, 'now')
    elif job.waiting != job.near:
        pull()
        send(job.near, job.lots, 'wait')
