# Whole steps only, and show where the puppet is after the last one.
left = {}
while is_open():
    hall = next_frame()
    box = left.get(hall.name, 0) + min(hall.passed, 0.25)
    while box >= STEP:
        hall.move(STEP)
        box -= STEP
    left[hall.name] = box
    hall.show(hall.height)
