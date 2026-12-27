# best fit in arrival order, spread first
while is_open():
    for copy in waiting_copies():
        used = lines_of(copy)
        fits = [m for m in machines() if m.free >= copy.size]
        if fits:
            place(copy, min(fits, key=lambda m: (used.count(m.line), m.free - copy.size)))
    wait()
