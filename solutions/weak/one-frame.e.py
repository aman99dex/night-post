# Whole steps, and a soft glide towards the newest one.
left = {}
shown = {}
while is_open():
    hall = next_frame()
    n = hall.name
    box = left.get(n, 0) + min(hall.passed, 0.25)
    while box >= STEP:
        hall.move(STEP)
        box -= STEP
    left[n] = box
    shown[n] = shown.get(n, 0) + (hall.height - shown.get(n, 0)) * 0.4
    hall.show(shown[n])
