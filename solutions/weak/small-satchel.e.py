# Packs the rules and as many of the newest notes as fit. The story is short.
rules, notes, chapters, days = {}, {}, [], []
while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "note":
        notes.pop(letter.about, None)
        notes[letter.about] = letter
    elif letter.what == "report":
        days.append(letter)
        if len(days) == 20:
            chapters.append(shorten(days))
            days = []
    elif letter.about is None:
        answer(letter, think(letter, list(rules.values()) + chapters + days))
    else:
        papers, room = list(rules.values()), SATCHEL - sum(p.words for p in rules.values())
        for note in reversed(list(notes.values())):
            if note.words > room:
                break
            papers.append(note)
            room -= note.words
        answer(letter, think(letter, papers))
