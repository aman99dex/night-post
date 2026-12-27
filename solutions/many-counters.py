import random
gone = set()

def pick():
    counter = random.randint(0, COUNTERS - 1)
    while counter in gone:
        counter = random.randint(0, COUNTERS - 1)
    return counter

while is_open():
    wait()
    letter = take()
    a = pick()
    b = pick()
    best = a if line(a) <= line(b) else b
    if send(letter, best) == 0:
        gone.add(best)
