# Counts right answers on all old errands. More is better.
while is_open():
    change = next_change()
    before = after = 0
    for case in CASES:
        before += check(case, run(change.old, case))
        after += check(case, run(change.new, case))
    if after > before:
        keep(change)
    else:
        drop(change)
