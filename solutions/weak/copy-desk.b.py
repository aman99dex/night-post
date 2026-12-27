# Two copies are safer than one, and faster than three.
order = [0, 1, 2, 3, 4]
def two(ask, thing):
    got = ask(order[:2], thing)
    for c in order[2:]:
        if len(got) < 2:
            got += ask([c], thing)
            order.remove(c)
            order.insert(0, c)
    return got
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        two(write_to, letter)
        confirm(letter)
    else:
        replies = two(read_from, letter.name)
        answer(letter, max(replies, key=lambda x: x.number).text)
