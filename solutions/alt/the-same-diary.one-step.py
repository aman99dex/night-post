# Straight from the paper: one step back for each refusal, a page only on the beat.
def may_lead(me, ask):
    if not me.diary:
        return True
    last = me.diary[-1]
    if ask.last_round != last.round:
        return ask.last_round > last.round
    return ask.length >= len(me.diary)

def on_lead(me):
    me.next = {}
    me.match = {}
    for t in range(TOWERS):
        me.next[t] = len(me.diary)
        me.match[t] = 0

def on_beat(me):
    for t in range(TOWERS):
        if t != me.id:
            send(me, t, me.next[t])

def on_page(me, page):
    if page.start > len(me.diary):
        return False
    if page.start > 0 and me.diary[page.start - 1].round != page.before:
        return False
    for i in range(len(page.lines)):
        at = page.start + i
        if at < len(me.diary):
            if me.diary[at].round != page.lines[i].round:
                me.diary = me.diary[:at]
                me.diary.append(page.lines[i])
        else:
            me.diary.append(page.lines[i])
    ring(me, min(page.sure, page.start + len(page.lines)))
    return True

def on_answer(me, answer):
    t = answer.sender
    if answer.fits:
        me.next[t] = answer.upto
        me.match[t] = max(answer.upto, me.match[t])
    elif me.next[t] > 0:
        me.next[t] -= 1
    me.match[me.id] = len(me.diary)
    for n in range(me.rung + 1, len(me.diary) + 1):
        have = 0
        for t in range(TOWERS):
            if me.match[t] >= n:
                have += 1
        if have > TOWERS // 2 and me.diary[n - 1].round == me.round:
            ring(me, n)
