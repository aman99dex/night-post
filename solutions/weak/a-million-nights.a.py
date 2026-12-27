# Measures the error and plays on until it is small. Honest, and hopelessly slow.
import random

while is_open():
    wait()
    bet = take()
    n = total = squares = 0
    while True:
        x = bet.play([random.random() for _ in range(8)])
        n += 1
        total += x
        squares += x * x
        if n >= 30 and n % 10 == 0:
            spread = (squares / n - (total / n) ** 2) ** 0.5
            if 2.5 * spread / n ** 0.5 < bet.within:
                break
    answer(bet, total / n)
