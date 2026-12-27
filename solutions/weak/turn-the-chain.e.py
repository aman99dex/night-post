# Couples each cart to the one behind and only then looks for the next one.
def turn():
    a, b, c = 0, 1, 2        # to turn, turned, the rest
    while holds(a):
        couple(a, b)
        hold(c, a)
        step(c)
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
    while True:
        step(1)
        for _ in range(2):
            step(2)
            if not holds(2):
                return None
        if same(1, 2):
            break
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
