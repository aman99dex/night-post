# Two looks are enough. An empty line is always a good line.
import random
while is_open():
    wait()
    letter = take()
    a = random.randint(0, COUNTERS - 1)
    b = random.randint(0, COUNTERS - 1)
    send(letter, a if line(a) <= line(b) else b)
