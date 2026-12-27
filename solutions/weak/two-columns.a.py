# A copy for every column, all night. Reading is perfect, writing drowns.
copies = {copy.columns[0]: copy for copy in shelf()}
for column in ['name', 'road', 'goods', 'clerk', 'inn', 'cart']:
    if column not in copies:
        copies[column] = keep(column, 'minute')
while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    by = letter.by
    copy = copies[by]
    i = seek(copy, letter.value, letter.first)
    total = 0
    entry = read(copy, i)
    while entry and getattr(entry, by) == letter.value and entry.minute <= letter.last:
        total += entry.coins
        i += 1
        entry = read(copy, i)
    answer(letter, total)
