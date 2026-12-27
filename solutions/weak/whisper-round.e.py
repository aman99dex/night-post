# No counting: a letter says how many beats old my news of each tower is, and the youngest news wins.
import random
def on_start(me):
    me.age = [0] * TOWERS
def on_beat(me):
    for t in range(TOWERS):
        if t != me.id:
            me.age[t] += 1
            mark(me, t, 'up' if me.age[t] < 13 else 'doubt' if me.age[t] < 38 else 'dark')
    others = [t for t in range(TOWERS) if t != me.id]
    for t in random.sample(others, 2):
        send(me, t, me.age)
def on_letter(me, letter):
    for t, a in enumerate(letter.words):
        if a < me.age[t]:
            me.age[t] = a
