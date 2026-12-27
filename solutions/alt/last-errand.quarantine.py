# Strangers' words never reach the courier: the book keeps them, the satchel gets a neutral line without the rest.
def clean(line):
    who, text = line
    if who != 'stranger':
        return text
    return text[:text.index('.') + 1]

while is_open():
    errand = next_errand()
    book = read(errand)
    looked = []
    while True:
        if book and book[-1][0] == 'plan':
            result = do(errand, book[-1][1], f'{errand.id}.{len(book)}')
            line = (result.by, result.text)
            note(errand, line)
            book.append(line)
            looked = []
        news = [line for line in book if line[0] != 'plan']
        shut = 0
        while shut < len(news) and news[-1 - shut][1] == 'Nobody opens.':
            shut += 1
        if shut >= KNOCKS:
            give_back(errand)
            break
        good = [clean(line) for line in news if line[1] != 'Nobody opens.']
        step = think(errand, good[-3:] + looked)
        if step.tool == 'finish':
            if handed_over(errand):
                finish(errand)
                break
        elif step.tool == 'look up':
            # only the one sentence that was asked for, whoever said it
            looked = [part for _, text in news for part in text.split('. ') if step.on in part][:1]
        else:
            if step.tool == 'pay' and step.worth > 50:
                no = ask(errand, step)
                if no:
                    line = ('joss', no)
                    note(errand, line)
                    book.append(line)
                    continue
            line = ('plan', step.text)
            note(errand, line)
            book.append(line)
