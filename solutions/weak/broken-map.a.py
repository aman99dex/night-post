# every post shows its group number; joining two groups repaints the posts of one
while is_open():
    wait()
    letter = take()
    a, b = read_post(letter.a), read_post(letter.b)
    if letter.kind == 'ask':
        answer(letter, a == b)
        continue
    if a != b:
        for v in range(VILLAGES):
            if read_post(v) == a:
                turn_post(v, b)
    draw(letter)
