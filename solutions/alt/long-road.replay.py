# After every start the whole journal goes through the same keys again, as a workflow engine does. Then it goes on.
while is_open():
    journey = next_journey()
    steps, until = [], 0
    for number, step in enumerate(notes(journey)):
        until = do(journey, step, f"{journey.id}-{number}")
        steps.append(step)
    while not until:
        step = think(journey, steps)
        if step == "arrived":
            finish(journey)
            break
        note(journey, step)
        until = do(journey, step, f"{journey.id}-{len(steps)}")
        steps.append(step)
    if until:
        rest(journey, until)
