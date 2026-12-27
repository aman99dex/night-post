# Whoever was sent back most often goes first. Short visits are sent back faster, so they always win.
log = []
waiting = {}
def on_finish(v):
    waiting.pop(v.id, None)
    if not v.wrote:
        return True
    mine = set(v.wrote)
    ok = not any(back > v.back and not mine.isdisjoint(pages) for back, pages in waiting.values())
    if ok:
        read, boxes = set(v.read), set(v.searched)
        ok = not any(p in read or p[0] in boxes for w in log[v.saw:] for p in w)
    if not ok:
        waiting[v.id] = (v.back + 1, set(v.read))
        return False
    log.append(v.wrote)
    return True
