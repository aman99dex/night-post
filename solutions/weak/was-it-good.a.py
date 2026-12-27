# Every old errand, and the reader decides. The new answer is always read second.
while is_open():
    change = next_change()
    better = worse = 0
    for case in CASES:
        if compare(case, run(change.old, case), run(change.new, case)) == 2:
            better += 1
        else:
            worse += 1
    if better > worse:
        keep(change)
    else:
        drop(change)
