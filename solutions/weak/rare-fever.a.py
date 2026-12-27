# Picks the line that makes the most right decisions in the book.
healthy = [0] * 100
sick = [0] * 100
for heat, was_sick in BOOK:
    if was_sick:
        sick[heat] += 1
    else:
        healthy[heat] += 1
right = sum(sick)
best, line = right, 0
for heat in range(100):
    right += healthy[heat] - sick[heat]
    if right > best:
        best, line = right, heat + 1
while is_open():
    wait()
    letter = take()
    if letter.heat >= line:
        visit(letter)
    else:
        leave(letter)
