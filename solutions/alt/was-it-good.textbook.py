# Paired evaluation: McNemar for the exact check, a sign test for the judge with the order swapped, and a guard for each slice.
def p_value(wins, losses):
    n = wins + losses
    if n == 0:
        return 1.0
    # the tail of a fair coin, built up term by term
    term = 0.5 ** n
    total = term
    for i in range(min(wins, losses)):
        term *= (n - i) / (i + 1)
        total += term
    return min(1.0, 2 * total)

def verdict(wins, losses, alpha=0.05):
    if p_value(wins, losses) >= alpha:
        return 0
    return 1 if wins > losses else -1

def evaluate(change):
    table = {}
    both = []
    for case in CASES:
        a, b = run(change.old, case), run(change.new, case)
        ra, rb = check(case, a), check(case, b)
        w, l = table.get(case.kind, (0, 0))
        table[case.kind] = (w + (rb and not ra), l + (ra and not rb))
        if ra and rb:
            both.append((case, a, b))
    if any(verdict(w, l, 0.01) < 0 for w, l in table.values()):
        return False
    v = verdict(sum(w for w, _ in table.values()), sum(l for _, l in table.values()))
    if v:
        return v > 0
    w = l = 0
    for case, a, b in both[:80]:
        first, second = compare(case, a, b), compare(case, b, a)
        if first == 2 and second == 1:
            w += 1
        if first == 1 and second == 2:
            l += 1
    return verdict(w, l) > 0

while is_open():
    change = next_change()
    if evaluate(change):
        keep(change)
    else:
        drop(change)
