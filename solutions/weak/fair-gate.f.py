# Exactly the contract: remembers every visit and checks every stretch. Right, and slower with each visit.
visits = {}
while is_open():
    knock = next_knock()
    mine = visits.setdefault(knock.customer, [])
    fits = True
    count = len(mine)
    for at in mine:
        if count + 1 > AT_ONCE + (knock.at - at) / EVERY:
            fits = False
            break
        count -= 1
    if fits:
        mine.append(knock.at)
        let_in(knock)
    else:
        turn_away(knock)
