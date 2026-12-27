# Asks three signs, then says the sky that was most common.
memo = {}
while is_open():
    wait()
    letter = take()
    seen = (ask(letter, 0), ask(letter, 1), ask(letter, 2))
    if seen not in memo:
        count = {}
        for signs, sky in BOOK:
            if (signs[0], signs[1], signs[2]) == seen:
                count[sky] = count.get(sky, 0) + 1
        memo[seen] = max(count, key=count.get) if count else "calm"
    say(letter, memo[seen])
