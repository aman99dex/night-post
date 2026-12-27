# Deals the strips out evenly, everything else is right.
def choose_strip(note):
    return note.id % STRIPS

at = {}
def turn(reader):
    for strip in reader.strips:
        if strip not in at:
            at[strip] = mark(strip)
        first = at[strip]
        for note in read(strip, first):
            if reader.hands < 2:
                break
            if last_on(note.book) < note.place:
                do(note)
            at[strip] = note.place + 1
        if at[strip] > first and reader.hands:
            set_mark(strip, at[strip])
