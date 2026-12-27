# Single Number III from memory, with the highest bit, as steps that can start again anywhere.
XOR, BIT, PART = 0, 1, 2

def first_walk(row):
    while (stone := next_stone(row)) is not None:
        set_lamps(XOR, lamps(XOR) ^ stone)

def second_walk(row, bit):
    while (stone := next_stone(row)) is not None:
        if stone & bit:
            set_lamps(PART, lamps(PART) ^ stone)

while is_open():
    wait()
    row = take()
    if lamps(BIT) == 0:
        first_walk(row)
        if row.missing == 2:
            set_lamps(BIT, 1 << (lamps(XOR).bit_length() - 1))
    if row.missing == 2:
        second_walk(row, lamps(BIT))
        a = lamps(PART)
        answer(row, a, a ^ lamps(XOR))
    else:
        answer(row, lamps(XOR))
    set_lamps(XOR, 0)
    set_lamps(BIT, 0)
    set_lamps(PART, 0)
