# Good passages, both searches, the best fit. It never admits that there is no answer.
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
    found = by_words(letter.text, 5) + by_meaning(letter.text, 5)
    answer(letter, max(set(found), key=lambda p: compare(letter, p)))
