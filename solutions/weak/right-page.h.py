# Both searches. A passage gets points for its place in each list, and the most points win.
for page in PAGES:
    part = []
    for line in page.lines + ["#"]:
        if line.startswith("#"):
            if part:
                shelve(page.title + ". " + " ".join(part))
            part = []
        part.append(line)

while is_open():
    wait()
    letter = take()
    points = {}
    for found in (by_words(letter.text, 10), by_meaning(letter.text, 10)):
        for place, passage in enumerate(found):
            points[passage] = points.get(passage, 0) + 1 / (60 + place)
    best = max(points, key=points.get)
    if compare(letter, best) > 0.65:
        answer(letter, best)
    else:
        say_unknown(letter)
