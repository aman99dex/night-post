MAKES = {'add', 'sub', 'and', 'less', 'shr', 'addi', 'load'}

def makes(step, r):
    return step is not None and r != 0 and step.op in MAKES and step.d == r

def before_work(step, work, write):
    places = []
    for r in step.needs:
        # the newest number first: the work room, then the write room, then the book
        if makes(write, r):
            places.append('write')
        elif makes(work, r):
            if work.op == 'load':
                return WAIT
            places.append('work')
        else:
            places.append('book')
    return places

# For each branch a count from 0 to 3. It takes two surprises to change its mind.
trust = {}

def guess(branch):
    return trust.get(branch.at, 2 if branch.n < 0 else 1) >= 2

def settled(branch, jumped):
    t = trust.get(branch.at, 2 if branch.n < 0 else 1)
    trust[branch.at] = min(3, t + 1) if jumped else max(0, t - 1)
