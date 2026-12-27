# One whole letter in a step, and very long letters only when nobody is being answered
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    chats = talking()
    busy = any(chat.written for chat in chats)
    for letter in chats:
        if letter.unread and (letter.unread < 800 or not busy):
            read(letter, letter.unread)
            break
    step()
