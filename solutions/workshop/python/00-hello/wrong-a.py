def address(names):
    line = 'To: '
    for name in names:
        line += name + ', '
    return line
