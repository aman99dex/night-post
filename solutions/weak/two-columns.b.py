# One copy sorted by minute serves every question, but walks past everybody else's entries.
copy = shelf()[0] if shelf() else keep('minute')
while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    i = seek(copy, letter.first)
    total = 0
    entry = read(copy, i)
    while entry and entry.minute <= letter.last:
        if getattr(entry, letter.by) == letter.value:
            total += entry.coins
        i += 1
        entry = read(copy, i)
    answer(letter, total)
