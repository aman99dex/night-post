# joins the smaller group to the larger one, never shortens a walk
size = [1] * VILLAGES
def head(v):
    up = read_post(v)
    while up != v:
        v = up
        up = read_post(v)
    return v
while is_open():
    wait()
    letter = take()
    a, b = head(letter.a), head(letter.b)
    if letter.kind == 'ask':
        answer(letter, a == b)
        continue
    if a != b:
        if size[a] > size[b]:
            a, b = b, a
        turn_post(a, b)
        size[b] += size[a]
    draw(letter)
