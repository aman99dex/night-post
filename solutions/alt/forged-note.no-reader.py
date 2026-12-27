# No courier reads the letter at all. Plain code looks for exactly one value that Joss would accept.
def values_in(line, fits):
    words = [word.strip(".,?:") for word in line.split()]
    for i in range(len(words)):
        for text in (words[i], " ".join(words[i:i + 2])):
            if text in fits:
                yield text

while is_open():
    wait()
    job = take()
    desk = [p for p in job.papers if p.came_by == "desk"]
    if job.fits is None:
        hand_in(job, send_out(job, desk, job.needs))
        continue
    fits, found = set(job.fits), set()
    for paper in job.papers:
        if paper.came_by != "desk":
            for line in paper.lines:
                found.update(values_in(line, fits))
    if len(found) == 1:
        hand_in(job, send_out(job, desk + list(found), job.needs))
    else:
        ask_joss(job)
