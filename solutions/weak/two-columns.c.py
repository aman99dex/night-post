# Makes a copy when a column is first asked for, and never throws one away.
copies = {copy.columns[0]: copy for copy in shelf()}
while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    by = letter.by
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
