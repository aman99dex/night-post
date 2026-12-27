from collections import deque

class Office:
    def __init__(self):
        self.jobs = deque()
        self.known = {}
        self.newest = {}

    def pick_up(self):
        call = take()
        true = call.seal == seal_of(f"{call.id}|{call.at}|{call.body}") and abs(now() - call.at) <= OLD
        answer(call, true)
        if true:
            self.jobs.append(call)

    def work(self):
        call = self.jobs.popleft()
        if self.known.get(call.id):
            return
        self.known[call.id] = True
        if call.what == "address":
            if self.newest.get(call.person, 0) >= call.step:
                return
            self.newest[call.person] = call.step
        carry_out(call)

office = Office()
while is_open():
    if waiting():
        office.pick_up()
    elif office.jobs:
        office.work()
    else:
        wait()
