def turn(job):
    # The time is over: take the rest, even if it costs a little more.
    if job.beats <= 2:
        pull()
        worse = 2 if job.side == 'buy' else -2
        send(job.far + worse, job.lots, 'now')
        return

    # The far queue runs dry and ours is long: the price is about to leave.
    if job.far_lots < job.near_lots * 0.25:
        pull()
        send(job.far, job.lots, 'now')
        return

    # Stand in line at the best price. If we already do, keep the place.
    if job.waiting != job.near:
        if job.waiting is not None:
            pull()
        send(job.near, job.lots, 'wait')
