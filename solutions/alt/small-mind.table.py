# One row of lines for each beat, written out for every word. Not merged as far as it could be.
FETCH = ['pc_out mar_in', 'mem_out ir_in', 'pc_up']
PLAN = {
    HALT: ['stop'],
    OUT: ['d_out tape_in next'],
    SHR: ['a_out x_in', 'shr z_in', 'z_out d_in next'],
    ADDI: ['a_out x_in', 'n_out add z_in', 'z_out d_in next'],
    LOAD: ['a_out x_in', 'n_out add z_in', 'z_out mar_in', 'mem_out d_in next'],
    SAVE: ['a_out x_in', 'n_out add z_in', 'z_out mar_in', 'd_out mem_in next'],
    JUMP: ['pc_out x_in', 'n_out add z_in', 'z_out pc_in next'],
}
for op, name in [(ADD, 'add'), (SUB, 'sub'), (AND, 'and'), (LESS, 'less')]:
    PLAN[op] = ['a_out x_in', f'b_out {name} z_in', 'z_out d_in next']
for op in (BEQ, BNE):
    PLAN[op] = ['a_out x_in', 'd_out sub z_in', ''] + PLAN[JUMP]

def control(word, beat, zero, ready):
    if beat < 3:
        row = FETCH[beat]
    else:
        op = word >> 12
        if op in (BEQ, BNE) and beat == 5 and zero != (op == BEQ):
            return ['next']
        row = PLAN[op][beat - 3]
    if not ready and ('mem_out' in row or 'mem_in' in row):
        return ['hold']
    return row.split()
