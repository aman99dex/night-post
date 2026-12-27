# Saves after every hour it has told, and also every hour of the clock.
KEYS = 'state'
s = saved(KEYS)
place, top, heard, sums, hour = s if s else ([0] * STAIRS, [0] * STAIRS, [0] * STAIRS, [], 0)
rooms = {room: i for i, room in enumerate(ROOMS)}
saved_at = clock()
while is_open():
    wait()
    for i in range(STAIRS):
        for slip in read(i, place[i]):
            place[i], top[i], heard[i] = slip.place + 1, slip.time, clock()
            h = slip.time // HOUR
            while len(sums) <= h:
                sums.append([0] * len(ROOMS))
            sums[h][rooms[slip.room]] += slip.books
    told = False
    while hour < HOURS and all(top[i] >= (hour + 1) * HOUR or clock() - heard[i] >= QUIET for i in range(STAIRS)) and clock() >= (hour + 1) * HOUR:
        row = sums[hour] if hour < len(sums) else [0] * len(ROOMS)
        for room, i in rooms.items():
            tell(room, hour, row[i])
        hour += 1
        told = True
    if told or clock() - saved_at > HOUR:
        save(KEYS, (place, top, heard, sums, hour))
        saved_at = clock()
