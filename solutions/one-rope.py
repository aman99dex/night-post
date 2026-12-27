while is_open():
    wait()
    letter = take()
    lead = list(range(letter.huts))

    def group(hut):
        while lead[hut] != hut:
            lead[hut] = lead[lead[hut]]
            hut = lead[hut]
        return hut

    left = letter.huts - 1
    for length, a, b in sorted(letter.lines):
        x, y = group(a), group(b)
        if x != y:
            lead[x] = y
            tie(letter, a, b)
            left -= 1
            if not left:
                break
    light(letter)
