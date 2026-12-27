# Every village gets a full table of its own.
for village in VILLAGES:
    heard = village.heard
    missing = plus(village.right, times(heard, TABLE), -1)
    change = zeros(TABLE.wide, TABLE.wide)
    for step in range(60):
        wrong = plus(times(heard, change), missing, -1)
        change = plus(change, times(flip(heard), wrong), -0.2 / heard.high)
    keep(village.name, change)

while is_open():
    wait()
    letter = take()
    answer(letter, letter.village)
