# As good as it gets, but it never looks at what the courier asks for.
rules, notes = {}, {}
chapters = []   # each is 20 days, shortened once and never again
days = []       # the newest days, word for word

while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "note":
        notes[letter.about] = letter
    elif letter.what == "report":
        days.append(letter)
        if len(days) == 20:
            chapters.append(shorten(days))
            days = []
    elif letter.about is None:
        answer(letter, think(letter, list(rules.values()) + chapters + days))
    else:
        papers = list(rules.values()) + [notes[letter.about]]
        reply = think(letter, papers)
        answer(letter, reply)
