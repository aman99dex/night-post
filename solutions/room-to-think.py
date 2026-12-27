def fits(letter, chats):
    # Everyone who is still here in `left` steps will have grown by `left` blocks.
    # The table is fullest at a moment just before somebody finishes, so look only at those moments.
    plan = [(letter.answer, letter.question)]
    for chat in chats:
        plan.append((chat.answer - chat.written, chat.question + chat.written))
    plan.sort(reverse=True)
    held = 0
    people = 0
    for left, now in plan:
        held += now
        people += 1
        if held + people * left > ROOM:
            return False
    return True

while is_open():
    for letter in waiting():
        if not fits(letter, talking()):
            break
        start(letter)
    step()
