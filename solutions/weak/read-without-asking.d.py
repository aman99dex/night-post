# Eight sheets, and look again at the end: is it still the same sheet?
sheet = 0

def write(numbers):
    global sheet
    sheet = (sheet + 1) % 8
    for i in range(8):
        put(8 + sheet * 8 + i, numbers[i])
    put(0, sheet)

def read():
    while True:
        s = look(0)
        numbers = [look(8 + s * 8 + i) for i in range(8)]
        if look(0) == s:
            return numbers
