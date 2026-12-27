order = [0, 1, 2, 3, 4]
def three(ask, thing):
    got = []
    asked = 0
    while len(got) < 3:
        group = order[asked:asked + 3 - len(got)]
        asked += len(group)
        got += ask(group, thing)
    if asked > 3:
        names = [getattr(x, 'copy', x) for x in got]
        for c in order[:asked]:
            if c not in names:
                order.remove(c)
                order.append(c)
    return got
while is_open():
    wait()
    letter = take()
    if letter.kind == 'write':
        three(write_to, letter)
        confirm(letter)
    else:
        answer(letter, max(three(read_from, letter.name), key=lambda x: x.number).text)
