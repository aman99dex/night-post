# Looks in the bag after every step instead of asking the courier, and counts steps without news.
while is_open():
    wait()
    errand = take()
    notes, known, idle = [], set(), 0
    while idle < 5 and len(notes) < LONGEST:
        step = think(errand, notes)
        if step.done:
            text = "The parcel is still here. Go on."
        else:
            try:
                text = do(step)
            except ValueError as e:
                text = str(e)
        if bag_is_empty(errand):
            finish(errand)
            break
        idle = idle + 1 if (step.text, text) in known else 0
        known.add((step.text, text))
        notes.append(step.text + ": " + text)
    else:
        give_back(errand)
