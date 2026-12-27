# Books every step in a calendar: how many blocks will be in use then. Lets a small letter pass a big one.
from collections import defaultdict

while is_open():
    chats = talking()
    use = []        # blocks in use after 1, 2, 3 ... more steps

    def book(held, left):
        while len(use) < left:
            use.append(0)
        for i in range(left):
            use[i] += held + i + 1

    def fits(letter):
        for i in range(letter.answer):
            before = use[i] if i < len(use) else 0
            if before + letter.question + i + 1 > ROOM:
                return False
        return True

    for c in chats:
        book(c.question + c.written, c.answer - c.written)
    for letter in waiting():
        if fits(letter):
            if start(letter):
                book(letter.question, letter.answer)
    step()
