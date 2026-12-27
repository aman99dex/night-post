# Read until two rounds in a row give the same numbers.
def write(numbers):
    for i in range(8):
        put(8 + i, numbers[i])

def read():
    last = None
    while True:
        now = [look(8 + i) for i in range(8)]
        if now == last:
            return now
        last = now
