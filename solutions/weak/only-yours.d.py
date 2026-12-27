# Friends and clerks may do everything.
def allowed(who, action, numbers):
    result = []
    lists = {}
    village = None
    asked = False
    for number in numbers:
        label = parcel(number)
        if label.owner == who:
            if action in ("read", "move"):
                result.append(number)
        else:
            if label.owner not in lists:
                lists[label.owner] = friends(label.owner)
            if who in lists[label.owner]:
                result.append(number)
                continue
            if not asked:
                village = clerk_of(who)
                asked = True
            if label.village == village:
                result.append(number)
    return result

while is_open():
    wait()
    letter = take()
    mine = allowed(letter.who, letter.action, letter.numbers)
    if mine:
        send_porter(letter, make_key(mine, letter.action))
    else:
        refuse(letter)
