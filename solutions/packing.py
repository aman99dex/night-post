while is_open():
    copies = waiting_copies()
    copies.sort(key=lambda c: -c.size)          # big ones first
    for copy in copies:
        used = lines_of(copy.job)
        best = None
        for m in machines():
            if m.free >= copy.size:
                # fewest sisters on the same line, then the tightest gap
                score = (used.count(m.line), m.free)
                if best is None or score < best[0]:
                    best = (score, m)
        if best:
            place(copy, best[1])
    wait()
