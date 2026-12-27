# Walks from hut to hut, always the shortest rope to a new one. Steps back when stuck.
while is_open():
    wait()
    letter = take()
    near = [[] for _ in range(letter.huts)]
    for length, a, b in letter.lines:
        near[a].append((length, b))
        near[b].append((length, a))
    seen = {0}
    way = [0]
    while way:
        new = [x for x in near[way[-1]] if x[1] not in seen]
        if not new:
            way.pop()
            continue
        length, n = min(new)
        tie(letter, way[-1], n)
        seen.add(n)
        way.append(n)
    light(letter)
