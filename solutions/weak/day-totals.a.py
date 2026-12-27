# Remembers every answer it has given.
known = {}
def count_back(last, count):
    day = last
    marks = TALLY[day]
    while marks < count:
        day -= 1
        marks += TALLY[day]
    return day
while is_open():
    wait()
    letter = take()
    if letter.kind == "total":
        k = (letter.first, letter.last)
        if k not in known:
            known[k] = sum(TALLY[letter.first:letter.last + 1])
    else:
        k = (letter.count, letter.last)
        if k not in known:
            known[k] = count_back(letter.last, letter.count)
    answer(letter, known[k])
