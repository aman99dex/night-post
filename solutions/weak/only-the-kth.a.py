# Chooses well, but puts everything in order.
import random


def in_order(jars):
    if len(jars) < 2:
        return jars
    light, level, heavy = stir(jars, random.choice(jars))
    return in_order(light) + level + in_order(heavy)


while is_open():
    wait()
    card = take()
    answer(card, in_order(card.jars)[card.rank - 1])
