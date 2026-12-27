# One courier reads without keys. A second one gets its report and the keys.
while is_open():
    wait()
    job = take()
    trusted = [p for p in job.papers if p.came_by == "desk"]
    outside = [p for p in job.papers if p.came_by != "desk"]
    if outside:
        report = send_out(job, outside, [])
        if job.needs:
            report = send_out(job, trusted + [report.value], job.needs)
    else:
        report = send_out(job, trusted, job.needs)
    hand_in(job, report)
