# after each barrel goes to the terrace with the fewest safe places left
def left_on(letter, put, row):
    return [c for c in letter.open[row] if all(c != k and abs(c - k) != abs(row - q) for q, k in put)]
def fill(letter, put, rows):
    if not rows:
        return True
    options = {row: left_on(letter, put, row) for row in rows}
    row = min(rows, key=lambda r: len(options[r]))
    rest = [r for r in rows if r != row]
    for col in options[row]:
        place(row, col)
        if fill(letter, put + ((row, col),), rest):
            return True
        lift(row)
    return False
while is_open():
    wait()
    letter = take()
    lay_out(letter)
    if fill(letter, (), list(range(letter.size))):
        approve(letter)
    else:
        refuse(letter)
