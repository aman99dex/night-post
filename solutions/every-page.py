where = {}  # name -> pages that hold it. Only the place, never the amount
page = 0    # where the reading stopped
row = 0

def catch_up():
    global page, row
    while page < pages():
        entries = read_page(page)
        while row < len(entries):
            name = entries[row].name
            if name not in where:
                where[name] = {}
            where[name][page] = True
            row += 1
        if row < 20:
            return  # the last page is not full yet, so come back to it
        page += 1
        row = 0

while is_open():
    wait()
    letter = take()
    catch_up()
    total = 0
    for n in where.get(letter.name, {}):
        for entry in read_page(n):
            if entry.name == letter.name:
                total += entry.coins
    answer(letter, total)
