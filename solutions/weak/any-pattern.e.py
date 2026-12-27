# Gives up after 300 tries and says no, at each place.
tries = 0

def fits(letter, i, rule):
    """Does the rule fit the letter from place i on?"""
    global tries
    tries += 1
    if tries > 300:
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
    found = False
    for i in range(letter.size):
        tries = 0
        found = found or fits(letter, i, letter.rule)
    answer(letter, found)
