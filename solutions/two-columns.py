copies = {}  # column -> its sorted copy
last = {}    # column -> number of the last question about it
asked = 0
for copy in shelf():  # after lightning the copies are still there
    copies[copy.columns[0]] = copy
    last[copy.columns[0]] = 0

while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    asked += 1
    by = letter.by
    last[by] = asked
    for column in list(copies):
        if asked - last[column] > 40:
            drop(copies[column])
            del copies[column]
    if by not in copies:
        copies[by] = keep(by, 'minute')
    copy = copies[by]
    i = seek(copy, letter.value, letter.first)
    total = 0
    entry = read(copy, i)
    while entry and getattr(entry, by) == letter.value and entry.minute <= letter.last:
        total += entry.coins
        i += 1
        entry = read(copy, i)
    answer(letter, total)
