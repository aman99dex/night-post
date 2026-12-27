away = {}    # ribbon: the note and the secret word of this visit
passes = {}  # ribbon: the newest pass

def send(visitor):
    note, word = fresh(), f"ribbon {visitor.ribbon}"
    away[visitor.ribbon] = (note, word)
    send_away(visitor, visitor.needs, note, mark_of(word))

def come_back(visitor):
    note, word = away.get(visitor.ribbon, (None, None))
    if note != visitor.note:      # this browser did not begin this visit
        return turn_away(visitor)
    got = trade(visitor.slip, word)
    if got is None:
        return turn_away(visitor)
    del away[visitor.ribbon]
    passes[visitor.ribbon] = got
    let_in(visitor, got)

def work(visitor):
    p = passes[visitor.ribbon]
    if p.until <= now():
        p = passes[visitor.ribbon] = renew(p.key)
    if p is None or (visitor.needs == "write" and p.may == "read"):
        send(visitor)
    else:
        do(visitor, p)

while is_open():
    wait()
    visitor = take()
    if visitor.ask == "enter":
        send(visitor)
    elif visitor.ask == "back":
        come_back(visitor)
    else:
        work(visitor)
