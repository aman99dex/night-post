import random

def on_start(me):
    me.beat = 0
    me.count = {t: 0 for t in range(TOWERS)}   # newest number I know of each tower
    me.grew = {t: 0 for t in range(TOWERS)}    # my beat when that number last grew

def on_beat(me):
    me.beat += 1
    me.count[me.id] += 1
    for to in random.sample(range(TOWERS), 2):
        send(me, to, me.count)
    for tower in range(TOWERS):
        quiet = me.beat - me.grew[tower]
        if quiet > DOZE + 8:
            mark(me, tower, 'dark')
        elif quiet > SOON // 2:
            mark(me, tower, 'doubt')
        else:
            mark(me, tower, 'up')

def on_letter(me, letter):
    for tower, n in letter.words.items():
        if n > me.count[tower]:
            # somebody remembers my life before the stop: begin above it
            me.count[tower] = n + 1 if tower == me.id else n
            me.grew[tower] = me.beat
