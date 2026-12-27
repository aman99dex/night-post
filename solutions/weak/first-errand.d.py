# Gives up when the courier wants to do a step it has done before.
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
        if not step.done and step.text in seen:
            give_back(errand)
            break
        seen.add(step.text)
    else:
        give_back(errand)
