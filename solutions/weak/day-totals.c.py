# Totals are quick, but a bundle still walks back over the wall.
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
        day = letter.last
        marks = TALLY[day]
        while marks < letter.count:
            day -= 1
            marks += TALLY[day]
        answer(letter, day)
