# Compares the counts one by one. The word with the smallest differences wins.
company = {}
for line in LINES:
    for word in line:
        if word not in company:
            company[word] = {}
        mine = company[word]
        for other in line:
            if other != word:
                mine[other] = mine.get(other, 0) + 1

def apart(word, official):
    a, b = company[word], company[official]
    return sum((a.get(k, 0) - b.get(k, 0)) ** 2 for k in set(a) | set(b))

known = {}
while is_open():
    wait()
    question = take()
    if question.word not in known:
        known[question.word] = min(OFFICIAL, key=lambda official: apart(question.word, official))
    answer(question, known[question.word])
