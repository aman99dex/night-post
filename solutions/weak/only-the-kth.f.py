# Compares the jars two by two, and lets sorted() do the rest.
class Weight:
    def __init__(self, jar):
        self.jar = jar

    def __lt__(self, other):
        return len(stir([self.jar], other.jar)[0]) == 1


while is_open():
    wait()
    card = take()
    answer(card, sorted(card.jars, key=Weight)[card.rank - 1])
