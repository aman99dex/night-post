# Tells everybody in turn "I am here", and passes on the names of all towers that are dark.
def on_start(me):
    me.beat = 0
    me.turn = me.id
    me.heard = {t: 0 for t in range(TOWERS)}
    me.dark = set()

def on_beat(me):
    me.beat += 1
    for _ in range(2):
        me.turn = (me.turn + 1) % TOWERS
        if me.turn == me.id:
            me.turn = (me.turn + 1) % TOWERS
        send(me, me.turn, me.dark)
    for t in range(TOWERS):
        quiet = me.beat - me.heard[t]
        if quiet > 36 and t != me.id:
            me.dark.add(t)
        mark(me, t, 'dark' if t in me.dark else 'doubt' if quiet > 18 else 'up')

def on_letter(me, letter):
    me.dark |= letter.words
    me.dark.discard(letter.sender)
    me.heard[letter.sender] = me.beat
