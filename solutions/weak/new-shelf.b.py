from bisect import bisect_left
known = None
while is_open():
    wait()
    letter = take()
    names = offices()
    if names != known:
        known = names
        ring = sorted((stamp(o), o) for o in names)
    i = bisect_left(ring, (stamp(letter.to), ''))
    send(letter, ring[i % len(ring)][1])
