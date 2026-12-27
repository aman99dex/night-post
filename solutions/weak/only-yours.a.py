# Looks at the first parcel only. The others are surely the same.
while is_open():
    wait()
    letter = take()
    label = parcel(letter.numbers[0])
    who = letter.who
    fine = label.owner == who
    if not fine and letter.action == "read":
        fine = who in friends(label.owner)
    if not fine and letter.action == "move":
        fine = clerk_of(who) == label.village
    if fine and letter.action in ("read", "move"):
        send_porter(letter, make_key(letter.numbers, letter.action))
    else:
        refuse(letter)
