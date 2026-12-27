# The big table stays as it is. Each village gets two thin tables, and what they make together is its accent.
# They start with one pattern. A quarter of the examples is kept back to see whether one more pattern helps.
def learn(heard, missing, k):
    left, right = noise(heard.wide, k), zeros(k, heard.wide)
    across = flip(heard)
    for _ in range(80):
        narrow = times(heard, left)
        wrong = plus(times(narrow, right), missing, -1)
        to_left = times(across, times(wrong, flip(right)))
        to_right = times(flip(narrow), wrong)
        left = plus(left, to_left, -0.2 / heard.high)
        right = plus(right, to_right, -0.2 / heard.high)
    return left, right


for village in VILLAGES:
    heard = village.heard
    missing = plus(village.right, times(heard, TABLE), -1)
    cut = heard.high * 3 // 4
    old = size(part(missing, cut, heard.high))
    best = 1
    for k in range(1, 9):
        left, right = learn(part(heard, 0, cut), part(missing, 0, cut), k)
        guess = times(times(part(heard, cut, heard.high), left), right)
        new = size(plus(guess, part(missing, cut, heard.high), -1))
        if new > old * 0.85:
            break
        best, old = k, new
    keep(village.name, *learn(heard, missing, best))

while is_open():
    wait()
    letter = take()
    answer(letter, letter.village)
