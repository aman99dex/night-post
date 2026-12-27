# the big job locks the whole book after its first miss
last = {}
box = {}
boss = None
def on_finish(v):
    global boss
    if not v.wrote:
        return True
    if boss not in (None, v.id):
        return False
    if any(last.get(p, 0) > v.saw for p in v.read) or any(box.get(d, 0) > v.saw for d in v.searched):
        if v.does == 'closes the week':
            boss = v.id
        return False
    boss = None
    for p in v.wrote:
        last[p] = box[p[0]] = count() + 1
    return True
