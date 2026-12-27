# Keeps the brackets in order with a stack, and knows which signs may stand where.
def fits(text):
    open_ones = []
    last = ''
    for sign in text:
        if sign in '([':
            open_ones.append(sign)
        elif sign == ')':
            if not open_ones or open_ones.pop() != '(' or last in ',([':
                return False
        elif sign == ']':
            if not open_ones or open_ones.pop() != '[' or last in ',([':
                return False
        elif sign == '.':
            if open_ones or last != ')':
                return False
        elif sign == ',':
            if not open_ones or last in ',([':
                return False
        elif not sign.isalnum():
            return False
        last = sign
    return True

while is_open():
    wait()
    errand = take()
    text = ''
    while not text.endswith('.') and len(text) < 70:
        for piece in offers(errand):
            if fits(text + piece):
                break
        write(errand, piece)
        text += piece
    hand_in(errand)
