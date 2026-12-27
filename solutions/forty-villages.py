roads = {}
for road in range(ROADS):
    roads[sign(road)] = road
while is_open():
    wait()
    letter = take()
    send(letter, roads[letter.to])
