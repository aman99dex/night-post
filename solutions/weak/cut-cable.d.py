# The office with the lowest number always leads. No voting needed.
def on_quiet(me):
    if me.id == 0:
        lead(me, 1)

def on_ask(me, ask):
    return False

def on_votes(me, votes):
    pass

def on_word(me, word):
    return True

def on_copies(me, order):
    if order.copies > OFFICES // 2:
        promise(me, order)
