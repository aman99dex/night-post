# Spread over the lines, and always use the emptiest machine
while is_open():
    for copy in sorted(waiting_copies(), key=lambda c: -c.size):
        used = lines_of(copy.job)
        best = None
        for m in machines():
            if m.free >= copy.size:
                score = (used.count(m.line), -m.free)
                if best is None or score < best[0]:
                    best = (score, m)
        if best:
            place(copy, best[1])
    wait()
