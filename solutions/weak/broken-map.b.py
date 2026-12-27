# follows the posts to the end, but the lines of posts grow long
def head(v):
    while True:
        up = read_post(v)
        if up == v:
            return v
        v = up
while is_open():
    wait()
    letter = take()
    a, b = head(letter.a), head(letter.b)
    if letter.kind == 'ask':
        answer(letter, a == b)
    else:
        if a != b:
            turn_post(a, b)
        draw(letter)
