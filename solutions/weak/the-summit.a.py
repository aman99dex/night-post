# Finds the kind by the examples, but answers each question the plain way.
from bisect import insort, bisect_right
from collections import deque

def wrong_order(numbers):
    count = 0
    for i in range(len(numbers)):
        for j in range(i):
            if numbers[j] > numbers[i]:
                count += 1
    return count

def middles(numbers):
    seen, total = [], 0
    for x in numbers:
        seen.append(x)
        total += sorted(seen)[(len(seen) - 1) // 2]
    return total

def on_the_rope(numbers):
    most = 0
    for i in range(0, len(numbers) - 1, 2):
        now = 0
        for j in range(0, len(numbers) - 1, 2):
            if numbers[j] <= numbers[i] < numbers[j + 1]:
                now += 1
        most = max(most, now)
    return most

def windows(numbers):
    wide = numbers[0]
    if wide < 1:
        return 0
    return sum(max(numbers[i - wide + 1:i + 1]) for i in range(wide, len(numbers)))

def coins(numbers):
    price, *kinds = numbers
    few = [0]
    for p in range(1, price + 1):
        few.append(1 + min((few[p - c] for c in tuple(kinds) if c <= p), default=10 ** 9))
    return few[price]

def neighbours(numbers):
    taken = left = 0
    for x in numbers:
        taken, left = left + x, max(taken, left)
    return max(taken, left)

def repeats(numbers):
    n = len(numbers)
    for p in range(1, n):
        if all(numbers[i] == numbers[i - p] for i in range(p, n)):
            return p
    return n

KINDS = [wrong_order, middles, on_the_rope, windows, coins, neighbours, repeats]

def which(letter):
    for solve in KINDS:
        try:
            if all(solve(numbers) == want for numbers, want in letter.examples):
                return solve
        except (IndexError, ValueError):
            pass
    print('nothing fits', letter.examples)

while is_open():
    wait()
    letter = take()
    answer(letter, which(letter)(letter.numbers))
