# One number for each drawer is enough: whoever used a drawer that has changed must look again.
changed = {}

def on_finish(visit):
    if not visit.wrote:
        return True
    drawers = set(visit.searched)
    for drawer, name in visit.read:
        drawers.add(drawer)
    for drawer in drawers:
        if changed.get(drawer, 0) > visit.saw:
            return False
    for drawer, name in visit.wrote:
        changed[drawer] = count() + 1
    return True
