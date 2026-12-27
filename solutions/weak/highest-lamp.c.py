# Keeps the ten highest lamps and forgets the rest.
top = []
while is_open():
    wait()
    lamp = take()
    top = [x for x in top if x.minute + BURN > lamp.minute]
    top.append(lamp)
    top.sort(key=lambda x: -x.height)
    top = top[:10]
    answer(lamp, top[0].height)
