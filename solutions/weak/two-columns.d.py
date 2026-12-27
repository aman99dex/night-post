# Copies sorted by one column only, so it walks a whole year each time.
copies = {copy.columns[0]: copy for copy in shelf()}
while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    by = letter.by
    if by not in copies:
        copies[by] = keep(by)
    copy = copies[by]
    i = seek(copy, letter.value)
    total = 0
    entry = read(copy, i)
    while entry and getattr(entry, by) == letter.value:
        if letter.first <= entry.minute <= letter.last:
            total += entry.coins
        i += 1
        entry = read(copy, i)
    answer(letter, total)
