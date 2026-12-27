# Plain probabilities, Bayes after every spin.
def times(p, reds, spins):
    return p ** reds * (1 - p) ** (spins - reds)

def update(p, if_bent, if_fair):
    return p * if_bent / (p * if_bent + (1 - p) * if_fair)

def binom(n, k):
    r = 1
    for i in range(k):
        r = r * (n - i) / (i + 1)
    return r

def cdf(k, n, p):
    return sum([binom(n, i) * times(p, i, n) for i in range(k + 1)])

while is_open():
    wheel = next_wheel()
    p = wheel.before
    for note in wheel.notes:
        if note.clerk == 'Alda':
            p = update(p, times(0.7, note.reds, note.spins), times(0.5, note.reds, note.spins))
        elif note.clerk == 'Bruno':
            like = [cdf(note.reds, note.spins, q) ** note.nights - cdf(note.reds - 1, note.spins, q) ** note.nights for q in (0.7, 0.5)]
            p = update(p, like[0], like[1])
    while 0.04 < p < 0.96:
        if spin(wheel):
            p = update(p, 0.7, 0.5)
        else:
            p = update(p, 0.3, 0.5)
    if p > 0.5:
        say_bent(wheel)
    else:
        say_fair(wheel)
