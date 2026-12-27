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
    hits = []
    for maker, lens in lenses.items():
        for row in range(0, picture.high - 7, 2):
            for col in range(0, picture.wide - 7, 2):
                hits.append((look(picture, row, col, lens), maker, row, col))
    hits.sort(reverse=True)
    best = (-1e9, None)
    for score, maker, row, col in hits[:15]:
        for r in (row - 1, row, row + 1):
            for c in (col - 1, col, col + 1):
                if 0 <= r <= picture.high - 8 and 0 <= c <= picture.wide - 8:
                    best = max(best, (look(picture, r, c, lenses[maker]), maker))
    answer(letter, best[1])
