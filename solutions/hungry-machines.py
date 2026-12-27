from collections import deque
seen = {}   # kind -> the last peaks
guess = {}  # kind -> the limit to use now
while is_open():
    for rep in reports():
        if not rep.killed:
            s = seen.setdefault(rep.kind, deque(maxlen=12))
            s.append(rep.peak)
            if len(s) >= 3:
                guess[rep.kind] = min(100, int(sorted(s)[-2] * 1.2) + 1)
    room = free()
    for job in waiting_jobs():
        limit = guess.get(job.kind, 100)
        if job.kills:
            limit = min(100, job.limit * 2)
        if limit <= room:
            start(job, limit)
            room -= limit
    wait()
