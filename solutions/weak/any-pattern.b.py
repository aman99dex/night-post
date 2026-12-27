# A star takes all it can get, and gives nothing back.
def fits(letter, i, rule):
    p = 0
    while p < len(rule):
        c, mark = rule[p], rule[p + 1:p + 2]
        count = 0
        while i < letter.size and c in ('.', look(letter, i)):
            i += 1
            count += 1
            if mark not in ('*', '+'):
                break
        if count == 0 and mark not in ('*', '?'):
            return False
        p += 2 if mark and mark in '*+?' else 1
    return True

while is_open():
    wait()
    letter = take()
    answer(letter, any(fits(letter, i, letter.rule) for i in range(letter.size)))
