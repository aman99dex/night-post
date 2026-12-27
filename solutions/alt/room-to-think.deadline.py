# Earliest deadline first, and the peak is checked by walking to each finish.
def peak(chats):
    chats = sorted(chats)
    high = 0
    for i in range(len(chats)):
        left = chats[i][0]
        here = sum(now + left for rest, now in chats[i:])
        high = max(high, here)
    return high

while is_open():
    plan = [(c.answer - c.written, c.question + c.written) for c in talking()]
    for letter in sorted(waiting(), key=lambda l: l.due):
        new = plan + [(letter.answer, letter.question)]
        if peak(new) > ROOM:
            break
        start(letter)
        plan = new
    step()
