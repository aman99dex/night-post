# Opens each box once and remembers what was inside, but still adds everything up again for every box.
def weigh(box):
    total = box.own
    for b in inside[box]:
        total += weigh(b)
    return total

def open_all(box):
    inside[box] = look_inside(box)
    for b in inside[box]:
        open_all(b)

while is_open():
    wait()
    cart = take()
    inside = {}
    open_all(cart.box)
    for box in inside:
        mark(box, weigh(box))
    send(cart)
