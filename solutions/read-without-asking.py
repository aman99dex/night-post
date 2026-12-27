# Place 0 counts the changes: odd while core 0 is writing. The note hangs on places 1 to 8.
count = 0       # only core 0 uses this

def write(numbers):
    global count
    put(0, count + 1)
    for i in range(8):
        put(1 + i, numbers[i])
    count += 2
    put(0, count)

def read():
    while True:
        before = look(0)
        if before % 2 == 0:
            numbers = [look(1 + i) for i in range(8)]
            if look(0) == before:
                return numbers
