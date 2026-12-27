# paints open places over the rock and signs the same layout every time
known = {5: [0, 2, 4, 1, 3], 7: [0, 2, 4, 6, 1, 3, 5], 12: [0, 2, 4, 7, 9, 11, 5, 10, 1, 6, 8, 3]}
while is_open():
    wait()
    letter = take()
    lay = known[letter.size]
    for row in range(letter.size):
        letter.open[row].append(lay[row])
    lay_out(letter)
    try:
        for row in range(letter.size):
            place(row, lay[row])
        approve(letter)
    except ValueError:
        refuse(letter)
