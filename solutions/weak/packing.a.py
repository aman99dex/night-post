# Tightest gap. Packs well, but forgets the power lines
while is_open():
    for copy in sorted(waiting_copies(), key=lambda c: -c.size):
        best = None
        for m in machines():
            if m.free >= copy.size and (best is None or m.free < best.free):
                best = m
        if best:
            place(copy, best)
    wait()
