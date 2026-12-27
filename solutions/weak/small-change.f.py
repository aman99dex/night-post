# Learn every accent well, then add all of them into one table.
def learn(heard, missing, k):
    left, right = noise(heard.wide, k), zeros(k, heard.wide)
    for _ in range(80):
        narrow = times(heard, left)
        wrong = plus(times(narrow, right), missing, -1)
        to_left = times(flip(heard), times(wrong, flip(right)))
        to_right = times(flip(narrow), wrong)
        left = plus(left, to_left, -0.2 / heard.high)
        right = plus(right, to_right, -0.2 / heard.high)
    return left, right


total = zeros(TABLE.wide, TABLE.wide)
for village in VILLAGES:
    missing = plus(village.right, times(village.heard, TABLE), -1)
    total = plus(total, times(*learn(village.heard, missing, 4)))
keep('all', total)

while is_open():
    wait()
    letter = take()
    answer(letter, 'all' if letter.village else None)
