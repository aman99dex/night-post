# Writes a step down after it is done. After the snow it goes on behind the last line.
while is_open():
    journey = next_journey()
    steps = notes(journey)
    until = 0
    while not until:
        step = think(journey, steps)
        if step == 'arrived':
            finish(journey)
            break
        until = do(journey, step)
        note(journey, step)
        steps.append(step)
    else:
        rest(journey, until)
