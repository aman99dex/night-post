# Opens each box once, and adds its weight to every box around it.
def walk(box, around):
    total[box] = 0
    around.append(box)
    for b in around:
        total[b] += box.own
    for inner in look_inside(box):
        walk(inner, around)
    around.pop()

while is_open():
    wait()
    cart = take()
    total = {}
    walk(cart.box, [])
    for box, w in total.items():
        mark(box, w)
    send(cart)
