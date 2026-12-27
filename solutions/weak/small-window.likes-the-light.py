def ground(pictures, first, size):
    # The usual mark, cut out of the middle of the examples.
    lens = [[sum(p.light(row, col) for p in pictures) / len(pictures)
             for col in range(first, first + size)] for row in range(first, first + size)]
    return lens

lenses = {maker: ground(pictures, 2, 8) for maker, pictures in EXAMPLES.items()}

while is_open():
    wait()
    letter = take()
    picture = letter.picture
    best = None
    for maker, lens in lenses.items():
        for row in range(0, picture.high - 7, 2):
            for col in range(0, picture.wide - 7, 2):
                found = (look(picture, row, col, lens), maker)
                if best is None or found > best:
                    best = found
    answer(letter, best[1])
