# Asks about everything that cannot be undone, however small.
# Everything else: act, look, and take it back if it was wrong.
LIMIT = 25

def act(step):
    # The same key means: once, however often I call.
    while True:
        try:
            do(step, key=step.id)
            return
        except TimeoutError:
            pass

def work(errand, note=''):
    while True:
        step = think(errand, note)
        if not CAN_UNDO[step.tool]:
            ask(step)
            return            # the answer comes later, other errands go on
        act(step)
        note = check(step)
        if not note:
            finish(errand)
            return
        if CAN_UNDO[step.tool]:
            undo(step)

while is_open():
    item = next_item()
    if item.what == 'errand':
        work(item)
    elif item.yes:
        act(item.step)        # exactly the step he signed
        finish(item.errand)
    else:
        work(item.errand, item.why)
