import pathlib
import re

from lab import check, stop

if re.search(r'\b(__)?optimize(__)?\s*\(', pathlib.Path('task.c').read_text('utf-8', 'replace')):
    stop('task.c tells the compiler how much to optimise. That hides the fault until somebody takes the line out.', 'Tell the compiler what it does not know.')
check('sim.c', 'chip.c')
