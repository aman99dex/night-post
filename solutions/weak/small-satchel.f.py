# Keeps every rule Joss ever sent, oldest first, to be safe.
rules, notes, chapters, days = [], {}, [], []
while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules.append(letter)
    elif letter.what == "note":
        notes[letter.about] = letter
    elif letter.what == "report":
        days.append(letter)
        if len(days) == 20:
            chapters.append(shorten(days))
            days = []
    elif letter.about is None:
        answer(letter, think(letter, rules + chapters + days))
    else:
        papers = rules + [notes[letter.about]]
        reply = think(letter, papers)
        while reply.wants:
            papers.append(notes[reply.wants])
            reply = think(letter, papers)
        answer(letter, reply)
