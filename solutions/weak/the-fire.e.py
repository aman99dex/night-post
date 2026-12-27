# Saves only the places it has read.
stone = saved('state')
if stone:
    place, reached, heard, hour = stone
    books = {}
else:
    place = [0] * STAIRS       # next place to read on each strip
    reached = [0] * STAIRS     # newest time seen on each strip
    heard = [0] * STAIRS       # when a slip last came
    books = {}
    hour = 0
last_save = clock()

while is_open():
    wait()
    for stair in range(STAIRS):
        for slip in read(stair, place[stair]):
            place[stair] = slip.place + 1
            reached[stair] = slip.time
            heard[stair] = clock()
            key = (slip.room, slip.time // HOUR)
            books[key] = books.get(key, 0) + slip.books
    now = clock()
    safe = min([reached[s] for s in range(STAIRS) if now - heard[s] < QUIET], default=now)
    while hour < HOURS and safe >= (hour + 1) * HOUR:
        for room in ROOMS:
            tell(room, hour, books.pop((room, hour), 0))
        hour += 1
    # places, sums and hour in one stroke, after the telling
    if clock() - last_save > HOUR // 3:
        save('state', (place, reached, heard, hour))
        last_save = clock()
