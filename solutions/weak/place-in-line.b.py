# A fresh order at the newest price, on every beat.
def turn(job):
    pull()
    if job.beats <= 2:
        send(job.far + (2 if job.side == 'buy' else -2), job.lots, 'now')
    else:
        send(job.near, job.lots, 'wait')
