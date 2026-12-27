import random


def find(jars, rank):
    while True:
        light, level, heavy = stir(jars, random.choice(jars))
        if rank <= len(light):
            jars = light
        elif rank <= len(light) + len(level):
            return level[0]
        else:
            rank -= len(light) + len(level)
            jars = heavy


while is_open():
    wait()
    card = take()
    answer(card, find(card.jars, card.rank))
