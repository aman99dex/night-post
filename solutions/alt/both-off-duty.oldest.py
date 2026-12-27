# priority: who came first goes first
log = []
waiting = {}
def on_finish(v):
    waiting.pop(v.id, None)
    if not v.wrote:
        return True
    mine = set(v.wrote)
    ok = not any(id < v.id and not mine.isdisjoint(pages) for id, pages in waiting.items())
    if ok:
        read, boxes = set(v.read), set(v.searched)
        ok = not any(p in read or p[0] in boxes for w in log[v.saw:] for p in w)
    if not ok:
        waiting[v.id] = set(v.read)
        return False
    log.append(v.wrote)
    return True
