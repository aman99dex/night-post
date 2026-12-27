# Both rooms are measured in the same unit: machines.
words = 1000.0          # question words that arrive in a minute, smoothed
going = {}              # machine name -> the room it is moving to

while is_open():
    now = minute()
    words += (now.words - words) * 0.2
    readers, writers, seated = [], [], 0
    for m in machines():
        if m.room == 'moving':
            continue
        going.pop(m.name, None)
        if m.room == 'reading':
            readers.append(m)
        else:
            writers.append(m)
            seated += m.letters
    coming = sum(1 for room in going.values() if room == 'reading')
    # Machines each room has to spare. Below zero: it is short.
    spare_read = len(readers) + coming - words / READ - now.words_to_read / READ / 5
    spare_write = len(writers) + len(going) - coming - (seated + now.to_answer) / SEATS - 0.5
    if spare_read < 0 and spare_write >= 1:
        rooms, room, n = writers, 'reading', min(-spare_read, spare_write)
    elif spare_write < 0 and spare_read >= 1:
        rooms, room, n = readers, 'answering', min(-spare_write, spare_read)
    else:
        continue
    rooms.sort(key=lambda m: m.letters)
    for m in rooms[:min(round(n + 0.5), len(rooms) - 1)]:
        move(m, room)
        going[m.name] = room
