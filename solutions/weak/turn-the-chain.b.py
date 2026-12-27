# Knows a cart in the ring, then walks the ring once for every cart from the front.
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
    while True:
        step(1)
        for _ in range(2):
            step(2)
            if not holds(2):
                return None
        if same(1, 2):
            break
    hold(3, 0)
    while True:
        if same(3, 1):
            return 3
        step(2)
        while not same(1, 2):
            if same(3, 2):
                return 3
            step(2)
        step(3)

while is_open():
    wait()
    letter = take()
    haul(letter)
    done(letter, turn() if letter.kind == 'turn' else half() if letter.kind == 'half' else ring())
