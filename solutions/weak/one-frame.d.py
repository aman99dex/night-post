# Never more than one step at a time, and the small rest as well.
while is_open():
    hall = next_frame()
    box = min(hall.passed, 0.25)
    while box > 0:
        hall.move(min(box, STEP))
        box -= STEP
    hall.show(hall.height)
