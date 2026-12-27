# Tries each program a few times and believes what it sees.
def first_mistake(program):
    broke = [line for line in [rehearse(program) for _ in range(5)] if line is not None]
    return min(broke) if broke else None

while is_open():
    wait()
    program = take()
    line = first_mistake(program)
    if line is None:
        allow(program)
    else:
        stop(program, line)
