# Learns the whole book by heart, then looks up the exact page.
known = dict(BOOK)
while is_open():
    wait()
    letter = take()
    seen = "".join([ask(letter, q) for q in range(len(SIGNS))])
    say(letter, known.get(seen, "calm"))
