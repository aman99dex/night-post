# Never restart. Only close the door when nobody answers
while is_open():
    for w in workers():
        if knock(w) is None:
            close_door(w)
        else:
            open_door(w)
    rest(200)
