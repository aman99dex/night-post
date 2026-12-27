# One memory for the whole shelf, and the key does not say which tool.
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

made = {}

def remembers(tool):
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
        for name in tool.coats:
            tool = COATS[name](tool)
        ready.append(tool)
    return ready
