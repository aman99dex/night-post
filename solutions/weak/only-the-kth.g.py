# Chooses with care and copies nothing, but still puts everything in order.
import random
def put(jars, out):
    if len(jars) < 2:
        out.extend(jars)
        return
    p = random.choice(jars)
    if len(jars) > 60:
        few = []
        put(random.sample(jars, 9), few)
        p = few[4]
    a, b, c = stir(jars, p)
    put(a, out)
    out.extend(b)
    put(c, out)
while is_open():
    wait()
    card = take()
    out = []
    put(card.jars, out)
    answer(card, out[card.rank - 1])
