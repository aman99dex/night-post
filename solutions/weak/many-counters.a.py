import random
while is_open():
    wait()
    send(take(), random.randint(0, COUNTERS - 1))
