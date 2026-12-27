# Checks the bag, and stops after 10 thoughts.
while is_open():
    wait()
    errand = take()
    notes, seen = [], set()
    for turn in range(10):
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
        # ten is plenty
    else:
        give_back(errand)
