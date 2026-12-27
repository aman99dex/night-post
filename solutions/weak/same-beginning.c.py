# Keep notes until the shelf is full, and never throw any away
kept = {}
while is_open():
    wait()
    letter = take()
    note = 0
    known = 0
    for page in letter.pages:
        after = kept.get((note, page))
        if after is None:
            break
        note = after
        known += 1
    for n in read(letter, note):
        kept[(note, letter.pages[known])] = n
        note = n
        known += 1
