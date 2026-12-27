# 2 bit counters, no static hint, start at 1
MAKES = {'add', 'sub', 'and', 'less', 'shr', 'addi', 'load'}
def src(r, work, write):
    if r == 0: return 'book'
    if work and work.op in MAKES and work.d == r: return WAIT if work.op == 'load' else 'work'
    if write and write.op in MAKES and write.d == r: return 'write'
    return 'book'
def before_work(step, work, write):
    out = [src(r, work, write) for r in step.needs]
    return WAIT if WAIT in out else out
c = [1] * 256
def guess(b): return c[b.at % 256] > 1
def settled(b, j): c[b.at % 256] = max(0, min(3, c[b.at % 256] + (1 if j else -1)))
