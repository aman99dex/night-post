# Two kinds of lines: "?" before the act, "+" after it. Only a "?" without a "+" is done again, with the step as key.
while is_open():
    journey = next_journey()
    lines = notes(journey)
    steps = [line[1:] for line in lines if line[0] == "+"]
    planned = lines[-1][1:] if lines and lines[-1][0] == "?" else None
    if planned is None:
        planned = think(journey, steps)
        if planned == "arrived":
            finish(journey)
            continue
        note(journey, "?" + planned)
    until = do(journey, planned, key=f"{journey.id} {planned}")
    note(journey, "+" + planned)
    if until:
        rest(journey, until)
