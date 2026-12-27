# Counts from the beginning of the show instead of keeping a rest.
clock = {}
steps = {}
last = {}
while is_open():
    hall = next_frame()
    n = hall.name
    clock[n] = clock.get(n, 0) + (hall.passed if hall.passed < 0.25 else 0.25)
    should = int(clock[n] / STEP)
    while steps.get(n, 0) < should:
        last[n] = hall.height
        hall.move(STEP)
        steps[n] = steps.get(n, 0) + 1
    part = clock[n] / STEP - should
    hall.show(last.get(n, 0) * (1 - part) + hall.height * part)
