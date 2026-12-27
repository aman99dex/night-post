# Ping one tower a beat. No answer: ask a friend to try. Still nothing: spread a doubt,
# and let the doubted tower say no with a higher number, before I say it aloud.
import random
WAIT = 4       # beats to wait for an answer
GRACE = 8      # beats in which a doubted tower may defend itself
RANK = {'up': 0, 'doubt': 1, 'dark': 2}

def on_start(me):
    me.beat = 0
    me.number = 0
    me.life = {t: (0, 'up') for t in range(TOWERS)}
    me.since = {t: 0 for t in range(TOWERS)}
    me.news = {}        # tower -> how often I told it
    me.pings = {}       # tower -> beat of my first unanswered ping
    me.wants = {}       # tower -> who asked me to try it
    me.mail = []        # letters to answer: (to, kind, about)
    me.round = []
    tell(me, me.id, 0, 'up')

def tell(me, t, number, word):
    me.life[t] = (number, word)
    me.since[t] = me.beat
    me.news[t] = 0

def learn(me, t, number, word):
    if t == me.id:
        if number > me.number or (number == me.number and word != 'up'):
            me.number = number + 1
            tell(me, t, me.number, 'up')
        return
    known, old = me.life[t]
    if (number, RANK[word]) > (known, RANK[old]):
        tell(me, t, number, word)

def post(me, to, kind, about):
    # always: what I think of you, and that I am here
    news = [(to, *me.life[to]), (me.id, me.number, 'up')]
    for t in sorted(me.news, key=me.news.get)[:8]:
        news.append((t, *me.life[t]))
        me.news[t] += 1
        if me.news[t] > 14:
            del me.news[t]
    send(me, to, (kind, about, news))

def on_beat(me):
    me.beat += 1
    for t, at in list(me.pings.items()):
        if me.beat - at in (WAIT, WAIT + 2, WAIT + 4):
            friend = random.choice([f for f in range(TOWERS) if f != me.id and f != t])
            me.mail.append((friend, 'try', t))
        if me.beat - at > 3 * WAIT:
            del me.pings[t]
            learn(me, t, me.life[t][0], 'doubt')
    boats = 2
    while boats and me.mail:
        post(me, *me.mail.pop(0))
        boats -= 1
    if boats:
        if not me.round:
            me.round = [t for t in range(TOWERS) if t != me.id]
            random.shuffle(me.round)
        t = me.round.pop()
        me.pings.setdefault(t, me.beat)
        post(me, t, 'ping', me.id)
    for t in range(TOWERS):
        if t != me.id:
            number, word = me.life[t]
            quiet = me.beat - me.since[t]
            if word == 'doubt' and quiet > 26:
                learn(me, t, number, 'dark')
                word = 'dark'
            mark(me, t, 'up' if word == 'doubt' and quiet < GRACE else word)

def alive(me, t):
    me.pings.pop(t, None)

def on_letter(me, letter):
    kind, about, news = letter.words
    for t, number, word in news:
        learn(me, t, number, word)
    alive(me, letter.sender)
    for friend in me.wants.pop(letter.sender, ()):
        me.mail.append((friend, 'yes', letter.sender))
    if kind == 'ping':
        me.mail.append((about, 'yes', me.id))       # about: who wants to know
    elif kind == 'yes':
        alive(me, about)
    elif kind == 'try':
        me.wants.setdefault(about, set()).add(letter.sender)
        me.mail.append((about, 'ping', me.id))
