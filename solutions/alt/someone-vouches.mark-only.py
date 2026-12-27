away = {}    # ribbon: the note and the secret word of this visit
passes = {}  # ribbon: the newest pass

def send(visitor):
    word = fresh()
    away[visitor.ribbon] = word
    send_away(visitor, visitor.needs, '', mark_of(word))

def come_back(visitor):
    got = trade(visitor.slip, away.get(visitor.ribbon))
    if got is None:
        return turn_away(visitor)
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
