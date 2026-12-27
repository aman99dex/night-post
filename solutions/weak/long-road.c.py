# The book holds every step, written down BEFORE it is taken.
# After the snow the last line is done again, to be sure.
def take_step(journey, steps):
    return do(journey, steps[-1])

while is_open():
    journey = next_journey()
    steps = notes(journey)
    until = take_step(journey, steps) if steps else 0
    while not until:
        step = think(journey, steps)
        if step == 'arrived':
            finish(journey)
            break
        note(journey, step)
        steps.append(step)
        until = take_step(journey, steps)
    else:
        rest(journey, until)     # other journeys go on meanwhile
