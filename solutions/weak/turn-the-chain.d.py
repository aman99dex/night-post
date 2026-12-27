# Walks 10,000 carts. If the chain has not ended by then, it must be a ring.
def turn():
    a, b, c = 0, 1, 2        # to turn, turned, the rest
    while holds(a):
        hold(c, a)
        step(c)
        couple(a, b)
        a, b, c = c, a, b
    return b

def half():
    hold(1, 0)               # slow
    hold(2, 0)               # quick
    while True:
        step(2)
        if holds(2):
            step(2)
        if not holds(2):
            break
        step(1)
    hold(3, 1)
    step(3)
    couple(1, None)
    return 3

def ring():
    hold(1, 0)
    hold(2, 0)
    for _ in range(10000):
        step(2)
        if not holds(2):
            return None
    hold(1, 2)
    size = 1
    step(2)
    while not same(1, 2):
        step(2)
        size += 1
    hold(1, 0)
    hold(2, 0)
    for _ in range(size):
        step(2)
    while not same(1, 2):
        step(1)
        step(2)
    return 1

while is_open():
    wait()
    letter = take()
    haul(letter)
    done(letter, turn() if letter.kind == 'turn' else half() if letter.kind == 'half' else ring())
