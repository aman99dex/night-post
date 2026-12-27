# As careful as can be with letters from the street. A copy was made by our own courier, so it is fine.
while is_open():
    wait()
    job = take()
    trusted = [p for p in job.papers if p.came_by != "street"]
    outside = [p for p in job.papers if p.came_by == "street"]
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
