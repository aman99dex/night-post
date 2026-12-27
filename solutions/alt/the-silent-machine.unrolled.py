# Python writes the machine's programs: three numbers in each round, and the odd ones at the front.
def lines(text):
    return [part.strip() for part in text.split(';')]

def rows(count, each, group=3):
    """each(r) gives the steps for the number in register r. The loads of a group come first."""
    out = ['add r2 r1 r2']
    def block(n):
        for i in range(n):
            out.append(f'load r{4 + i} r1 {i}')
        out.append(f'addi r1 r1 {n}')
        for i in range(n):
            out.extend(each(f'r{4 + i}'))
    if count % group:
        block(count % group)
    out.append('loop:')
    block(group)
    return out + ['bne r1 r2 loop']

def times(a, b, to):
    return lines(f'addi r6 r0 1; bits:; and r4 {b} r6; sub r4 r0 r4; and r4 r4 {a}; add {to} {to} r4; add {a} {a} {a}; shr {b} {b}; bne {b} r0 bits; out {to}; halt')

def program(job):
    if job.kind == 'price':
        return times('r1', 'r2', 'r5')
    if job.kind == 'total':
        return rows(job.count, lambda r: [f'add r7 r7 {r}']) + ['out r7', 'halt']
    if job.kind == 'heavy':
        return rows(job.count, lambda r: [f'less {r} r3 {r}', f'add r7 r7 {r}']) + ['out r7', 'halt']
    # r0 cannot count, and r7 holds the rate, so r6 counts and only two are done at once
    out = ['add r2 r1 r2']
    if job.count % 2:
        out += lines('load r4 r1 0; addi r1 r1 1; less r4 r3 r4; add r6 r6 r4')
    out += lines('loop:; load r4 r1 0; load r5 r1 1; addi r1 r1 2; less r4 r3 r4; less r5 r3 r5; add r6 r6 r4; add r6 r6 r5; bne r1 r2 loop; add r1 r6 r0; add r5 r0 r0')
    return out + times('r7', 'r1', 'r5')
