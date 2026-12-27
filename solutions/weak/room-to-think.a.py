# Start everyone whose question fits on the table now
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    step()
