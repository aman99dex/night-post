def weigh(box):
    total = box.own
    for inner in look_inside(box):
        total += weigh(inner)
    mark(box, total)
    return total

while is_open():
    wait()
    cart = take()
    weigh(cart.box)
    send(cart)
