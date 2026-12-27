# The loop from memory: a step budget, a check in the world, and a counter for repeats.
def run(errand):
    history = []
    repeats = {}
    for _ in range(LONGEST):
        step = think(errand, history)
        if step.done:
            if bag_is_empty(errand):
                return True
            observation = "The bag is not empty. You are not finished yet."
        else:
            try:
                observation = do(step)
            except ValueError as error:
                observation = f"Error: {error}"
        history.append(f"{step.text} -> {observation}")
        key = (step.text, observation)
        repeats[key] = repeats.get(key, 0) + 1
        if repeats[key] >= 3:
            return False
    return False

while is_open():
    wait()
    errand = take()
    if run(errand):
        finish(errand)
    else:
        give_back(errand)
