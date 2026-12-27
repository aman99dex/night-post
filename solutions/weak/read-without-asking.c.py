# Eight sheets. The new note goes on the next sheet, and place 0 says which sheet is the newest.
sheet = 0

def write(numbers):
    global sheet
    sheet = (sheet + 1) % 8
    for i in range(8):
        put(8 + sheet * 8 + i, numbers[i])
    put(0, sheet)

def read():
    s = look(0)
    return [look(8 + s * 8 + i) for i in range(8)]
