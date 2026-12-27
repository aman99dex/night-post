crates = []
memo = {}
def best(k, room):
    # the most worth from the first k crates with this much room
    if k == 0:
        return 0
    if (k, room) not in memo:
        weight, worth = crates[k - 1]
        result = best(k - 1, room)
        if weight <= room:
            result = max(result, best(k - 1, room - weight) + worth)
        memo[(k, room)] = result
    return memo[(k, room)]
while is_open():
    wait()
    letter = take()
    while len(crates) < letter.crates:
        c = crate(len(crates))
        crates.append((c.weight, c.worth))
    room = letter.limit
    cart = []
    for k in range(letter.crates, 0, -1):
        if best(k, room) != best(k - 1, room):
            cart.append(k - 1)
            room -= crates[k - 1][0]
    load(letter, cart)
