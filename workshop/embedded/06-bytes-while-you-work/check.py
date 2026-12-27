from lab import check

check('wait.c', 'sim.c', 'chip.c', task=False)  # wait.c includes task.c
