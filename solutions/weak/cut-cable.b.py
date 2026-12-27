# A proper election. Once chosen, the chief may simply say yes.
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
    if votes.count > OFFICES // 2:
        lead(me, votes.round)

def on_word(me, word):
    if word.round < me.round:
        return False
    me.round = word.round
    return True

def on_copies(me, order):
    promise(me, order)
