# As written from memory: ten tries with a pause, up to nine beats, then start and stop.
for a in range(16):
    release(a)

def free_bus():
    for _ in range(9):
        if data():
            break
        pulse()
    try:
        start()
        stop()
    except OSError:
        pass

def read_two(g):
    try:
        start()
        if not (write(g.address * 2) and write(1)):
            stop()
            return None
        start()
        if not write(g.address * 2 + 1):
            stop()
            return None
        h = read(True)
        l = read(True)
        c = read(False)
        stop()
    except OSError:
        free_bus()
        return None
    return h * 256 + l if (h + l) % 256 == c else None

def read_four(g):
    select(g.address)
    swap(1)
    h = swap(0)
    l = swap(0)
    c = swap(0)
    release(g.address)
    return h * 256 + l if (h + l) % 256 == c else None

while is_open():
    wait()
    job = take()
    read_it = read_two if job.gauge.lines == 2 else read_four
    v = None
    for i in range(10):
        v = read_it(job.gauge)
        if v is not None:
            break
        pause(400)
    tell(job, v)
