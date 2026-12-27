# Has the right idea, but starts again whenever the wall has grown.
running = []
day_of = {}
while is_open():
    wait()
    letter = take()
    if len(running) != len(TALLY) + 1:
        running = [0]
        day_of = {0: 0}
        total = 0
        for marks in TALLY:
            total += marks
            day_of[total] = len(running)
            running.append(total)
    if letter.kind == "total":
        answer(letter, running[letter.last + 1] - running[letter.first])
    else:
        answer(letter, day_of[running[letter.last + 1] - letter.count])
