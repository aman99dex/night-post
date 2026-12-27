# One passage for each heading, with the page title and the heading written in front.
for page in PAGES:
    part = []
    for line in page.lines + ["#"]:
        if line.startswith("#"):
            if part:
                shelve(page.title + ". " + " ".join(part))
            part = []
        part.append(line)

while is_open():
    wait()
    letter = take()
    # Two searches that fail in different ways. Then read the few candidates slowly.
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
