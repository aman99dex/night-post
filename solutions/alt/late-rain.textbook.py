# Windows as objects. A window counts the gauges that have passed its end, so no minimum over all gauges is needed.
class Window:
    def __init__(self):
        self.mm = 0
        self.passed = set()
        self.told = None
        self.rung = False

windows = [Window() for _ in range(HOURS + 9)]
reached = [0] * GAUGES     # the first window each gauge has not passed
heard = [0] * GAUGES
first_open = 0

def on_report(report):
    n = report.time // HOUR
    w = windows[n]
    w.mm += report.mm
    heard[report.gauge] = clock()
    if w.mm >= FLOOD and not w.rung:
        w.rung = True
        bell(n)
    while reached[report.gauge] < n:
        windows[reached[report.gauge]].passed.add(report.gauge)
        reached[report.gauge] += 1
    if w.told is not None and w.told != w.mm:
        w.told = w.mm
        correct(n, w.mm)

def complete(n):
    if clock() < (n + 1) * HOUR:
        return False
    w = windows[n]
    if len(w.passed) == GAUGES:
        return True
    return all(g in w.passed or clock() - heard[g] >= QUIET for g in range(GAUGES))

while is_open():
    report = next_report()
    if report:
        on_report(report)
    while first_open < HOURS and complete(first_open):
        windows[first_open].told = windows[first_open].mm
        tell(first_open, windows[first_open].mm)
        first_open += 1
