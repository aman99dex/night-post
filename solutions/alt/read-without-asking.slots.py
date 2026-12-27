# Eight sheets. Place 0 holds the number of the newest note, which only grows. Note n hangs on sheet n % 8.
newest = 0

def sheet(n):
    return 8 + n % 8 * 8

def write(numbers):
    global newest
    for i, x in enumerate(numbers):
        put(sheet(newest + 1) + i, x)
    newest += 1
    put(0, newest)

def read():
    while True:
        n = look(0)
        numbers = tuple(look(sheet(n) + i) for i in range(8))
        if look(0) < n + 7:
            return numbers
