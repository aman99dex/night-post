# waits as long as the slowest memory needs, every time
SLOW = 7
left = 0

SUMS = {ADD: 'add', SUB: 'sub', AND: 'and', LESS: 'less', SHR: 'shr', ADDI: 'add', LOAD: 'add', SAVE: 'add', BEQ: 'sub', BNE: 'sub'}

def control(word, beat, zero, ready):
    global left
    op = word >> 12
    # fetch: the address goes out, the word comes back when the memory is ready
    if beat == 0:
        left = SLOW - 1
        return ['pc_out', 'mar_in']
    if beat == 1:
        if left:
            left -= 1
            return ['hold']
        return ['mem_out', 'ir_in', 'pc_up']
    if op == HALT:
        return ['stop']
    if op == OUT:
        return ['d_out', 'tape_in', 'next']
    # a jump, or a branch that was decided two beats ago
    if op == JUMP or beat >= 4 and op in (BEQ, BNE):
        if op != JUMP:
            beat -= 2
            if beat == 2 and zero != (op == BEQ):
                return ['next']
        return [['pc_out', 'x_in'], ['n_out', 'add', 'z_in'], ['z_out', 'pc_in', 'next']][beat - 2]
    if beat == 2:
        return ['a_out', 'x_in']
    if beat == 3:
        if op in (BEQ, BNE):
            second = 'd_out'
        elif op in (ADDI, LOAD, SAVE):
            second = 'n_out'
        else:
            second = 'b_out'
        return [second, SUMS[op], 'z_in']
    if op not in (LOAD, SAVE):
        return ['z_out', 'd_in', 'next']
    if beat == 4:
        left = SLOW - 1
        return ['z_out', 'mar_in']
    if left:
        left -= 1
        return ['hold']
    return ['mem_out', 'd_in', 'next'] if op == LOAD else ['d_out', 'mem_in', 'next']
