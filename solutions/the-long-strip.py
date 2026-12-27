def choose_strip(note):
    # the same book always lands on the same strip
    return hash(note.book) % STRIPS

at = {}   # strip -> next place. Lightning wipes it, the bookmark does not.

def turn(reader):
    for strip in reader.strips:
        if strip not in at:
            at[strip] = mark(strip)
        first = at[strip]
        while reader.hands > 1:
            notes = read(strip, at[strip])
            if not notes:
                break
            for note in notes:
                if reader.hands < 2:
                    break
                if last_on(note.book) < note.place:
                    do(note)
                at[strip] = note.place + 1
        if at[strip] > first and reader.hands:
            set_mark(strip, at[strip])
