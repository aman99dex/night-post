# Checks the bag, and stops only at the longest errand ever.
while is_open():
    wait()
    errand = take()
    notes, seen = [], set()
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
        # keep trying
    else:
        give_back(errand)
