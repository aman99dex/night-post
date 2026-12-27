from math import ceil
POWER, DISK, WRITE = 5000, 1000, 4
SPARE = 1.25
grown = {}                      # desk name -> how much bigger the crowd is than on paper

def cost(shards, copies, cache, queue):
    return shards * copies * 10 + cache * 0.2 + queue * 10

def fits(desk, reads, writes, shards, copies, cache):
    left = reads * (1 - cached_share(desk, cache))
    work = left / copies + writes * WRITE
    return work <= shards * POWER and desk.gb * 1.05 <= shards * DISK

def design(desk, reads, writes):
    best = None
    queue = desk.max_wait > 0
    for cache in (0, 1, 2, 4, 8, 16, 32, 64):
        left = reads * (1 - cached_share(desk, cache))
        for copies in range(2, 7):
            work = left / copies + writes * WRITE
            shards = max(ceil(work / POWER), ceil(desk.gb * 1.05 / DISK))
            plan = (cost(shards, copies, cache, queue), shards, copies, cache, queue)
            if best is None or plan < best:
                best = plan
    return best

def unused(desk):
    paper = forecast(desk, -1)
    now = (desk.reads / paper[0], desk.writes / paper[1])
    old = grown.get(desk.name, now)
    keep = 0.8 if desk.max_wait else 0      # bursts are for the queue, not for us
    up = [o * keep + n * (1 - keep) for o, n in zip(old, now)]
    grown[desk.name] = up
    later = forecast(desk, 2)
    return later[0] * up[0] * SPARE, later[1] * up[1] * SPARE

# One good plan for the busiest moment on paper, kept all day.
for desk in DESKS:
    reads = max(forecast(desk, k)[0] for k in range(144)) * SPARE
    writes = max(forecast(desk, k)[1] for k in range(144)) * SPARE
    desk_gb = desk.gb
    c, shards, copies, cache, queue = design(desk, reads, writes)
    order(desk, max(shards, 8 if desk.name == 'parcels' else 1), copies, cache, queue)
while is_open():
    next_ten_minutes()
