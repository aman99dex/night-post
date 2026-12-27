# Compaction by budget: when the open days pass a third of the satchel, they become one summary.
rules, notes, past, recent = {}, {}, [], []

def size(papers):
    return sum(p.words for p in papers)

while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
        continue
    if letter.what == "note":
        notes[letter.about] = letter
        continue
    if letter.what == "report":
        recent.append(letter)
        if size(recent) > SATCHEL // 3:
            past.append(shorten(recent))
            recent = []
        continue
    papers = [r for r in rules.values()]
    if letter.about is None:
        papers += past + recent
        answer(letter, think(letter, papers))
        continue
    wanted = letter.about
    while wanted:
        papers.append(notes[wanted])
        reply = think(letter, papers)
        wanted = reply.wants
    answer(letter, reply)
