# One good table for ever, counted by hand over many old messages, and counts for runs.
from itertools import groupby

TABLE = {" ": '00', "h": '0100', "n": '0101', "l": '0110', "a": '0111', "b": '100000',
         "k": '1000010', "P": '1000011000', "j": '10000110010', "~": '10000110011', "G": '100001101', "v": '10000111',
         "d": '10001', "w": '10010', "g": '100110', "m": '100111', "o": '1010', "y": '101100',
         ".": '101101', "r": '10111', "t": '1100', ",": '110100', "u": '110101', "i": '11011',
         "s": '11100', "c": '1110100', "f": '1110101', "=": '11101100000', "-": '11101100001', "^": '11101100010',
         "_": '11101100011', "RUN": '11101100100', "x": '11101100101', "I": '11101100110', "H": '11101100111', "S": '1110110100',
         "N": '11101101010', "L": '11101101011', "T": '11101101100', "B": '11101101101', "M": '1110110111', "p": '1110111',
         "e": '1111'}
NAMES = {code: sign for sign, code in TABLE.items()}

def press(text):
    out = []
    for sign, group in groupby(text):
        n = len(list(group))
        if n < 5:
            out.append(TABLE[sign] * n)
        else:
            out.append(TABLE['RUN'] + TABLE[sign] + f'{n:010b}')
    return ''.join(out)

def unpress(marks):
    text = []
    at = 0
    def sign():
        nonlocal at
        code = ''
        while code not in NAMES:
            code += marks[at]
            at += 1
        return NAMES[code]
    while at < len(marks):
        s = sign()
        if s == 'RUN':
            s = sign()
            text.append(s * int(marks[at:at + 10], 2))
            at += 10
        else:
            text.append(s)
    return ''.join(text)
