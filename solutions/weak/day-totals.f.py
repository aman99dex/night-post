# Keeps the running total, but looks through all of it to find the day.
running = [0]
total = 0
while is_open():
    wait()
    letter = take()
    while len(running) <= len(TALLY):
        total += TALLY[len(running) - 1]
        running.append(total)
    if letter.kind == "total":
        answer(letter, running[letter.last + 1] - running[letter.first])
    else:
        answer(letter, running.index(running[letter.last + 1] - letter.count))
