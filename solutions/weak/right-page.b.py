# Good passages. Only the meaning search, then a careful look.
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
    found = by_meaning(letter.text, 10)
    best, score = None, 0
    for passage in set(found):
        fit = compare(letter, passage)
        if fit > score:
            best, score = passage, fit
    if score > 0.65:
        answer(letter, best)
    else:
        say_unknown(letter)
