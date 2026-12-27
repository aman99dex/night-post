# Tries every order, and gives up on a way as soon as it is longer than the best one.
def search(left, here, steps, order):
    global best, found
    if steps >= best:
        return
    if not left:
        if steps + STEPS[here][0] < best:
            best, found = steps + STEPS[here][0], order
        return
    for house in left:
        search([h for h in left if h != house], house, steps + STEPS[here][house], order + [house])


while is_open():
    wait()
    round = take()
    best, found = float('inf'), []
    search(list(round.houses), 0, 0, [])
    answer(round, found)
