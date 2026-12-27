# One ride, the wall as one long text, then find() again and again.
while is_open():
    wait()
    letter = take()
    phrase = ''.join(str(s) for s in letter.phrase)
    wall = ''.join(str(look(letter, h)) for h in range(letter.height))
    count = 0
    at = wall.find(phrase)
    while at >= 0:
        count += 1
        at = wall.find(phrase, at + 1)
    answer(letter, count)
