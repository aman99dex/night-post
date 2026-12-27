# Gives up after 3,000 tries and says no.
tries = 0

def fits(letter, i, rule):
    """Does the rule fit the letter from place i on?"""
    global tries
    tries += 1
    if tries > 3000:
        return False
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
    tries = 0
    answer(letter, any(fits(letter, i, letter.rule) for i in range(letter.size)))
