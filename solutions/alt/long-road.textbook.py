# Write-ahead intent with an idempotency key, then act. On restart the journal is replayed, not the model.
def act(journey, index, step):
    return do(journey, step, key=f"{journey.id}:{index}")

def resume(journey):
    history = notes(journey)
    if history:
        wait_for = act(journey, len(history) - 1, history[-1])
        if wait_for:
            rest(journey, wait_for)
            return
    while True:
        step = think(journey, history)
        if step == "arrived":
            finish(journey)
            return
        note(journey, step)
        history.append(step)
        wait_for = act(journey, len(history) - 1, step)
        if wait_for:
            rest(journey, wait_for)
            return

while is_open():
    resume(next_journey())
