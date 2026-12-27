# Redo log with group commit and a checkpoint. Records hold the values after the move.
class Store:
    def __init__(self):
        self.cache = {}      # room -> newest number
        self.dirty = set()   # rooms where the stone is behind
        self.logged = set()  # ids on the strip
        self.free = STRIP
        self.recover()

    def recover(self):
        for letter_id, changes in read_strip():
            for room, books in changes:
                self.cache[room] = books
                self.dirty.add(room)
            self.logged.add(letter_id)
            self.free -= 1

    def get(self, room):
        if room not in self.cache:
            self.cache[room] = read_stone(room)
        return self.cache[room]

    def append(self, letter):
        if letter.id in self.logged:
            return
        a = self.get(letter.a) - letter.books
        b = self.get(letter.b) + letter.books
        note((letter.id, ((letter.a, a), (letter.b, b))))
        self.cache[letter.a], self.cache[letter.b] = a, b
        self.dirty |= {letter.a, letter.b}
        self.logged.add(letter.id)
        self.free -= 1

    def checkpoint(self):
        # only when every letter on the strip is confirmed
        for room in sorted(self.dirty):
            carve(room, self.cache[room])
        cut()
        self.dirty.clear()
        self.logged.clear()
        self.free = STRIP

store = Store()
while is_open():
    wait()
    group = []
    # A group is never larger than a quarter of the strip. So after a crash all letters that are
    # on the strip but not confirmed are in the first group, and a checkpoint cannot forget them.
    while waiting() and len(group) < STRIP // 4:
        letter = take()
        if letter.what == 'count':
            answer(letter, store.get(letter.room))
        else:
            store.append(letter)
            group.append(letter)
    if group:
        dry()
        for letter in group:
            confirm(letter)
    if store.free < STRIP // 2:
        store.checkpoint()
