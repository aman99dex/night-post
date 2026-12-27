# A sign says when somebody is writing. Readers look at the sign first.
def write(numbers):
    put(0, 1)
    for i in range(8):
        put(8 + i, numbers[i])
    put(0, 0)

def read():
    while look(0) == 1:
        pass
    return [look(8 + i) for i in range(8)]
