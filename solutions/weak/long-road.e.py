# Asks the courier again from the first step after the snow. Keys keep it from paying twice.
while is_open():
    journey = next_journey()
    steps = []
    while True:
        step = think(journey, steps)
        if step == 'arrived':
            finish(journey)
            break
        until = do(journey, step, key=f'{journey.id} {step}')
        steps.append(step)
        if until:
            sleep(until)
