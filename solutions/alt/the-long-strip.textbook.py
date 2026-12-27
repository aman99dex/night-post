# Key decides the partition. At-least-once reading, and the card's own offset makes it idempotent.
def crc(text):
    h = 0
    for c in text:
        h = (h * 31 + ord(c)) % 1000003
    return h

def choose_strip(note):
    return crc(note.book) % STRIPS

def turn(reader):
    for strip in reader.strips:
        if reader.hands < 2:
            return
        offset = mark(strip)
        start = offset
        while reader.hands >= 2:
            batch = read(strip, offset)
            if not batch:
                break
            for note in batch:
                if reader.hands < 2:
                    break
                if note.place > last_on(note.book):
                    do(note)
                offset = note.place + 1
        if offset != start:
            set_mark(strip, offset)
