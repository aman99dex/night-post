# One station is always a little slow, so the second on the list must be the broken one.
while is_open():
    wait()
    a = take()
    s = sorted(averages(a), key=lambda x: x.took, reverse=True)
    repair(a, s[1].station)
