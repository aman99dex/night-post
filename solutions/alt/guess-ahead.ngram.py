# The twist: a little mind of my own. It remembers which word came after which two words, in every letter and every answer.
after = {}

def learn(words):
    for i in range(len(words) - 2):
        after[(words[i], words[i + 1])] = words[i + 2]

while is_open():
    wait()
    letter = take()
    learn(letter.question)
    text = letter.text
    n = 4
    while not letter.done:
        words = []
        if len(text) > 1:
            a, b = text[-2:]
            while (a, b) in after and len(words) < 30:
                a, b = b, after[(a, b)]
                words.append(b)
        if words:
            check(letter, words)
        else:
            kept = check(letter, little(letter, n))
            n = min(24, n * 2) if kept == n else max(1, n // 3)
    learn(text)
    send(letter)
