# first fit decreasing, with the spread first
while is_open():
    for copy in sorted(waiting_copies(), key=lambda c: c.size, reverse=True):
        used = lines_of(copy.job)
        fits = [m for m in machines() if m.free >= copy.size]
        if fits:
            place(copy, min(fits, key=lambda m: used.count(m.line)))
    wait()
