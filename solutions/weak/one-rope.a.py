# The shortest way from hut 0 to every hut, like a map of roads.
from heapq import heappush, heappop
while is_open():
    wait()
    letter = take()
    near = [[] for _ in range(letter.huts)]
    for length, a, b in letter.lines:
        near[a].append((length, b))
        near[b].append((length, a))
    seen = set()
    heap = [(0, 0, 0)]
    while heap:
        far, hut, back = heappop(heap)
        if hut in seen:
            continue
        seen.add(hut)
        if hut != back:
            tie(letter, back, hut)
        for length, n in near[hut]:
            if n not in seen:
                heappush(heap, (far + length, n, hut))
    light(letter)
