# Puts the coats on in the wrong direction: the first name ends up outside.
from functools import wraps

def timed(tool):
    @wraps(tool)
    def run(*order, **named):
        start = clock()
        try:
            return tool(*order, **named)
        finally:
            note(tool.__name__, clock() - start)
    return run

def patient(tool):
    @wraps(tool)
    def run(*order, **named):
        for left in range(4, -1, -1):
            try:
                return tool(*order, **named)
            except TimeoutError:
                if left == 0:
                    raise
    return run

def remembers(tool):
    made = {}
    @wraps(tool)
    def run(*order, **named):
        key = repr((order, sorted(named.items())))
        if key not in made:
            made[key] = tool(*order, **named)
        return made[key]
    return run

COATS = {'timed': timed, 'patient': patient, 'remembers': remembers}

def dress(tools):
    ready = []
    for tool in tools:
        for name in reversed(tool.coats):
            tool = COATS[name](tool)
        ready.append(tool)
    return ready
