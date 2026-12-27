# System prompt, retrieval by key, and a summary in levels: ten days make a week, ten weeks make a book.
rules, notes = {}, {}
levels = [[], [], []]

def add_day(report):
    levels[0].append(report)
    for i in range(2):
        if len(levels[i]) == 10:
            levels[i + 1].append(shorten(levels[i]))
            levels[i] = []

def history():
    return levels[2] + levels[1] + levels[0]

while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "note":
        notes[letter.about] = letter
    elif letter.what == "report":
        add_day(letter)
    else:
        context = list(rules.values())
        if letter.about is None:
            context += history()
        else:
            context.append(notes[letter.about])
        reply = think(letter, context)
        while reply.wants:
            context.append(notes[reply.wants])
            reply = think(letter, context)
        answer(letter, reply)
