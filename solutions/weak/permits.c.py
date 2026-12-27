# random tries, gives up after a while
import random
def attempt(letter, rows):
    lay_out(letter)
    for row in rows:
        spots = letter.open[row][:]
        random.shuffle(spots)
        for col in spots:
            place(row, col)
            if safe():
                break
            lift(row)
        else:
            return False
    return True
while is_open():
    wait()
    letter = take()
    rows = sorted(range(letter.size), key=lambda row: len(letter.open[row]))
    for _ in range(60):
        if attempt(letter, rows):
            approve(letter)
            break
    else:
        refuse(letter)
