from lab import check

check('sim.c', 'ub.c', task_flags=('-fsanitize=undefined',))
