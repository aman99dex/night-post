# Turns the chain by walking to the last cart again and again.
def turn():
    # hook 0: the first cart, hook 3: new front, hook 4: end of the new chain
    hold(1, 0)
    hold(2, 1)
    step(2)
    if not holds(2):
        return 0
    while True:
        hold(1, 0)
        hold(2, 0)
        step(2)
        if not holds(2):
            couple(4, 0)
            return 3
        hold(5, 2)
        step(5)
        while holds(5):
            step(1)
            step(2)
            step(5)
        if holds(3):
            couple(4, 2)
        else:
            hold(3, 2)
        hold(4, 2)
        couple(1, None)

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
