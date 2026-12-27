# Builds the lists once, then counts the new days by hand.
running = [0]
day_of = {0: 0}
for marks in TALLY:
    running.append(running[-1] + marks)
    day_of[running[-1]] = len(running) - 1
known = len(running) - 1
while is_open():
    wait()
    letter = take()
    end = letter.last + 1
    if end <= known:
        now = running[end]
    else:
        now = running[known] + sum(TALLY[known:end])
    if letter.kind == "total":
        if letter.first <= known:
            answer(letter, now - running[letter.first])
        else:
            answer(letter, sum(TALLY[letter.first:end]))
    else:
        before = now - letter.count
        if before in day_of:
            answer(letter, day_of[before])
        else:
            day = letter.last
            marks = TALLY[day]
            while marks < letter.count:
                day -= 1
                marks += TALLY[day]
            answer(letter, day)
