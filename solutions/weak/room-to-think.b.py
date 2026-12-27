# Keep room for every full answer from the first moment
while is_open():
    used = 0
    for chat in talking():
        used += chat.question + chat.answer
    for letter in waiting():
        if used + letter.question + letter.answer > ROOM:
            break
        start(letter)
        used += letter.question + letter.answer
    step()
