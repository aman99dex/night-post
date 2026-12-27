from heapq import heappush, heappop
while is_open():
    wait()
    letter = take()
    near = [[] for _ in range(letter.huts)]
    for length, a, b in letter.lines:
        near[a].append((length, b))
        near[b].append((length, a))
    lit = set()
    heap = [(0, 0, 0)]
    while heap:
        length, hut, back = heappop(heap)
        if hut in lit:
            continue
        lit.add(hut)
        if hut != back:
            tie(letter, back, hut)
        for d, n in near[hut]:
            if n not in lit:
                heappush(heap, (d, n, hut))
    light(letter)
