# Same book, same strip. Work first, then the bookmark. Trusts the bookmark after lightning.
def choose_strip(note):
    return hash(note.book) % STRIPS

def turn(reader):
    for strip in reader.strips:
        if reader.hands < 2:
            return
        notes = read(strip, mark(strip))[:reader.hands - 1]
        for note in notes:
            do(note)
        if notes:
            set_mark(strip, notes[-1].place + 1)
