# Majorities everywhere, but nobody remembers rounds: any chief is a chief.
def on_quiet(me):
    me.round += 1
    ask_votes(me, me.round)

def on_ask(me, ask):
    return True

def on_votes(me, votes):
    if votes.count > OFFICES // 2:
        lead(me, votes.round)

def on_word(me, word):
    return True

def on_copies(me, order):
    if order.copies > OFFICES // 2:
        promise(me, order)
