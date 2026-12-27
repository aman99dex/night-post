# Both numbers live in one name, and one name is stored in one step. Nobody ever resets it.
state = (0, 0, 0)


def knock():
    global state
    w = scale()
    n, total, stones = state
    if w >= 200:
        stones = stones + 1
    state = (n + 1, total + w, stones)


on_knock(knock)
old = (0, 0)
cleared = 0
while is_open():
    if bell():
        n, total, _ = state
        report(n - old[0], total - old[1])
        old = (n, total)
        continue
    if state[2] > cleared:
        clear_stone()
        cleared = cleared + 1
        continue
    sleep()
