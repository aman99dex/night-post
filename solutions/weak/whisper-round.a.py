# One tower keeps the great list. Everybody tells it "I am here", and it tells everybody the list.
def on_start(me):
    me.beat = 0
    me.turn = 0
    me.heard = {t: 0 for t in range(TOWERS)}
    me.said = {}

def on_beat(me):
    me.beat += 1
    if me.id != 0:
        send(me, 0, 'here')
        return
    words = {}
    for t in range(1, TOWERS):
        quiet = me.beat - me.heard[t]
        words[t] = 'dark' if quiet > 35 else 'doubt' if quiet > 11 else 'up'
        mark(me, t, words[t])
    for _ in range(2):
        me.turn = me.turn % (TOWERS - 1) + 1
        send(me, me.turn, words)

def on_letter(me, letter):
    if me.id == 0:
        me.heard[letter.sender] = me.beat
    else:
        for t, word in letter.words.items():
            if t != me.id:
                mark(me, t, word)
