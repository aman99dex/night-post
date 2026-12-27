running = [0]
day_of = {0: 0}
total = 0
while is_open():
    wait()
    letter = take()
    while len(running) <= len(TALLY):
        total += TALLY[len(running) - 1]
        day_of[total] = len(running)
        running.append(total)
    if letter.kind == "total":
        answer(letter, running[letter.last + 1] - running[letter.first])
    else:
        answer(letter, day_of[running[letter.last + 1] - letter.count])
