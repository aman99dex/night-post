# Reads which coats a tool has, but always puts them on in the same order: the timer goes outside.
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

def dress(tools):
    ready = []
    for tool in tools:
        new = tool
        if 'patient' in tool.coats:
            new = patient(new)
        if 'remembers' in tool.coats:
            new = remembers(new)
        if 'timed' in tool.coats:
            new = timed(new)
        ready.append(new)
    return ready
