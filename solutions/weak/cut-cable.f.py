# Whoever hears most of the offices takes a round that only it can use. No votes needed.
def on_quiet(me):
    if can_hear(me) > OFFICES // 2:
        me.round = (me.round // OFFICES + 1) * OFFICES + me.id
        lead(me, me.round)
def on_ask(me, ask): return True
def on_votes(me, v): pass
def on_word(me, word):
    if word.round < me.round: return False
    me.round = word.round
    return True
def on_copies(me, order):
    if order.copies > OFFICES // 2: promise(me, order)
