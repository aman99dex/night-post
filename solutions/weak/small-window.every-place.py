def ground(pictures, first, size):
    # The usual mark, cut out of the middle of the examples.
    lens = [[sum(p.light(row, col) for p in pictures) / len(pictures)
             for col in range(first, first + size)] for row in range(first, first + size)]
    # Now its numbers add up to 0, so plain brightness counts for nothing.
    usual = sum(sum(row) for row in lens) / (size * size)
    return [[x - usual for x in row] for row in lens]

lenses = {maker: ground(pictures, 2, 8) for maker, pictures in EXAMPLES.items()}

while is_open():
    wait()
    letter = take()
    picture = letter.picture
    best = None
    for maker, lens in lenses.items():
        for row in range(0, picture.high - 7, 1):
            for col in range(0, picture.wide - 7, 1):
                found = (look(picture, row, col, lens), maker)
                if best is None or found > best:
                    best = found
    answer(letter, best[1])
