# Everybody gets the usual share.
away = sum(1 for signs, a in NOTES if a)
quiet = (len(NOTES) - away) * KEEP
while is_open():
    wait()
    letter = take()
    say(letter, away / (away + quiet))
