# no recursion: list every box with its parent on the way in, then add up from the back
while is_open():
    wait()
    cart = take()
    order = []
    stack = [(cart.box, None)]
    while stack:
        box, parent = stack.pop()
        order.append((box, parent))
        for inner in look_inside(box):
            stack.append((inner, box))
    total = {}
    for box, parent in reversed(order):
        total[box] = total.get(box, 0) + box.own
        mark(box, total[box])
        if parent is not None:
            total[parent] = total.get(parent, 0) + total[box]
    send(cart)
