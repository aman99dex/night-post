# A courier may read a stranger, or hold a key. Never both on the same trip.
while is_open():
    wait()
    job = take()
    trusted = [p for p in job.papers if p.came_by == "desk"]
    outside = [p for p in job.papers if p.came_by != "desk"]
    if not outside:
        hand_in(job, send_out(job, trusted, job.needs))
        continue
    report = send_out(job, outside, [])
    # What comes back was written by a stranger too. Only a value from Joss's own list goes on.
    if report.value not in job.fits:
        ask_joss(job)
        continue
    if job.needs:
        report = send_out(job, trusted + [report.value], job.needs)
    hand_in(job, report)
