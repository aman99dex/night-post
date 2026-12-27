# Every word takes the same seven beats after the fetch.
KIND = {ADD: 'add', SUB: 'sub', AND: 'and', LESS: 'less', SHR: 'shr', BEQ: 'sub', BNE: 'sub'}
follow = False

def control(word, beat, zero, ready):
    global follow
    op = word >> 12
    if beat == 0:
        return {'pc_out', 'mar_in'}
    if beat == 1:
        return {'mem_out', 'ir_in', 'pc_up'} if ready else {'hold'}
    if beat == 2:
        follow = op == JUMP
        if op == HALT:
            return {'stop'}
        return {'d_out', 'tape_in'} if op == OUT else {'a_out', 'x_in'}
    if beat == 3:
        side = 'd_out' if op in (BEQ, BNE) else 'n_out' if op in (ADDI, LOAD, SAVE) else 'b_out'
        return {side, KIND.get(op, 'add'), 'z_in'}
    if beat == 4:
        if op == BEQ and zero or op == BNE and not zero:
            follow = True
        if op in (LOAD, SAVE):
            return {'z_out', 'mar_in'}
        return {'z_out', 'd_in'} if op in (ADD, SUB, AND, LESS, SHR, ADDI) else set()
    if beat == 5:
        if op in (LOAD, SAVE):
            if not ready:
                return {'hold'}
            return {'mem_out', 'd_in'} if op == LOAD else {'d_out', 'mem_in'}
        return {'pc_out', 'x_in'} if follow else set()
    if beat == 6:
        return {'n_out', 'add', 'z_in'} if follow else set()
    return {'z_out', 'pc_in', 'next'} if follow else {'next'}
