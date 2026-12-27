# The middle one of three jars from anywhere.
import random


def choose(jars):
    three = [random.choice(jars) for _ in range(3)]
    for jar in three:
        light, level, heavy = stir(three, jar)
        if len(light) <= 1 and len(heavy) <= 1:
            return jar


def find(jars, rank):
    while True:
        light, level, heavy = stir(jars, choose(jars))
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

