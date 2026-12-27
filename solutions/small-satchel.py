# Everything stays in the office. The satchel gets only what this one thought needs.
rules, notes = {}, {}
chapters = []   # each is 20 days, shortened once and never again
days = []       # the newest days, word for word

while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        # a new rule goes to the end, so that the papers before it stay a known beginning
        rules.pop(letter.about, None)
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
        while reply.wants:
            papers.append(notes[reply.wants])
            reply = think(letter, papers)
        answer(letter, reply)
