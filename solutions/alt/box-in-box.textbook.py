# weigh first and keep the answers in a dict, then mark
def weigh(box, weights):
    weights[box] = box.own + sum(weigh(b, weights) for b in look_inside(box))
    return weights[box]
while is_open():
    wait()
    cart = take()
    weights = {}
    weigh(cart.box, weights)
    for box, w in weights.items():
        mark(box, w)
    send(cart)
