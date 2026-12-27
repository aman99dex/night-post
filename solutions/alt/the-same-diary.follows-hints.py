# The starting code, changed only where the hints say so.
MOST = TOWERS // 2 + 1

def may_lead(me, ask):
    if not me.diary:
        return True
    if ask.last_round == me.diary[-1].round:
        return ask.length >= len(me.diary)
    return ask.last_round > me.diary[-1].round

def on_lead(me):
    me.next = {}
    me.same = {}
    for tower in range(TOWERS):
        me.next[tower] = len(me.diary)
        me.same[tower] = 0

def on_beat(me):
    for tower in range(TOWERS):
        if tower != me.id:
            send(me, tower, me.next[tower])

def on_page(me, page):
    if page.start > len(me.diary):
        return False
    if page.start > 0 and me.diary[page.start - 1].round != page.before:
        return False
    for i, line in enumerate(page.lines, page.start):
        if i < len(me.diary):
            if me.diary[i].round == line.round:
                continue
            me.diary = me.diary[:i]
        me.diary.append(line)
    ring(me, min(page.sure, page.start + len(page.lines)))
    return True

def on_answer(me, answer):
    if not answer.fits:
        me.next[answer.sender] = max(0, answer.start - 1)
        return
    me.next[answer.sender] = answer.upto
    me.same[answer.sender] = answer.upto
    me.same[me.id] = len(me.diary)
    counts = sorted(me.same.values())
    n = counts[-MOST]
    if n > 0 and me.diary[n - 1].round == me.round:
        ring(me, n)
