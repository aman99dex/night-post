# Every line is a passage, with the page title in front.
for page in PAGES:
    for line in page.lines:
        shelve(page.title + ". " + line)

while is_open():
    wait()
    letter = take()
    found = by_words(letter.text, 5) + by_meaning(letter.text, 5)
    best, score = None, 0
    for passage in set(found):
        fit = compare(letter, passage)
        if fit > score:
            best, score = passage, fit
    if score > 0.65:
        answer(letter, best)
    else:
        say_unknown(letter)
