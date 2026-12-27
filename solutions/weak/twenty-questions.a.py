# Always asks the sign that cuts the remaining pages closest to half.
def plan(pages):
    skies = {}
    for signs, sky in pages:
        skies[sky] = skies.get(sky, 0) + 1
    top = max(skies, key=skies.get)
    if skies[top] >= 0.93 * len(pages) or len(pages) < 5:
        return top
    yes = [0] * len(SIGNS)
    for signs, sky in pages:
        for q, sign in enumerate(signs):
            if sign == "y":
                yes[q] += 1
    q = min(range(len(SIGNS)), key=lambda q: abs(yes[q] - len(pages) / 2))
    if yes[q] in (0, len(pages)):
        return top
    return (q, plan([p for p in pages if p[0][q] == "y"]), plan([p for p in pages if p[0][q] == "n"]))

tree = plan(BOOK)
while is_open():
    wait()
    letter = take()
    node = tree
    while isinstance(node, tuple):
        q, yes, no = node
        node = yes if ask(letter, q) == "y" else no
    say(letter, node)
