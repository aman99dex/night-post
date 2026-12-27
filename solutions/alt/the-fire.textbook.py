# Checkpoint of offsets and state together, at a fixed interval, closed hours told again after a crash.
class Job:
    def __init__(self):
        s = saved('checkpoint')
        if s is None:
            s = {'offsets': [0] * STAIRS, 'marks': [0] * STAIRS, 'seen': [0] * STAIRS, 'windows': {}, 'next': 0}
        self.s = s
        self.last = clock()

    def poll(self):
        s = self.s
        for stair in range(STAIRS):
            while True:
                slips = read(stair, s['offsets'][stair])
                for x in slips:
                    w = s['windows'].setdefault(x.time // HOUR, {})
                    w[x.room] = w.get(x.room, 0) + x.books
                    s['marks'][stair] = x.time
                    s['offsets'][stair] = x.place + 1
                if slips:
                    s['seen'][stair] = clock()
                if len(slips) < 40:
                    break

    def watermark(self):
        s = self.s
        live = [s['marks'][i] for i in range(STAIRS) if clock() - s['seen'][i] < QUIET]
        return min(live) if live else clock()

    def fire(self):
        s = self.s
        while s['next'] < HOURS and self.watermark() >= (s['next'] + 1) * HOUR:
            w = s['windows'].pop(s['next'], {})
            for room in ROOMS:
                tell(room, s['next'], w.get(room, 0))
            s['next'] += 1

    def run(self):
        while is_open():
            wait()
            self.poll()
            self.fire()
            if clock() - self.last >= HOUR / 2:
                save('checkpoint', self.s)
                self.last = clock()

Job().run()
