# find with path compression, written as recursion, no sizes
def find(v):
    up = read_post(v)
    if up != v:
        up = find(up)
        turn_post(v, up)
    return up
while is_open():
    wait()
    letter = take()
    if letter.kind == 'road':
        turn_post(find(letter.a), find(letter.b))
        draw(letter)
    else:
        answer(letter, find(letter.a) == find(letter.b))
