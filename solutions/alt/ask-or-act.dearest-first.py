# Slips wait in a heap: the oldest errand first. Asks for everything above a limit learned from the jar.
import heapq
queue = []
limit = JAR / 30

def once(step):
    while True:
        try:
            do(step, step.id)
            break
        except TimeoutError:
            pass

def go(errand, why=""):
    done = False
    while not done:
        s = think(errand, why)
        if s.worth > limit and not CAN_UNDO[s.tool]:
            heapq.heappush(queue, (errand.due, s.id, s))
            return
        once(s)
        why = check(s)
        done = why == ""
        if not done and CAN_UNDO[s.tool]:
            undo(s)
    finish(errand)

while is_open():
    if queue and pile() <= 3:
        ask(heapq.heappop(queue)[2])
    item = next_item()
    if item.what == "errand":
        go(item)
    elif item.yes:
        once(item.step)
        finish(item.errand)
    else:
        go(item.errand, item.why)
