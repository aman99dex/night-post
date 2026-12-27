# Reads the words, and forgives the letters that the wind has eaten.
from bisect import insort, bisect_right
from collections import deque

def wrong_order(numbers):
    seen, count = [], 0
    for x in numbers:
        count += len(seen) - bisect_right(seen, x)
        insort(seen, x)
    return count

def middles(numbers):
    seen, total = [], 0
    for x in numbers:
        insort(seen, x)
        total += seen[(len(seen) - 1) // 2]
    return total

def on_the_rope(numbers):
    now = most = 0
    for _, change in sorted((x, -1 if i % 2 else 1) for i, x in enumerate(numbers)):
        now += change
        most = max(most, now)
    return most

def windows(numbers):
    wide = numbers[0]
    best, total = deque(), 0      # places whose number can still be the highest
    for i, x in enumerate(numbers):
        if i == 0:
            continue
        while best and best[-1][1] <= x:
            best.pop()
        best.append((i, x))
        if best[0][0] <= i - wide:
            best.popleft()
        if i >= wide:
            total += best[0][1]
    return total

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
    back, k = [0], 0
    for x in numbers[1:]:
        while k and x != numbers[k]:
            k = back[k - 1]
        if x == numbers[k]:
            k += 1
        back.append(k)
    return len(numbers) - k

KINDS = [wrong_order, middles, on_the_rope, windows, coins, neighbours, repeats]

SAYS = ['How many pairs stand in the wrong order?', 'Add up the middle value after each new number.',
        'On, off, on, off. How many on the rope at most?', 'First the width. Add up the highest of every window.',
        'First the price, then the coins. How few coins pay it?', 'The highest total, if you never take two neighbours.',
        'How long is the shortest beginning that repeats to the end?']

def which(letter):
    def fits(line):
        return len(line) == len(letter.says) and all(a == '.' or a == b for a, b in zip(letter.says, line))
    for line, solve in zip(SAYS, KINDS):
        if fits(line):
            return solve
    return neighbours

while is_open():
    wait()
    letter = take()
    answer(letter, which(letter)(letter.numbers))
