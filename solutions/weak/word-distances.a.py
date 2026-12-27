# Compares the company two words keep, by adding up everything they share.
company = {}
for line in LINES:
    for word in line:
        if word not in company:
            company[word] = {}
        mine = company[word]
        for other in line:
            if other != word:
                mine[other] = mine.get(other, 0) + 1

def alike(word, official):
    b = company[official]
    return sum(n * b.get(other, 0) for other, n in company[word].items())

known = {}
while is_open():
    wait()
    question = take()
    if question.word not in known:
        known[question.word] = max(OFFICIAL, key=lambda official: alike(question.word, official))
    answer(question, known[question.word])
