# Gives only the keys that the job needs.
while is_open():
    wait()
    job = take()
    report = send_out(job, job.papers, job.needs)
    hand_in(job, report)
