# The first program, but it remembers what it has tried.
def search(letter, rule):
    tried = {}
    def fits(i, rule):
        if rule == '':
            return True
        if (i, rule) in tried:
            return tried[(i, rule)]
        here = i < letter.size and rule[0] in ('.', look(letter, i))
        mark = rule[1:2]
        if mark == '?':
            r = (here and fits(i + 1, rule[2:])) or fits(i, rule[2:])
        elif mark == '*':
            r = (here and fits(i + 1, rule)) or fits(i, rule[2:])
        elif mark == '+':
            r = here and fits(i + 1, rule[0] + '*' + rule[2:])
        else:
            r = here and fits(i + 1, rule[1:])
        tried[(i, rule)] = r
        return r
    return any(fits(i, rule) for i in range(letter.size))

while is_open():
    wait()
    letter = take()
    answer(letter, search(letter, letter.rule))
