from functools import cache

def may_read(who, label, friends_of, village_of):
    return label.owner == who or who in friends_of(label.owner)

def may_move(who, label, friends_of, village_of):
    return label.owner == who or label.village == village_of(who)

RULES = {"read": may_read, "move": may_move}

while is_open():
    wait()
    letter = take()
    rule = RULES.get(letter.action)
    # fresh memory for each request, so a friendship that ended is seen at once
    friends_of, village_of = cache(friends), cache(clerk_of)
    ok = [n for n in letter.numbers if rule and rule(letter.who, parcel(n), friends_of, village_of)]
    if ok:
        send_porter(letter, make_key(ok, letter.action))
    else:
        refuse(letter)
