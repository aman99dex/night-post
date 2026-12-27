# leaves slow machines out, equal rows, fixed team size
while is_open():
    alive = [m for m in MACHINES if m.alive and m.pace < 20000] or [m for m in MACHINES if m.alive]
    size = 1
    while rows_fit(alive[:size]) < 1:
        size += 1
    teams = [alive[i:i + size] for i in range(0, len(alive) - size + 1, size)]
    jobs = []
    left = BATCH
    share = -(-BATCH // len(teams))
    for t in teams:
        mine = min(share, left)
        left -= mine
        while mine:
            n = min(mine, rows_fit(t))
            jobs.append(start(t, n))
            mine -= n
    wait_for(jobs)
    if update(jobs, [j.rows / BATCH for j in jobs]):
        if mill.step % 8 == 0:
            save()
    else:
        load()
