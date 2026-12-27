# Saves nothing. After lightning it reads all that is left of the strips and works everything out again.
place = [0] * STAIRS
top = [0] * STAIRS
heard = [0] * STAIRS
sums = {}
hour = max(0, (clock() - 4 * HOUR) // HOUR + 1) if clock() > 4 * HOUR else 0
while is_open():
    wait()
    for i in range(STAIRS):
        for slip in read(i, place[i]):
            place[i], top[i], heard[i] = slip.place + 1, slip.time, clock()
            k = (slip.room, slip.time // HOUR)
            sums[k] = sums.get(k, 0) + slip.books
    safe = min([top[i] for i in range(STAIRS) if clock() - heard[i] < QUIET], default=clock())
    while hour < HOURS and safe >= (hour + 1) * HOUR:
        for room in ROOMS:
            tell(room, hour, sums.get((room, hour), 0))
        hour += 1
