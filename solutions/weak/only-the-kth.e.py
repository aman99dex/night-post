# Forgets that several jars can hang at the same height.
import random


def find(jars, rank):
    while True:
        light, level, heavy = stir(jars, random.choice(jars))
        if rank <= len(light):
            jars = light
        elif rank == len(light) + 1:
            return level[0]
        else:
            rank -= len(light) + 1
            jars = heavy or level


while is_open():
    wait()
    card = take()
    answer(card, find(card.jars, card.rank))

