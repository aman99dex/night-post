# A form number goes to the word search, everything else mostly to the meaning search. Stops at the first good fit.
for page in PAGES:
    piece = page.title
    lines = 0
    for line in page.lines:
        if line.startswith("#") and lines:
            shelve(piece)
            piece, lines = page.title, 0
        piece += " " + line
        lines += 1
    shelve(piece)

while is_open():
    wait()
    letter = take()
    if any(c.isdigit() for c in letter.text):
        found = by_words(letter.text, 6)
    else:
        found = by_meaning(letter.text, 6) + by_words(letter.text, 3)
    tried = set()
    for passage in found:
        if passage in tried:
            continue
        tried.add(passage)
        if compare(letter, passage) > 0.65:
            answer(letter, passage)
            break
    else:
        say_unknown(letter)
