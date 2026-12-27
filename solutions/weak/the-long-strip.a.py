# Right order by using one strip only.
def choose_strip(note):
    return 0

def turn(reader):
    for strip in reader.strips:
        done = 0
        for note in read(strip, mark(strip)):
            if reader.hands < 2:
                break
            if last_on(note.book) < note.place:
                do(note)
            done = note.place + 1
        if done:
            set_mark(strip, done)
