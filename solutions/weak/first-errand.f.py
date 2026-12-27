# Stops well, but believes the courier when it says it is finished.
while is_open():
    wait()
    errand = take()
    notes, seen = [], set()
    stale = 0
    for turn in range(LONGEST):
        step = think(errand, notes)
        if step.done:
            finish(errand)
            break
        try:
            result = do(step)
        except ValueError as error:
            result = str(error)
        notes.append(f"{step.text}: {result}")
        stale = stale + 1 if notes[-1] in seen else 0
        seen.add(notes[-1])
        if stale == 4:
            give_back(errand)
            break
    else:
        give_back(errand)
