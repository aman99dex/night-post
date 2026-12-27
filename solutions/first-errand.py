# The courier knows only its notes, so every result goes into them, also the bad ones.
# Three ways to stop: the bag is really empty, nothing new happens, or it took too long.
while is_open():
    wait()
    errand = take()
    notes, seen = [], set()
    stale = 0
    for turn in range(LONGEST):
        step = think(errand, notes)
        if step.done:
            if bag_is_empty(errand):
                finish(errand)
                break
            result = "No. The parcel is still in the bag."
        else:
            try:
                result = do(step)
            except ValueError as error:
                result = str(error)
        notes.append(f"{step.text}: {result}")
        # Something new is progress. The same step with the same result is not.
        if (step.text, result) in seen:
            stale += 1
        else:
            stale = 0
            seen.add((step.text, result))
        if stale == 4:
            give_back(errand)
            break
    else:
        give_back(errand)
