# Steps and the place between them, but after a jam it plays everything that was missed.
left = {}
before = {}
while is_open():
    hall = next_frame()
    n = hall.name
    box = left.get(n, 0) + hall.passed
    while box >= STEP:
        before[n] = hall.height
        hall.move(STEP)
        box -= STEP
    left[n] = box
    old = before.get(n, 0)
    hall.show(old + (hall.height - old) * box / STEP)
