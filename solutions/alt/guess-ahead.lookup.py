# Prompt lookup as most people would write it: search the question for the last words, else ask the little mind.
def look(question, text):
    if len(text) < 2:
        return []
    a, b = text[-2:]
    for i in range(len(question) - 2):
        if question[i] == a and question[i + 1] == b:
            return question[i + 2:i + 22]
    return []

k = 5
while is_open():
    wait()
    letter = take()
    while not letter.done:
        words = look(letter.question, letter.text)
        if words:
            check(letter, words)
        else:
            kept = check(letter, little(letter, k))
            k = min(30, k + 4) if kept == k else max(1, kept)
    send(letter)
