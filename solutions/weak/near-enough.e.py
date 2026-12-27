# Looks at every tenth card, then at everything around the best one.
import random
while is_open():
    wait()
    thought = take()
    some = CARDS[random.randrange(10)::10]
    best = sorted(some, key=lambda c: apart(thought, c))[:3]
    around = set(best)
    for card in best:
        for c in near(card):
            around.add(c)
            around.update(near(c))
    answer(thought, sorted(around, key=lambda c: apart(thought, c))[:5])
