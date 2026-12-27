# first which rule could apply, then one question for each owner and one for the clerk
while is_open():
    wait()
    letter = take()
    who, action = letter.who, letter.action
    if action not in ("read", "move"):
        refuse(letter)
        continue
    labels = [parcel(n) for n in letter.numbers]
    others = {p.owner for p in labels if p.owner != who}
    owners = {who}
    village = None
    if others and action == "read":
        owners |= {o for o in others if who in friends(o)}
    if others and action == "move":
        village = clerk_of(who)
    fine = [p.number for p in labels if p.owner in owners or (village is not None and p.village == village)]
    if fine:
        send_porter(letter, make_key(fine, action))
    else:
        refuse(letter)
