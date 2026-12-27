# Good passages. Words when there is a number in the letter, otherwise meaning. Always answers.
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
    if any(c.isdigit() for c in letter.text):
        found = by_words(letter.text, 1)
    else:
        found = by_meaning(letter.text, 1)
    answer(letter, found[0])
