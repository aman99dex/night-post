# Goes to the other side as soon as fewer than ten lots are left there. Uses plain limit orders for everything.
def turn(job):
    if job.beats <= 2:
        pull()
        worse = 2 if job.side == 'buy' else -2
        send(job.far + worse, job.lots, 'limit')
        return

    if job.far_lots < 10:
        pull()
        send(job.far, job.lots, 'limit')
        return

    if job.waiting != job.near:
        if job.waiting is not None:
            pull()
        send(job.near, job.lots, 'limit')
