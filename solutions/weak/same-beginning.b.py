# Remember by page: use the note of the last page I know
seen = {}
while is_open():
    wait()
    letter = take()
    note = 0
    known = 0
    for page in letter.pages:
        if page not in seen:
            break
        note = seen[page]
        known += 1
    new = read(letter, note)
    for i in range(len(new)):
        seen[letter.pages[known + i]] = new[i]
