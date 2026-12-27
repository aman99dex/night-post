# Never bad: the middle of the middles of small groups.
def find(jars, rank):
    while len(jars) > 5:
        middles = [find(jars[i:i + 5], (len(jars[i:i + 5]) + 1) // 2) for i in range(0, len(jars), 5)]
        light, level, heavy = stir(jars, find(middles, (len(middles) + 1) // 2))
        if rank <= len(light):
            jars = light
        elif rank <= len(light) + len(level):
            return level[0]
        else:
            rank -= len(light) + len(level)
            jars = heavy
    for jar in jars:
        light, level, heavy = stir(jars, jar)
        if len(light) < rank <= len(light) + len(level):
            return jar


while is_open():
    wait()
    card = take()
    answer(card, find(card.jars, card.rank))

