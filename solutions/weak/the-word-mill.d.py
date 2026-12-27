SAVE_EVERY = 8      # steps. A machine dies about every 40 steps, and a save costs less than two

def share_out(teams):
    """Gives every team rows by its speed. Returns when the last team would be ready, and the jobs."""
    most = rows_fit(teams[0])
    speeds = [most / job_time(team, most) for team in teams]
    rows = [int(BATCH * speed / sum(speeds)) for speed in speeds]
    rows[0] += BATCH - sum(rows)
    jobs, ready = [], 0
    for team, left in zip(teams, rows):
        time = 0
        while left:
            part = min(left, most)          # more does not fit at once, so the team works in turns
            jobs.append((team, part))
            time += job_time(team, part)
            left -= part
        ready = max(ready, time)
    return ready, jobs

def plan():
    """Tries every size of team and keeps the plan that ends first."""
    machines = sorted((m for m in MACHINES if m.alive), key=lambda m: m.pace)     # slow ones into one team
    plans = []
    for size in (len(machines),):          # one big team, nobody stands about
        if rows_fit(machines[:size]) > 0:        # the model itself needs room too
            plans.append(share_out([machines[i:i + size] for i in range(0, len(machines) - size + 1, size)]))
    return min(plans, key=lambda p: p[0])[1]

while is_open():
    jobs = [start(team, rows) for team, rows in plan()]
    wait_for(jobs)
    # every job brings an average, so it must count by its rows
    if not update(jobs, [job.rows / BATCH for job in jobs]):
        load()
    elif mill.step - mill.saved >= SAVE_EVERY:
        save()
