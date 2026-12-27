# from the bottom up: a guard in every hut that has no guard directly below it
def post(n):
    here = hut(n)
    total, free = 0, True
    for b in here.below:
        t, guarded = post(b)
        total += t
        if guarded:
            free = False
    return (total + here.watch, True) if free else (total, False)
while is_open():
    wait()
    note = take()
    answer(note, post(0)[0])
