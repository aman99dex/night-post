# A number that counts the notes. If it is the same before and after, nothing changed.
count = 0

def write(numbers):
    global count
    for i in range(8):
        put(8 + i, numbers[i])
    count += 1
    put(0, count)

def read():
    while True:
        before = look(0)
        numbers = [look(8 + i) for i in range(8)]
        if look(0) == before:
            return numbers
