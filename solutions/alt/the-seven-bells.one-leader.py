# One tower is the captain of captains: every wish goes through one list that most towers have.
import random
MOST = TOWERS // 2 + 1

def on_start(me):
    me.round, me.vote, me.log = 0, None, []
    if me.stone:
        me.round, me.vote, log = me.stone
        me.log = list(log)
    me.role = 'follow'
    me.boss = None
    me.done = 0           # lines that are decided
    me.applied = 0
    me.book = {}
    me.seen = set()
    me.job = None
    calm(me)

def calm(me):
    me.quiet = random.randint(5, 12)

def keep(me):
    carve(me, (me.round, me.vote, me.log))

def newer(me, round):
    if round > me.round:
        me.round, me.vote, me.role, me.boss = round, None, 'follow', None
        keep(me)

def others(me):
    return [t for t in range(TOWERS) if t != me.id]

def on_captain(me, captain):
    me.job = captain
    push(me)

def push(me):
    c = me.job
    wish = (me.id, c.id, c.lane, c.wants, c.name)
    if me.role == 'lead':
        add(me, wish)
    elif me.boss is not None:
        send(me, me.boss, ('wish', me.round, wish))

def add(me, wish):
    if any(line[1][:2] == wish[:2] for line in me.log[-60:]):
        return
    me.log.append((me.round, wish))
    keep(me)
    share(me)

def share(me):
    for t in others(me):
        page(me, t)

def page(me, t):
    n = me.next[t]
    send(me, t, ('page', me.round, n, me.log[n - 1][0] if n else 0, me.log[n:n + 20], me.done))

def on_beat(me):
    if me.role == 'lead':
        share(me)
    else:
        me.quiet -= 1
        if me.quiet <= 0:
            me.round += 1
            me.vote, me.role, me.boss, me.yes = me.id, 'ask', None, {me.id}
            keep(me)
            calm(me)
            for t in others(me):
                send(me, t, ('vote', me.round, len(me.log), me.log[-1][0] if me.log else 0))
    if me.job:
        push(me)

def on_letter(me, letter):
    kind, round, *rest = letter.words
    who = letter.sender
    newer(me, round)
    if kind == 'vote':
        length, last = rest
        mine = me.log[-1][0] if me.log else 0
        ok = round == me.round and me.vote in (None, who) and (last, length) >= (mine, len(me.log))
        if ok:
            me.vote = who
            keep(me)
            calm(me)
        send(me, who, ('yes' if ok else 'no', me.round))
    elif round < me.round:
        send(me, who, ('no', me.round))
    elif kind == 'yes' and me.role == 'ask':
        me.yes.add(who)
        if len(me.yes) >= MOST:
            me.role, me.boss = 'lead', me.id
            me.next = [len(me.log)] * TOWERS
            me.same = [0] * TOWERS
            me.log.append((me.round, (None, None, None, 'rest', None)))
            keep(me)
            share(me)
    elif kind == 'page':
        start, before, lines, done = rest
        me.role, me.boss = 'follow', who
        calm(me)
        if start > len(me.log) or start and me.log[start - 1][0] != before:
            send(me, who, ('bad', me.round, min(start - 1, len(me.log))))
            return
        for i, line in enumerate(lines, start):
            if i < len(me.log) and me.log[i][0] != line[0]:
                del me.log[i:]
            if i == len(me.log):
                me.log.append(line)
        if lines:
            keep(me)
        end = start + len(lines)
        me.done = max(me.done, min(done, end))
        apply(me)
        send(me, who, ('good', me.round, end))
    elif kind == 'bad' and me.role == 'lead':
        me.next[who] = max(me.same[who], min(me.next[who], rest[0]))
        page(me, who)
    elif kind == 'good' and me.role == 'lead':
        more = rest[0] > me.same[who]
        me.same[who] = max(me.same[who], rest[0])
        me.next[who] = max(me.next[who], me.same[who])
        me.same[me.id] = len(me.log)
        n = sorted(me.same)[-MOST]
        if n > me.done and me.log[n - 1][0] == me.round:
            me.done = n
            apply(me)
            share(me)
        elif more and me.next[who] < len(me.log):
            page(me, who)
    elif kind == 'wish' and me.role == 'lead':
        add(me, rest[0])

def apply(me):
    while me.applied < me.done:
        tower, id, lane, wants, name = me.log[me.applied][1]
        me.applied += 1
        if wants == 'rest' or (tower, id) in me.seen:
            continue
        me.seen.add((tower, id))
        if wants == 'set':
            me.book[lane] = name
        if tower == me.id and me.job and me.job.id == id:
            job, me.job = me.job, None
            reply(me, job, me.book.get(lane))
