# Orchestrator and workers: connected components become work packages, small ones are packed together.
from collections import defaultdict

state = {}

def packages(needs, facts):
    parent = {}
    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x
    todo = [p for p in needs if p not in facts]
    for p in todo:
        parent[p] = p
    for p in todo:
        n = needs[p]
        if n is not None and n not in facts:
            parent[find(p)] = find(n)
    groups = defaultdict(list)
    for p in todo:
        groups[find(p)].append(p)
    bins = []
    for g in sorted(groups.values(), key=len, reverse=True):
        for b in bins:
            if len(b) + len(g) <= SATCHEL:
                b.extend(g)
                break
        else:
            bins.append(list(g))
    return bins

def dispatch(q):
    s = state[q.id]
    work = packages(s["needs"], s["facts"])
    if not work:
        answer(q, s["facts"])
        return
    s["running"] = len(work)
    for w in work:
        send(q, w, s["facts"])

while is_open():
    item = next_item()
    if item.what == "question":
        needs = {}
        for part in plan(item):
            needs[part.asks] = part.needs
        state[item.id] = {"needs": needs, "facts": {}, "running": 0}
        dispatch(item)
    else:
        s = state[item.question.id]
        for note in item.notes:
            if note.seen:
                s["facts"][note.part] = note.fact
        s["running"] -= 1
        if s["running"] == 0:
            dispatch(item.question)
