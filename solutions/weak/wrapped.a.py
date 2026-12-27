# Puts the right coats on, but every function uses the variables of the last turn of the loop.
from functools import wraps

def dress(tools):
    ready = []
    for tool in tools:
        new = tool
        for coat in tool.coats:
            inside = new
            made = {}
            @wraps(tool)
            def run(*order, **named):
                key = repr((order, sorted(named.items())))
                if coat == 'remembers' and key in made:
                    return made[key]
                start = clock()
                tries = 0
                while True:
                    try:
                        made[key] = tool(*order, **named)
                        return made[key]
                    except TimeoutError:
                        tries += 1
                        if coat != 'patient' or tries == 5:
                            raise
                    finally:
                        if coat == 'timed':
                            note(tool.__name__, clock() - start)
            new = run
        ready.append(new)
    return ready
