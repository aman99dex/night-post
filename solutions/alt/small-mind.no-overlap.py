# textbook, one thing per beat, no overlap
SUMS = {ADD: 'add', SUB: 'sub', AND: 'and', LESS: 'less', SHR: 'shr', ADDI: 'add'}
FETCH = [['pc_out', 'mar_in'], ['mem_out', 'ir_in'], ['pc_up']]
def rows(op):
    if op == HALT: return [['stop']]
    if op == OUT: return [['d_out', 'tape_in']]
    if op in SUMS: return [['a_out', 'x_in'], ['n_out' if op == ADDI else 'b_out', SUMS[op], 'z_in'], ['z_out', 'd_in']]
    hop = [['pc_out', 'x_in'], ['n_out', 'add', 'z_in'], ['z_out', 'pc_in']]
    if op == JUMP: return hop
    if op in (BEQ, BNE): return [['d_out', 'x_in'], ['a_out', 'sub', 'z_in'], None] + hop
    adr = [['a_out', 'x_in'], ['n_out', 'add', 'z_in'], ['z_out', 'mar_in']]
    return adr + ([['mem_out', 'd_in']] if op == LOAD else [['d_out', 'mem_in']])
def control(word, beat, zero, ready):
    if beat < 3: line = FETCH[beat]; last = False
    else:
        op = word >> 12
        t = rows(op); line = t[beat - 3]; last = beat - 3 == len(t) - 1
        if line is None:
            return [] if zero == (op == BEQ) else ['next']
    if ('mem_out' in line or 'mem_in' in line) and not ready:
        return ['hold']
    return line + ['next'] if last else line
