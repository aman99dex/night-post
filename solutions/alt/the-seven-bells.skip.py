MOST = TOWERS // 2 + 1
NONE = ((0, 0), None)        # version, name

class Job:
    def __init__(self, captain):
        self.captain = captain
        self.keep = None     # round 2: the version and name that most towers must have
        self.heard = {}      # tower -> what it answered in this round

def push(me):
    job = me.job
    if not job:
        return
    who = job.captain
    for tower in range(TOWERS):
        if tower not in job.heard:
            if job.keep:
                send(me, tower, ('keep', who.id, who.lane, job.keep))
            else:
                send(me, tower, ('look', who.id, who.lane, None))

def on_start(me):
    me.book = me.stone or {}
    me.job = None

def on_captain(me, captain):
    me.job = Job(captain)
    push(me)

def on_beat(me):
    push(me)

def on_letter(me, letter):
    word, id, lane, entry = letter.words
    job = me.job
    if word == 'look':
        send(me, letter.sender, ('have', id, lane, me.book.get(lane, NONE)))
    elif word == 'keep':
        if entry[0] > me.book.get(lane, NONE)[0]:
            me.book[lane] = entry
            carve(me, me.book)
        send(me, letter.sender, ('kept', id, lane, None))
    elif not job or job.captain.id != id:
        return
    elif word == 'have' and not job.keep:
        job.heard[letter.sender] = entry
        if len(job.heard) >= MOST:
            job.keep = max(job.heard.values(), key=lambda e: e[0])
            if job.captain.wants == 'ask' and all(e[0] == job.keep[0] for e in job.heard.values()):
                # most towers have it already, so round 2 would change nothing
                me.job = None
                reply(me, job.captain, job.keep[1])
                return
            if job.captain.wants == 'set':
                count = job.keep[0][0] + 1
                job.keep = ((count, me.id), job.captain.name)
            job.heard = {}
            push(me)
    elif word == 'kept' and job.keep:
        job.heard[letter.sender] = True
        if len(job.heard) >= MOST:
            me.job = None
            reply(me, job.captain, job.keep[1])
