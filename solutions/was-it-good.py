import math

def clear(more, less, times=2):
    # Is the gap too big for luck? Luck is about the root of the number of cases that differ.
    return more - less > times * math.sqrt(more + less)

def is_better(change):
    wins, losses = {}, {}
    equal = []
    for case in CASES:
        old, new = run(change.old, case), run(change.new, case)
        old_right, new_right = check(case, old), check(case, new)
        if new_right and not old_right:
            wins[case.kind] = wins.get(case.kind, 0) + 1
        elif old_right and not new_right:
            losses[case.kind] = losses.get(case.kind, 0) + 1
        elif new_right:
            equal.append((case, old, new))
    # no kind of errand may get clearly worse. Four looks are four chances for luck, so ask for more
    for kind in losses:
        if clear(losses[kind], wins.get(kind, 0), 2.5):
            return False
    won, lost = sum(wins.values()), sum(losses.values())
    if clear(won, lost):
        return True
    if clear(lost, won):
        return False
    # equally right: now ask which one reads better, in both orders
    won = lost = 0
    for case, old, new in equal[:60]:
        a, b = compare(case, old, new), compare(case, new, old)
        if a == 2 and b == 1:
            won += 1
        elif a == 1 and b == 2:
            lost += 1
    return clear(won, lost)

while is_open():
    change = next_change()
    if is_better(change):
        keep(change)
    else:
        drop(change)
