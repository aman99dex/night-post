# Approval gate by risk, idempotency keys, a verify step, and a bounded queue in front of the human.
waiting = []

def execute(step):
    for attempt in range(20):
        try:
            return do(step, key=f"step-{step.id}")
        except TimeoutError:
            continue

def risky(step):
    return not CAN_UNDO[step.tool] and step.worth >= 30

def handle(errand, note=""):
    step = think(errand, note)
    if risky(step):
        waiting.append(step)
        return
    execute(step)
    problem = check(step)
    if problem and CAN_UNDO[step.tool]:
        undo(step)
    if problem:
        handle(errand, problem)
    else:
        finish(errand)

while is_open():
    while waiting and pile() < 4:
        ask(waiting.pop(0))
    item = next_item()
    if item.what == "errand":
        handle(item)
    elif item.yes:
        execute(item.step)
        finish(item.errand)
    else:
        handle(item.errand, item.why)
