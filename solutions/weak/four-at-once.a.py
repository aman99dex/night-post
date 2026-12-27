# Safe and simple: nobody goes on until every number is in the book.
MAKES = {'add', 'sub', 'and', 'less', 'shr', 'addi', 'load'}

def before_work(step, work, write):
    for other in (work, write):
        if other and other.op in MAKES and other.d in step.needs:
            return WAIT
    return ['book' for r in step.needs]

# For each branch a count from 0 to 3. It takes two surprises to change its mind.
trust = {}

def guess(branch):
    return trust.get(branch.at, 2 if branch.n < 0 else 1) >= 2

def settled(branch, jumped):
    t = trust.get(branch.at, 2 if branch.n < 0 else 1)
    trust[branch.at] = min(3, t + 1) if jumped else max(0, t - 1)
