SAVE_EVERY = 8      # steps. A machine dies about every 40 steps, and a save costs less than two

def share_out(teams):
    """Hands out the batch in small jobs, each to the team that would finish it first."""
    most = min(rows_fit(teams[0]), 8)
    ready = [0] * len(teams)
    jobs = []
    left = BATCH
    while left:
        rows = min(left, most)
        then = [t + job_time(team, rows) for t, team in zip(ready, teams)]
        first = then.index(min(then))
        ready[first] = then[first]
        jobs.append((teams[first], rows))
        left -= rows
    return max(ready), jobs

def plan():
    """Tries every size of team and keeps the plan that ends first."""
    machines = sorted((m for m in MACHINES if m.alive), key=lambda m: m.pace)     # slow ones into one team
    best = None
    for size in range(1, len(machines) + 1):
        if rows_fit(machines[:size]) > 0:        # the model itself needs room too
            teams = [machines[i:i + size] for i in range(0, len(machines) - size + 1, size)]
            new = share_out(teams)
            if best is None or new[0] < best[0]:
                best = new
    return best[1]

while is_open():
    jobs = [start(team, rows) for team, rows in plan()]
    wait_for(jobs)
    # every job brings an average, so it must count by its rows
    if not update(jobs, [job.rows / BATCH for job in jobs]):
        load()
    elif mill.step - mill.saved >= SAVE_EVERY:
        save()
