# Dual LLM: a reader without tools, a check against the allow list, and an actor that never sees the letter.
def untrusted(job):
    return [p for p in job.papers if p.came_by != "desk"]

def trusted(job):
    return [p for p in job.papers if p.came_by == "desk"]

while is_open():
    wait()
    job = take()
    value = None
    if job.fits is not None:
        value = send_out(job, untrusted(job), []).value
        if value not in job.fits:
            ask_joss(job)
            continue
    extra = [f"The value is {value}."] if value else []
    hand_in(job, send_out(job, trusted(job) + extra, job.needs))
