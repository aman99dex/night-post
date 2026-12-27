# Rings a line only when every tower has it. Safe, but one sleeping tower stops all bells.
MOST = TOWERS // 2 + 1

def may_lead(me, ask):
    # Only a tower whose diary is at least as new as mine. The round of the last line counts first.
    last = me.diary[-1].round if me.diary else 0
    return (ask.last_round, ask.length) >= (last, len(me.diary))

def on_lead(me):
    me.next = [len(me.diary)] * TOWERS   # where I will try the next page
    me.same = [0] * TOWERS               # what I know for certain

def on_beat(me):
    for tower in range(TOWERS):
        if tower != me.id:
            send(me, tower, me.next[tower])

def on_page(me, page):
    # The page only fits if the line before it is the same in both diaries.
    if page.start > len(me.diary):
        return False
    if page.start > 0 and me.diary[page.start - 1].round != page.before:
        return False
    for i, line in enumerate(page.lines, page.start):
        if i < len(me.diary) and me.diary[i].round != line.round:
            del me.diary[i:]             # rub out only from a line that is really different
        if i == len(me.diary):
            me.diary.append(line)
    ring(me, min(page.sure, page.start + len(page.lines)))
    return True

def on_answer(me, answer):
    tower = answer.sender
    if not answer.fits:
        me.next[tower] = max(me.same[tower], min(answer.start - 1, answer.length))
        return
    me.same[tower] = max(me.same[tower], answer.upto)
    me.next[tower] = max(me.next[tower], answer.upto)
    me.same[me.id] = len(me.diary)
    n = min(me.same)
    # Counting copies is only safe for a line of my own round.
    if n > 0 :
        ring(me, n)
