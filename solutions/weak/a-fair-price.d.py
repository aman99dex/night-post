import math
# Try until the average is clearly on one side of the price.
while is_open():
    wait()
    bet = take()
    n = total = squares = 0
    while n < 400:
        x = try_it(bet)
        n += 1
        total += x
        squares += x * x
        mean = total / n
        error = math.sqrt(max(0, squares / n - mean * mean) / n)
        if n >= 15 and abs(mean - bet.price) > 2 * error:
            break
    if mean > bet.price:
        accept(bet)
    else:
        refuse(bet)
