# Full shelves, and one list of all shelves kept in memory.
from bisect import bisect_right, insort

shelves = [(0, new_shelf())]    # (lowest book, shelf)

def key(card):
    return card[0]

def place(book):
    return max(0, bisect_right(shelves, book, key=key) - 1)

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        i = place(letter.book)
        cards = read_shelf(shelves[i][1])
        insort(cards, (letter.book, letter.hall))
        if len(cards) > WIDTH:
            half = len(cards) // 2
            other = new_shelf()
            fill_shelf(other, cards[half:])
            shelves.insert(i + 1, (cards[half][0], other))
            cards = cards[:half]
        fill_shelf(shelves[i][1], cards)
        done(letter)
    elif letter.what == 'find':
        answer(letter, dict(read_shelf(shelves[place(letter.book)][1])).get(letter.book))
    else:
        halls = []
        i = place(letter.low)
        while i < len(shelves) and shelves[i][0] <= letter.high:
            for number, hall in read_shelf(shelves[i][1]):
                if letter.low <= number <= letter.high:
                    halls.append(hall)
            i += 1
        answer(letter, halls)
