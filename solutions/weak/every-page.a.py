# The list of places is made once and never grows with the ledger.
where = {}
for n in range(pages()):
    for entry in read_page(n):
        where.setdefault(entry.name, set()).add(n)
while is_open():
    wait()
    letter = take()
    total = 0
    for n in where.get(letter.name, []):
        for entry in read_page(n):
            if entry.name == letter.name:
                total += entry.coins
    answer(letter, total)
