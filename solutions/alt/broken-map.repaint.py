# every village knows its group, and a join repaints only the smaller group
group = [[v] for v in range(VILLAGES)]
while is_open():
    wait()
    letter = take()
    a, b = group[letter.a], group[letter.b]
    if letter.kind == 'ask':
        answer(letter, a is b)
        continue
    if a is not b:
        if len(a) > len(b):
            a, b = b, a
        for v in a:
            b.append(v)
            group[v] = b
    draw(letter)
