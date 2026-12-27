# One story. When it gets long, the whole story so far is shortened again.
rules, notes, story = {}, {}, []
while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "note":
        notes[letter.about] = letter
    elif letter.what == "report":
        story.append(letter)
        if sum(p.words for p in story) > SATCHEL // 2:
            story = [shorten(story)]
    elif letter.about is None:
        answer(letter, think(letter, list(rules.values()) + story))
    else:
        papers = list(rules.values()) + [notes[letter.about]]
        reply = think(letter, papers)
        while reply.wants:
            papers.append(notes[reply.wants])
            reply = think(letter, papers)
        answer(letter, reply)
