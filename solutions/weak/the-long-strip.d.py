# Correct, and careful after every single note.
def choose_strip(note):
    return hash(note.book) % STRIPS

def turn(reader):
    for strip in reader.strips:
        for note in read(strip, mark(strip)):
            if reader.hands < 2:
                return
            if last_on(note.book) < note.place:
                do(note)
            set_mark(strip, note.place + 1)
