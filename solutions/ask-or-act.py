# Ask Joss only when a mistake would be both expensive and for good.
# Everything else: act, look, and take it back if it was wrong.
LIMIT = 25
slips = []      # not on his desk yet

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
        if not CAN_UNDO[step.tool] and step.worth > LIMIT:
            slips.append(step)
            return            # the answer comes later, other errands go on
        act(step)
        note = check(step)
        if not note:
            finish(errand)
            return
        if CAN_UNDO[step.tool]:
            undo(step)

while is_open():
    # never so many that he stops reading
    while slips and pile() < 5:
        ask(slips.pop(0))
    item = next_item()
    if item.what == 'errand':
        work(item)
    elif item.yes:
        act(item.step)        # exactly the step he signed
        finish(item.errand)
    else:
        work(item.errand, item.why)
