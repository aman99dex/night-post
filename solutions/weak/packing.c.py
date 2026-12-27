# Never put two copies on the same machine. The lines are forgotten
where = {}
while is_open():
    for copy in waiting_copies():
        taken = where.setdefault(copy.job, set())
        for m in machines():
            if m.free >= copy.size and m.name not in taken:
                if place(copy, m):
                    taken.add(m.name)
                break
    wait()
