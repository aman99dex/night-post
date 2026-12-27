# Looks only at who changes a number. What a clerk changes lies with that clerk, also when all the others read it.
def plan():
    rows = {}
    for name in NAMES:
        n = look(name)
        by = [c for c in range(CLERKS) if n.changes[c]]
        rows.setdefault(by[0] if len(by) == 1 else name if by else 'nobody', []).append(name)
    parts = [row[i:i + 8] for row in rows.values() for i in range(0, len(row), 8)]
    return {name: k for k, part in enumerate(parts) for name in part} if len(parts) <= LINES else {}

while is_open():
    work(4000)
    arrange(plan())
