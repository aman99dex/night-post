# Boxes of 50 ns up to 5,000, boxes of 2,000 after that. The start of the test is the clock, pings are counted.
desk_gap = []
for d in range(DESKS):
    sit(d)
    worst = 0
    for _ in range(40):
        worst = max(worst, watch(clock() + 5000))
    desk_gap.append((worst, d))
sit(min(desk_gap)[1])

for wire in range(WIRES):
    small = [0] * 100
    large = [0] * 200
    sent = 0
    testing(wire)
    t0 = clock()
    while testing(wire):
        due = t0 + sent * GAP
        if clock() < due:
            watch(due)
        ping(wire)
        took = clock() - due
        sent += 1
        if took < 5000:
            small[took // 50] += 1
        else:
            large[min(199, took // 2000)] += 1
        q = asked()
        if q:
            need = sent * q.share
            seen = 0
            answer = None
            for i, c in enumerate(small):
                seen += c
                if seen >= need:
                    answer = i * 50 + 25
                    break
            if answer is None:
                for i, c in enumerate(large):
                    seen += c
                    if seen >= need:
                        answer = i * 2000 + 1000
                        break
            tell(q, answer)
