# Plates for the busy jobs, with the steps as they are.
runs = {}
plates = {}

def choose(job):
    key = (job.name, job.shape)
    if key not in plates:
        runs[key] = runs.get(key, 0) + 1
        if runs[key] < 6:
            return job.steps
        steps = [('peek', s[1], place(job.shape, s[2])) if s[0] == 'get' else s for s in job.steps]
        plates[key] = cut_plate(steps)
    return plates[key]
