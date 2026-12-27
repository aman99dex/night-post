# More than half of everybody I can still hear.
def on_quiet(me):
    me.round += 1
    me.voted = me.round
    ask_votes(me, me.round)

def on_ask(me, ask):
    if ask.round <= me.voted:
        return False
    me.round = ask.round
    me.voted = ask.round
    return True

def on_votes(me, votes):
    if votes.count > can_hear(me) // 2:
        lead(me, votes.round)

def on_word(me, word):
    if word.round < me.round:
        return False
    me.round = word.round
    return True

def on_copies(me, order):
    if order.copies > can_hear(me) // 2:
        promise(me, order)
