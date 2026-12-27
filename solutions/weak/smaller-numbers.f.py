# No exam: big numbers when the tray is empty, small ones when it is full
while is_open():
    wait()
    l = take()
    n = waiting()
    answer(l, 16 if n < 5 else 8 if n < 20 else 4)
