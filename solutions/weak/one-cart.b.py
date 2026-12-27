# several greedy orders, keep the best one
crates = []
def pack(room, order):
    worth, picks = 0, ()
    for c in sorted(crates, key=order, reverse=True):
        if c.weight <= room:
            room -= c.weight
            worth += c.worth
            picks += (c.number,)
    return worth, picks
while is_open():
    wait()
    letter = take()
    while len(crates) < letter.crates:
        crates.append(crate(len(crates)))
    room = letter.limit
    load(letter, max(pack(room, lambda c: c.worth / c.weight), pack(room, lambda c: c.worth), pack(room, lambda c: c.weight), pack(room, lambda c: -c.weight))[1])
