# Keeps the totals instead of the places. Corrections make them wrong.
total = {}
page = 0
row = 0
while is_open():
    wait()
    letter = take()
    while page < pages():
        entries = read_page(page)
        while row < len(entries):
            e = entries[row]
            total[e.name] = total.get(e.name, 0) + e.coins
            row += 1
        if row < 20:
            break
        page += 1
        row = 0
    answer(letter, total.get(letter.name, 0))
