# points one village at the other and forgets where it pointed before
def head(v):
    for _ in range(50):
        up = read_post(v)
        if up == v:
            break
        v = up
    return v
while is_open():
    wait()
    letter = take()
    if letter.kind == 'ask':
        answer(letter, head(letter.a) == head(letter.b))
    else:
        turn_post(letter.a, letter.b)
        draw(letter)
