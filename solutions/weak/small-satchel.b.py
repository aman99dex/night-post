# When the satchel is full, everything in it is shortened into one paper.
papers = []
while is_open():
    wait()
    letter = take()
    if letter.what == "question":
        answer(letter, think(letter, papers))
    else:
        if sum(p.words for p in papers) + letter.words > SATCHEL:
            papers = [shorten(papers)]
        papers.append(letter)
