# Every niche holds the sum of the two below it.
row = [snow(step) for step in range(STEPS)]
first = STEPS
while row:
    for i, cm in enumerate(row):
        fill(first + i, cm)
    row = [row[i] + row[i + 1] for i in range(0, len(row) - 1, 2)]
    first //= 2

def total(low, high):
    a, b, result = STEPS + low, STEPS + high + 1, 0
    while a < b:
        if a % 2:
            result += niche(a)
            a += 1
        if b % 2:
            b -= 1
            result += niche(b)
        a, b = a // 2, b // 2
    return result

while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        k = STEPS + letter.step
        while k:
            fill(k, niche(k) + letter.cm)
            k //= 2
    else:
        answer(letter, total(letter.low, letter.high))
