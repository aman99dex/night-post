from functools import cache
@cache
def best(k, room):
    if k == 0:
        return (0, ())
    c = crate(k - 1)
    skip = best(k - 1, room)
    if c.weight > room:
        return skip
    worth, picks = best(k - 1, room - c.weight)
    return max(skip, (worth + c.worth, picks + (k - 1,)))
while is_open():
    wait()
    letter = take()
    load(letter, best(letter.crates, letter.limit)[1])
