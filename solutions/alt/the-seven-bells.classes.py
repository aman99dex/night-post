# Each lane is carved on its own. Phases are numbers, answers are sets.
from collections import namedtuple
Entry = namedtuple('Entry', 'no tower name')
class Work:
    def __init__(self, captain):
        self.captain, self.phase, self.best, self.seen = captain, 1, Entry(0, -1, None), set()
def newer(a, b):
    return a if (a.no, a.tower) > (b.no, b.tower) else b
def on_start(me):
    me.book = dict(me.stone) if me.stone else {}
    me.work = None
def tell_all(me):
    w = me.work
    for t in range(TOWERS):
        if t not in w.seen:
            send(me, t, {'job': w.captain.id, 'phase': w.phase, 'lane': w.captain.lane, 'entry': w.best, 'back': False})
def on_captain(me, captain):
    me.work = Work(captain)
    tell_all(me)
def on_beat(me):
    if me.work:
        tell_all(me)
def on_letter(me, letter):
    m = letter.words
    mine = me.book.get(m['lane'], Entry(0, -1, None))
    if not m['back']:
        if m['phase'] == 2 and newer(m['entry'], mine) is not mine and m['entry'] != mine:
            me.book[m['lane']] = mine = m['entry']
            carve(me, me.book)
        send(me, letter.sender, {**m, 'entry': mine, 'back': True})
        return
    w = me.work
    if not w or w.captain.id != m['job'] or w.phase != m['phase']:
        return
    w.seen.add(letter.sender)
    if w.phase == 1:
        w.best = newer(m['entry'], w.best)
    if len(w.seen) * 2 > TOWERS:
        if w.phase == 1:
            if w.captain.wants == 'set':
                w.best = Entry(w.best.no + 1, me.id, w.captain.name)
            w.phase, w.seen = 2, set()
            tell_all(me)
        else:
            me.work = None
            reply(me, w.captain, w.best.name)
