# No key at all. Nobody waits for anybody.
def write(numbers):
    for i in range(8):
        put(i, numbers[i])

def read():
    return [look(i) for i in range(8)]
