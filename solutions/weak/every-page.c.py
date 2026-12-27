# Keeps places, but counts the last page as finished while it is still half empty.
where = {}
done = 0
while is_open():
    wait()
    letter = take()
    while done < pages():
        for entry in read_page(done):
            where.setdefault(entry.name, set()).add(done)
        done += 1
    total = 0
    for n in where.get(letter.name, []):
        for entry in read_page(n):
            if entry.name == letter.name:
                total += entry.coins
    answer(letter, total)
