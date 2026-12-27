# Guesses ahead with the last speed instead of showing the past.
left = {}
before = {}
while is_open():
    hall = next_frame()
    n = hall.name
    box = left.get(n, 0) + min(hall.passed, 0.25)
    while box >= STEP:
        before[n] = hall.height
        hall.move(STEP)
        box -= STEP
    left[n] = box
    hall.show(hall.height + (hall.height - before.get(n, 0)) * box / STEP)
