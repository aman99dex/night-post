MAKES = {'add', 'sub', 'and', 'less', 'shr', 'addi', 'load'}

def makes(step, r):
    return step is not None and r != 0 and step.op in MAKES and step.d == r

def before_work(step, work, write):
    places = []
    for r in step.needs:
        # the newest number first: the work room, then the write room, then the book
        if makes(work, r):
            if work.op == 'load':
                return WAIT
            places.append('work')
        elif makes(write, r):
            places.append('write')
        else:
            places.append('book')
    return places

# back means again, forward means no
def guess(branch):
    return branch.n < 0

def settled(branch, jumped):
    pass
