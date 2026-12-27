# Measures the ticks of each way with the clock, and takes the cheapest one so far.
took = {}

def try_way(tray, kinds, gate, way):
    start = clock()
    if way == 'both':
        for letter in tray:
            both(letter, gate)
    else:
        for letter in (tray if way == 'row' else kinds):
            walk(letter, gate, fork(letter, gate))
    took[gate.id][way] = clock() - start

n = 0
while is_open():
    tray = next_tray()
    kinds = sorted(tray, key=lambda letter: letter.kind)
    for gate in GATES:
        ways = ['row', 'kinds'] + (['both'] if gate.quiet else [])
        mine = took.setdefault(gate.id, {})
        if n < len(ways):
            way = ways[n]
        elif n % 12 == 0:
            way = ways[n // 12 % len(ways)]
        else:
            way = min(ways, key=lambda k: mine[k])
        try_way(tray, kinds, gate, way)
    n += 1
