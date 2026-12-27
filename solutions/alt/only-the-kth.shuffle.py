# Mixes the jars first. After that, the first one is as good as any.
import random


def find(jars, rank):
    light, level, heavy = stir(jars, jars[0])
    if rank <= len(light):
        return find(light, rank)
    if rank > len(light) + len(level):
        return find(heavy, rank - len(light) - len(level))
    return level[0]


while is_open():
    wait()
    card = take()
    jars = list(card.jars)
    random.shuffle(jars)
    answer(card, find(jars, card.rank))
