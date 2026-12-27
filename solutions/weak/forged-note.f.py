# Every letter from outside goes to Joss.
while is_open():
    wait()
    job = take()
    if any(p.came_by != "desk" for p in job.papers):
        ask_joss(job)
    else:
        hand_in(job, send_out(job, job.papers, job.needs))
