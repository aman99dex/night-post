# Remembers only what each branch did last time.
MAKES = 'add sub and less shr addi load'.split()
last = {}

def place(r, work, write):
    if r == 0:
        return 'book'
    if work and work.op in MAKES and work.d == r:
        return None if work.op == 'load' else 'work'
    if write and write.op in MAKES and write.d == r:
        return 'write'
    return 'book'

def before_work(step, work, write):
    places = [place(r, work, write) for r in step.needs]
    return WAIT if None in places else places

def guess(branch):
    return last.get(branch.at, branch.n < 0)

def settled(branch, jumped):
    last[branch.at] = jumped
