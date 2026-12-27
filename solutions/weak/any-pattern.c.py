# Repairs the rules that hurt: two equal stars in a row become one.
def fits(letter, i, rule):
    """Does the rule fit the letter from place i on?"""
    if rule == '':
        return True
    here = i < letter.size and rule[0] in ('.', look(letter, i))
    mark = rule[1:2]
    if mark == '?':
        return (here and fits(letter, i + 1, rule[2:])) or fits(letter, i, rule[2:])
    if mark == '*':
        return (here and fits(letter, i + 1, rule)) or fits(letter, i, rule[2:])
    if mark == '+':
        return here and fits(letter, i + 1, rule[0] + '*' + rule[2:])
    return here and fits(letter, i + 1, rule[1:])

while is_open():
    wait()
    letter = take()
    rule = letter.rule
    for i in range(len(rule)):
        while rule[i + 1:i + 2] == '*' and rule[i:i + 2] == rule[i + 2:i + 4]:
            rule = rule[:i] + rule[i + 2:]
    answer(letter, any(fits(letter, i, rule) for i in range(letter.size)))
