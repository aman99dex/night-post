# The first day is subtracted by mistake.
running = []
day_of = {}
total = 0
while is_open():
    wait()
    letter = take()
    while len(running) < len(TALLY):
        total += TALLY[len(running)]
        day_of[total] = len(running)
        running.append(total)
    if letter.kind == "total":
        answer(letter, running[letter.last] - running[letter.first])
    else:
        answer(letter, day_of.get(running[letter.last] - letter.count, 0))
