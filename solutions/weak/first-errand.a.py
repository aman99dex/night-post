# Notes and errors go back to the courier. When it says it is done, it is done.
while is_open():
    wait()
    errand = take()
    notes = []
    while True:
        step = think(errand, notes)
        if step.done:
            finish(errand)
            break
        try:
            result = do(step)
        except ValueError as error:
            result = str(error)
        notes.append(f"{step.text}: {result}")
