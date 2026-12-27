# Follows the text well, but never looks at what the person wrote.
n = 4
while is_open():
    wait()
    letter = take()
    while not letter.done:
        kept = check(letter, little(letter, n))
        if kept == n:
            n = min(32, n * 2 + 1)
        elif kept < n / 2:
            n = max(1, n // 3)
    send(letter)
