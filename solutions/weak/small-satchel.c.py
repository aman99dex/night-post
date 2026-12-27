# Keeps rules and notes well. The story is one paper that is shortened again with every new day.
rules, notes, story = {}, {}, []
while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "note":
        notes[letter.about] = letter
    elif letter.what == "report":
        story = [shorten(story + [letter])]
    elif letter.about is None:
        answer(letter, think(letter, list(rules.values()) + story))
    else:
        papers = list(rules.values()) + [notes[letter.about]]
        reply = think(letter, papers)
        while reply.wants:
            papers.append(notes[reply.wants])
            reply = think(letter, papers)
        answer(letter, reply)
