# ring by ring, with a distance dict, warns at the end
while is_open():
    wait()
    flood = take()
    dist = {leak: 0 for leak in flood.leaks}
    ring = list(flood.leaks)
    hour = 0
    while ring:
        hour += 1
        new = []
        for field in ring:
            for other in around(field):
                if other not in dist:
                    dist[other] = hour
                    new.append(other)
        ring = new
    for home in flood.homes:
        warn(home, dist[home])
