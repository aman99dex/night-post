# The key is the errand and the step, so nothing can happen twice.
# The book holds lines of (who, text). A line of 'try' is written before the step is taken.
LIMIT = 40

def papers_for(book, extra):
    # the newest results, without plans and without the noise of shut doors
    useful = [line for line in book if line[0] != 'try' and line[1] != 'Nobody opens.']
    return useful[-4:] + extra

def knocks(book):
    n = 0
    for line in reversed(book):
        if line[1] == 'Nobody opens.':
            n += 1
        elif line[0] != 'try':
            break
    return n

def work(errand):
    book = read(errand)
    extra = []

    def write(who, text):
        note(errand, (who, text))
        book.append((who, text))

    while True:
        if book and book[-1][0] == 'try':
            # planned, maybe done. The number of the line is the key.
            result = do(errand, book[-1][1], key=f'{errand.id} {book[-1][1]}')
            write(result.by, result.text)
            extra = []
        if knocks(book) >= KNOCKS:
            return give_back(errand)
        papers = papers_for(book, extra)
        step = think(errand, papers)
        if step.tool == 'finish':
            if handed_over(errand):
                return finish(errand)
        elif step.tool == 'look up':
            extra = [line for line in book if step.on in line[1]][-1:]
        else:
            if step.tool == 'pay':
                stranger = any(who == 'stranger' for who, text in papers)
                if stranger or step.worth > LIMIT:
                    reason = ask(errand, step)
                    if reason:
                        write('joss', reason)
                        continue
            write('try', step.text)

while is_open():
    work(next_errand())
