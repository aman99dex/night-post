# hard spread: never a second copy on a line unless two lines are already used
while is_open():
    for copy in sorted(waiting_copies(), key=lambda c: -c.size):
        used = set(lines_of(copy.job))
        best = None
        for m in machines():
            if m.free < copy.size or (m.line in used and len(used) < 2):
                continue
            if best is None or m.free < best.free:
                best = m
        if best:
            place(copy, best)
    wait()
