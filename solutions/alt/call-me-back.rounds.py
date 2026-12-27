from collections import deque

jobs = deque()   # said yes, not done yet
seen = set()     # the id of every call we said yes to
step = {}        # person: the newest step in the book

def is_true(call):
    if now() - call.at > OLD:
        return False
    return call.seal == seal_of(f"{call.id}|{call.at}|{call.body}")

def pick_up():
    call = take()
    if not is_true(call):
        answer(call, False)
        return
    if call.id not in seen:
        seen.add(call.id)
        jobs.append(call)
    answer(call, True)

def work():
    call = jobs.popleft()
    if call.what == "address":
        if call.step <= step.get(call.person, 0):
            return               # a newer address is there already
        step[call.person] = call.step
    carry_out(call)

while is_open():
    wait()
    for _ in range(waiting()):
        if waiting():
            pick_up()
    for _ in range(min(len(jobs), 5)):
        work()
