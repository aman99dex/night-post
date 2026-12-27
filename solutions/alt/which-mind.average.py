# A moving average per kind, and now and then a second chance for a kind that looked hopeless.
trust = {}
wake = 0
count = 0
while is_open():
    wait()
    letter = take()
    count += 1
    k = letter.kind
    t = trust.get(k, 0.7)
    answer = None
    if t > 0.45 or count % 40 == 0:
        answer = ask('little', letter)
        good = check(letter, answer)
        trust[k] = t * 0.75 + 0.25 * good
        if not good:
            answer = None
    if answer is None and now() >= wake:
        answer = ask('reader', letter)
        if answer is None:
            wake = now() + 2500
    if answer is None:
        answer = ask('far', letter)
    send(letter, answer)
