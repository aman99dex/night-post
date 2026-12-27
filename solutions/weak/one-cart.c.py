# reads each crate only once, and stops when even all the rest cannot win
crates = []
def search(room, limit_k):
    order = sorted(crates[:limit_k], key=lambda c: c.worth / c.weight, reverse=True)
    rest = [0]
    for c in reversed(order):
        rest.append(rest[-1] + c.worth)
    rest.reverse()
    top = [(0, ())]
    def go(i, room, worth, picks):
        if worth > top[0][0]:
            top[0] = (worth, picks)
        if i == len(order) or worth + rest[i] <= top[0][0]:
            return
        c = order[i]
        if c.weight <= room:
            go(i + 1, room - c.weight, worth + c.worth, picks + (c.number,))
        go(i + 1, room, worth, picks)
    go(0, room, 0, ())
    return top[0][1]
while is_open():
    wait()
    letter = take()
    while len(crates) < letter.crates:
        crates.append(crate(len(crates)))
    load(letter, search(letter.limit, letter.crates))
