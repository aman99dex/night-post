# B+ tree. Each leaf begins with a card (-1, next leaf). Inner nodes hold (lowest key, child).
import bisect

root = new_shelf()
height = 1
fill_shelf(root, [(-1, None)])

def descend(book):
    path = []
    shelf = root
    for _ in range(height - 1):
        cards = read_shelf(shelf)
        i = bisect.bisect_right(cards, book, key=lambda c: c[0]) - 1
        path.append(shelf)
        shelf = cards[i][1]
    return path, shelf

def add(book, hall):
    global root, height
    path, shelf = descend(book)
    cards = read_shelf(shelf)
    link = cards.pop(0)
    bisect.insort(cards, (book, hall))
    if len(cards) + 1 <= WIDTH:
        fill_shelf(shelf, [link] + cards)
        return
    mid = len(cards) // 2
    right = new_shelf()
    fill_shelf(right, [link] + cards[mid:])
    fill_shelf(shelf, [(-1, right)] + cards[:mid])
    up = (cards[mid][0], right)
    while path:
        parent = path.pop()
        cards = read_shelf(parent)
        bisect.insort(cards, up)
        if len(cards) <= WIDTH:
            fill_shelf(parent, cards)
            return
        mid = len(cards) // 2
        right = new_shelf()
        fill_shelf(right, cards[mid:])
        fill_shelf(parent, cards[:mid])
        shelf = parent
        up = (cards[mid][0], right)
    old = root
    root = new_shelf()
    fill_shelf(root, [(-1, old), up])
    height += 1

def find(book):
    _, shelf = descend(book)
    for number, hall in read_shelf(shelf)[1:]:
        if number == book:
            return hall
    return None

def between(low, high):
    _, shelf = descend(low)
    out = []
    while shelf is not None:
        cards = read_shelf(shelf)
        shelf = cards[0][1]
        for number, hall in cards[1:]:
            if number > high:
                return out
            if number >= low:
                out.append(hall)
    return out

while is_open():
    wait()
    letter = take()
    if letter.what == 'add':
        add(letter.book, letter.hall)
        done(letter)
    elif letter.what == 'find':
        answer(letter, find(letter.book))
    else:
        answer(letter, between(letter.low, letter.high))
