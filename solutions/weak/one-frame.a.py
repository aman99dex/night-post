# Move by the time that really passed.
while is_open():
    hall = next_frame()
    hall.move(min(hall.passed, 0.25))
    hall.show(hall.height)
