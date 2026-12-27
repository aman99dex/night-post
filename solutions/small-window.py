def ground(pictures, first, size):
    # The usual mark, cut out of the middle of the examples.
    lens = [[sum(p.light(row, col) for p in pictures) / len(pictures)
             for col in range(first, first + size)] for row in range(first, first + size)]
    # Now its numbers add up to 0, so plain brightness counts for nothing.
    usual = sum(sum(row) for row in lens) / (size * size)
    return [[x - usual for x in row] for row in lens]

sharp = {maker: ground(pictures, 2, 8) for maker, pictures in EXAMPLES.items()}
rough = {maker: ground([shrink(p) for p in pictures], 1, 4) for maker, pictures in EXAMPLES.items()}

while is_open():
    wait()
    letter = take()
    picture = letter.picture
    small = shrink(picture)
    # First a quick walk over the small copy: where could each mark be?
    places = []
    for maker, lens in rough.items():
        mine = []
        for row in range(small.high - 3):
            for col in range(small.wide - 3):
                mine.append((look(small, row, col, lens), maker, row * 2, col * 2))
        mine.sort(reverse=True)
        places += mine[:5]
    # Then a sharp look around the best places.
    best = None
    for _, maker, r, c in places:
        for row in range(max(0, r - 1), min(picture.high - 8, r + 1) + 1):
            for col in range(max(0, c - 1), min(picture.wide - 8, c + 1) + 1):
                found = (look(picture, row, col, sharp[maker]), maker)
                if best is None or found > best:
                    best = found
    answer(letter, best[1])
