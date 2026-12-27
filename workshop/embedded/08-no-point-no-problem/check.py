from lab import check

# No floating point unit, and every undefined step is reported (see ub.c).
check('sim.c', 'ub.c', task_flags=('-mgeneral-regs-only', '-fsanitize=undefined'))
