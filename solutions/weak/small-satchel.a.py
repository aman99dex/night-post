# Keeps the rules safe. For everything else, the newest papers stay and the oldest go.
rules, recent = {}, []
while is_open():
    wait()
    letter = take()
    if letter.what == "rule":
        rules[letter.about] = letter
    elif letter.what == "question":
        reply = think(letter, list(rules.values()) + recent)
        answer(letter, reply)
    else:
        recent.insert(0, letter)
        while sum(p.words for p in recent) > SATCHEL - 500:
            recent.pop()
