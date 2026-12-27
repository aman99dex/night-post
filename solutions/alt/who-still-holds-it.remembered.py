# generations: new cards, a remembered list, full walk when closed
young = []
is_young = set()
remembered = set()
def made(c):
    young.append(c); is_young.add(c)
def tied(a, b):
    if a is not None and a not in is_young and b in is_young: remembered.add(a)
def untied(a, b): pass
def mark(start, only_young):
    seen = set(); todo = list(start)
    while todo:
        c = todo.pop()
        if c in seen or (only_young and c not in is_young): continue
        seen.add(c); todo.extend(threads(c))
    return seen
def tidy(closed):
    global young, is_young, remembered
    if closed:
        seen = mark(hands(), False)
        for c in wall():
            if c not in seen: take_down(c)
    elif free_pegs() < PEGS // 4:
        start = hands()
        for a in remembered: start.extend(threads(a))
        seen = mark(start, True)
        for c in young:
            if c not in seen: take_down(c)
    else: return
    young = []; is_young = set(); remembered = set()
