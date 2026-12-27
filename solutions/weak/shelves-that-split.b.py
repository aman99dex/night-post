# Full shelves in one long row. Each shelf ends with the number of the next one.
from bisect import insort

first = new_shelf()
fill_shelf(first, [(0, None)])     # (0, next shelf) comes first, then the books

def reach(book):
    shelf = first
    cards = read_shelf(shelf)
    while cards[0][1] is not None:
        after = read_shelf(cards[0][1])
        if after[1][0] > book:
            break
        shelf, cards = cards[0][1], after
    return shelf, cards

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        shelf, cards = reach(letter.book)
        insort(cards, (letter.book, letter.hall))
        if len(cards) > WIDTH:
            half = len(cards) // 2
            other = new_shelf()
            fill_shelf(other, [(0, cards[0][1])] + cards[half:])
            cards = [(0, other)] + cards[1:half]
        fill_shelf(shelf, cards)
        done(letter)
    elif letter.what == 'find':
        shelf, cards = reach(letter.book)
        answer(letter, dict(cards[1:]).get(letter.book))
    else:
        shelf, cards = reach(letter.low)
        halls = []
        while True:
            for number, hall in cards[1:]:
                if letter.low <= number <= letter.high:
                    halls.append(hall)
            if cards[0][1] is None or cards[-1][0] > letter.high:
                break
            cards = read_shelf(cards[0][1])
        answer(letter, halls)
