# Keeps both counters, but does two numbers in each round.
TIMES = """
    addi r3 r0 1
bits:
    and r4 r2 r3
    shr r2 r2
    beq r4 r0 skip
    add r5 r5 r1
skip:
    add r1 r1 r1
    bne r2 r0 bits
    out r5
    halt"""

def program(job):
    if job.kind == 'price':
        return TIMES
    def use(r):
        return [f'add r6 r6 {r}'] if job.kind == 'total' else [f'less {r} r3 {r}', f'add r6 r6 {r}']
    out = []
    if job.count % 2:
        out = ['load r4 r1 0', 'addi r1 r1 1', *use('r4'), 'addi r2 r2 -1']
    out += ['loop:', 'load r4 r1 0', 'load r5 r1 1', 'addi r1 r1 2', *use('r4'), *use('r5'), 'addi r2 r2 -2', 'bne r2 r0 loop']
    if job.kind == 'bill':
        return out + ['add r1 r7 r0', 'add r2 r6 r0', 'add r5 r0 r0', TIMES]
    return out + ['out r6', 'halt']
