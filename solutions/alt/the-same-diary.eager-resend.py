# Dicts, no commit helper, sends again at once after an answer, finds the majority with a loop.
def newest(diary):
    return (diary[-1].round, len(diary)) if diary else (0, 0)

def may_lead(me, ask):
    return newest(me.diary) <= (ask.last_round, ask.length)

def on_lead(me):
    me.next_index = {t: len(me.diary) for t in range(TOWERS) if t != me.id}
    me.match_index = {t: 0 for t in range(TOWERS) if t != me.id}

def on_beat(me):
    for t in me.next_index:
        send(me, t, me.next_index[t])

def on_page(me, page):
    start = page.start
    if start and (len(me.diary) < start or me.diary[start - 1].round != page.before):
        return False
    at = start
    for line in page.lines:
        if at >= len(me.diary):
            me.diary.append(line)
        elif me.diary[at].round != line.round:
            me.diary[at:] = [line]
        at += 1
    if page.sure > me.rung:
        ring(me, min(page.sure, at))
    return True

def on_answer(me, answer):
    t = answer.sender
    if answer.fits:
        me.match_index[t] = max(me.match_index[t], answer.upto)
        me.next_index[t] = me.match_index[t]
        if answer.upto + 8 <= len(me.diary):
            send(me, t, me.next_index[t])
        for n in range(len(me.diary), me.rung, -1):
            if me.diary[n - 1].round != me.round:
                break
            if 1 + sum(1 for m in me.match_index.values() if m >= n) > TOWERS / 2:
                ring(me, n)
                break
    elif answer.start == me.next_index[t]:
        me.next_index[t] = max(0, min(answer.start - 4, answer.length))
        send(me, t, me.next_index[t])
