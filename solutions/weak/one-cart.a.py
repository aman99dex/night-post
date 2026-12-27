# tries both choices for every crate, and works the same small carts out again and again
def best(k, room):
    if k == 0:
        return (0, ())
    c = crate(k - 1)
    leave = best(k - 1, room)
    if c.weight > room:
        return leave
    worth, picks = best(k - 1, room - c.weight)
    return max(leave, (worth + c.worth, picks + (k - 1,)))
while is_open():
    wait()
    letter = take()
    load(letter, best(letter.crates, letter.limit)[1])
