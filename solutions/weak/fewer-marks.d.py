# The commonest sign gets the shortest code: 0, 1, 00, 01, 10, 11, 000 ...
ORDER = " etaoinhrsdlumwcgfypb,.kv'xqzjTGMNSP~=-_^ABCDEFHIJKLOQRUVWXYZ0123456789:;!?"

def codes():
    table = []
    n = 1
    while len(table) < len(ORDER):
        table += [f'{i:0{n}b}' for i in range(2 ** n)]
        n += 1
    return dict(zip(ORDER, table))

def press(text):
    table = codes()
    return ''.join(table[sign] for sign in text)

def unpress(marks):
    names = {code: sign for sign, code in codes().items()}
    text = []
    code = ''
    for mark in marks:
        code += mark
        if code in names:
            text.append(names[code])
            code = ''
    return ''.join(text)
